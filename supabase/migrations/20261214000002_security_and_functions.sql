-- ShopLedger Step 0 — Migration 2: RLS, membership helpers, functions
--
-- Security model:
-- * Row Level Security on every table; anon gets nothing.
-- * Membership checks live in a PRIVATE schema as security-definer
--   functions. A policy on business_members that queried
--   business_members would recurse infinitely; the helper reads the
--   table as its owner (bypassing RLS), breaking the cycle. Private
--   schema = not exposed through the Data API.
-- * sales is SELECT-only for authenticated users. The only write
--   paths are record_sale() and void_sale(), which verify
--   membership themselves and never trust a client-supplied
--   business_id or total.
-- * Every security-definer function pins search_path = '' and
--   schema-qualifies every object it touches.

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- ------------------------------------------------------------------
-- Membership helpers (private, non-recursive)
-- ------------------------------------------------------------------
create or replace function private.is_business_member(p_business_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.business_members m
    where m.business_id = p_business_id
      and m.user_id = (select auth.uid())
  );
$$;

create or replace function private.is_business_owner(p_business_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.business_members m
    where m.business_id = p_business_id
      and m.user_id = (select auth.uid())
      and m.role = 'owner'
  );
$$;

revoke execute on function private.is_business_member(uuid) from public, anon;
revoke execute on function private.is_business_owner(uuid) from public, anon;
grant execute on function private.is_business_member(uuid) to authenticated;
grant execute on function private.is_business_owner(uuid) to authenticated;

-- ------------------------------------------------------------------
-- Enable RLS everywhere
-- ------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.businesses enable row level security;
alter table public.business_members enable row level security;
alter table public.products enable row level security;
alter table public.sales enable row level security;

-- ------------------------------------------------------------------
-- Least-privilege grants (RLS still applies on top of these)
-- ------------------------------------------------------------------
revoke all on public.profiles, public.businesses,
  public.business_members, public.products, public.sales
  from anon, authenticated;

grant select, insert, update on public.profiles to authenticated;
-- Businesses are created only by create_business(); owners may update.
grant select, update on public.businesses to authenticated;
-- Memberships change only through database functions.
grant select on public.business_members to authenticated;
grant select, insert, update, delete on public.products to authenticated;
-- Sales: read-only. Writes only via record_sale() / void_sale().
grant select on public.sales to authenticated;

-- ------------------------------------------------------------------
-- Policies
-- ------------------------------------------------------------------
-- profiles: own row only
create policy profiles_select_own on public.profiles
  for select to authenticated
  using (id = (select auth.uid()));

create policy profiles_insert_own on public.profiles
  for insert to authenticated
  with check (id = (select auth.uid()));

create policy profiles_update_own on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- businesses: members read; owner updates; no direct insert/delete
create policy businesses_select_member on public.businesses
  for select to authenticated
  using ((select private.is_business_member(id)));

create policy businesses_update_owner on public.businesses
  for update to authenticated
  using ((select private.is_business_owner(id)))
  with check ((select private.is_business_owner(id)));

-- business_members: read own membership rows only (non-recursive:
-- this policy does not query business_members). No direct writes.
create policy business_members_select_own on public.business_members
  for select to authenticated
  using (user_id = (select auth.uid()));

-- products: full catalogue management within own business
create policy products_select_member on public.products
  for select to authenticated
  using ((select private.is_business_member(business_id)));

create policy products_insert_member on public.products
  for insert to authenticated
  with check ((select private.is_business_member(business_id)));

create policy products_update_member on public.products
  for update to authenticated
  using ((select private.is_business_member(business_id)))
  with check ((select private.is_business_member(business_id)));

create policy products_delete_member on public.products
  for delete to authenticated
  using ((select private.is_business_member(business_id)));

-- sales: members read; no insert/update/delete policies at all
create policy sales_select_member on public.sales
  for select to authenticated
  using ((select private.is_business_member(business_id)));

-- A product can never be moved to another business.
create or replace function public.prevent_business_id_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.business_id is distinct from old.business_id then
    raise exception 'business_id cannot be changed';
  end if;
  return new;
end;
$$;

create trigger products_prevent_business_id_change
  before update on public.products
  for each row execute function public.prevent_business_id_change();

-- ------------------------------------------------------------------
-- Profile creation on sign-up
-- ------------------------------------------------------------------
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke execute on function private.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- ------------------------------------------------------------------
-- create_business(): atomic onboarding.
-- Business + owner membership are created in one transaction, so an
-- incomplete business (no owner) can never exist. V1 interface is
-- one business per owner, enforced here.
-- ------------------------------------------------------------------
create or replace function public.create_business(
  p_name text,
  p_logo_path text default null
)
returns public.businesses
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_business public.businesses;
begin
  if v_user_id is null then
    raise exception 'not_authenticated';
  end if;

  if p_name is null or char_length(btrim(p_name)) not between 1 and 120 then
    raise exception 'invalid_business_name';
  end if;

  -- Make sure the profile exists even if the sign-up trigger was
  -- bypassed (e.g. user created before this migration).
  insert into public.profiles (id) values (v_user_id)
  on conflict (id) do nothing;

  if exists (
    select 1 from public.business_members m
    where m.user_id = v_user_id and m.role = 'owner'
  ) then
    raise exception 'already_has_business';
  end if;

  insert into public.businesses (name, logo_path)
  values (btrim(p_name), p_logo_path)
  returning * into v_business;

  insert into public.business_members (business_id, user_id, role)
  values (v_business.id, v_user_id, 'owner');

  return v_business;
end;
$$;

revoke execute on function public.create_business(text, text) from public, anon;
grant execute on function public.create_business(text, text) to authenticated;

-- ------------------------------------------------------------------
-- record_sale(): the only way to create a sale.
-- Derives the business from the product (never trusts the client),
-- verifies membership + active product, snapshots name/unit/price,
-- validates quantity precision for the unit, rejects future dates,
-- computes the total server-side in integer kobo, and is
-- idempotent on (business_id, idempotency_key).
-- ------------------------------------------------------------------
create or replace function public.record_sale(
  p_product_id uuid,
  p_quantity numeric,
  p_idempotency_key uuid,
  p_sold_at timestamptz default null
)
returns public.sales
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_product public.products;
  v_existing public.sales;
  v_sale public.sales;
  v_sold_at timestamptz := coalesce(p_sold_at, now());
begin
  if v_user_id is null then
    raise exception 'not_authenticated';
  end if;

  if p_idempotency_key is null then
    raise exception 'idempotency_key_required';
  end if;

  select * into v_product
  from public.products p
  where p.id = p_product_id;

  -- Same error whether the product does not exist or belongs to
  -- another business: do not leak other businesses' catalogue.
  if not found or not private.is_business_member(v_product.business_id) then
    raise exception 'product_not_found';
  end if;

  -- Idempotent retry: return the original sale, even if the product
  -- has since been deactivated.
  select * into v_existing
  from public.sales s
  where s.business_id = v_product.business_id
    and s.idempotency_key = p_idempotency_key;

  if found then
    return v_existing;
  end if;

  if not v_product.is_active or v_product.deleted_at is not null then
    raise exception 'product_not_active';
  end if;

  if p_quantity is null or p_quantity <= 0 then
    raise exception 'invalid_quantity';
  end if;

  if v_product.unit in ('kg', 'litre') then
    if p_quantity * 1000 <> trunc(p_quantity * 1000) then
      raise exception 'invalid_quantity_precision';
    end if;
  else
    if p_quantity <> trunc(p_quantity) then
      raise exception 'invalid_quantity_precision';
    end if;
  end if;

  if v_sold_at > now() then
    raise exception 'future_dated_sale';
  end if;

  begin
    insert into public.sales (
      business_id, product_id,
      product_name_snapshot, unit_snapshot, unit_price_kobo_snapshot,
      quantity, total_kobo, sold_at, idempotency_key, created_by
    ) values (
      v_product.business_id, v_product.id,
      v_product.name, v_product.unit, v_product.selling_price_kobo,
      p_quantity,
      floor(p_quantity * v_product.selling_price_kobo + 0.5)::bigint,
      v_sold_at, p_idempotency_key, v_user_id
    )
    returning * into v_sale;
  exception
    when unique_violation then
      -- Concurrent duplicate submission: return the winner's row.
      select * into v_sale
      from public.sales s
      where s.business_id = v_product.business_id
        and s.idempotency_key = p_idempotency_key;
  end;

  return v_sale;
end;
$$;

revoke execute on function public.record_sale(uuid, numeric, uuid, timestamptz) from public, anon;
grant execute on function public.record_sale(uuid, numeric, uuid, timestamptz) to authenticated;

-- ------------------------------------------------------------------
-- void_sale(): preserve the original, mark it void with reason.
-- Owner-only in V1. Repeated voiding is rejected.
-- ------------------------------------------------------------------
create or replace function public.void_sale(
  p_sale_id uuid,
  p_reason text
)
returns public.sales
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_sale public.sales;
begin
  if v_user_id is null then
    raise exception 'not_authenticated';
  end if;

  if p_reason is null or char_length(btrim(p_reason)) not between 1 and 280 then
    raise exception 'void_reason_required';
  end if;

  select * into v_sale
  from public.sales s
  where s.id = p_sale_id
  for update;

  if not found or not private.is_business_owner(v_sale.business_id) then
    raise exception 'sale_not_found';
  end if;

  if v_sale.voided_at is not null then
    raise exception 'sale_already_voided';
  end if;

  update public.sales
  set voided_at = now(),
      voided_by = v_user_id,
      void_reason = btrim(p_reason)
  where id = v_sale.id
  returning * into v_sale;

  return v_sale;
end;
$$;

revoke execute on function public.void_sale(uuid, text) from public, anon;
grant execute on function public.void_sale(uuid, text) to authenticated;
