-- ShopLedger Step 0 — Migration 1: schema
-- Five approved tables only: profiles, businesses, business_members,
-- products, sales. Money is integer kobo. Timestamps are timestamptz
-- (UTC internally, displayed/bucketed in Africa/Lagos by the app).

create type public.product_unit as enum (
  'piece', 'bottle', 'pack', 'carton', 'sachet', 'kg', 'litre'
);

create type public.member_role as enum ('owner');

-- ------------------------------------------------------------------
-- profiles: one row per registered user
-- ------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '' check (char_length(full_name) <= 120),
  phone text check (phone is null or char_length(phone) <= 32),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ------------------------------------------------------------------
-- businesses: the tenant
-- ------------------------------------------------------------------
create table public.businesses (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 120),
  logo_path text,
  currency text not null default 'NGN' check (currency = 'NGN'),
  timezone text not null default 'Africa/Lagos',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ------------------------------------------------------------------
-- business_members: who belongs to which business (owner-only in V1,
-- structured so employee roles can be added later)
-- ------------------------------------------------------------------
create table public.business_members (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role public.member_role not null default 'owner',
  created_at timestamptz not null default now(),
  unique (business_id, user_id)
);

create index business_members_user_id_idx
  on public.business_members (user_id);
create index business_members_business_id_idx
  on public.business_members (business_id);

-- ------------------------------------------------------------------
-- products: catalogue only (no stock, no cost in V1)
-- ------------------------------------------------------------------
create table public.products (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  description text not null default '' check (char_length(description) <= 280),
  selling_price_kobo bigint not null check (selling_price_kobo > 0),
  unit public.product_unit not null default 'piece',
  image_path text,
  is_active boolean not null default true,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Target for the composite FK from sales: a sale's product must
  -- belong to the same business as the sale.
  unique (business_id, id)
);

create index products_business_id_idx
  on public.products (business_id)
  where deleted_at is null;

-- ------------------------------------------------------------------
-- sales: one product per entry, snapshot fields, voiding (no deletes)
-- Written ONLY by record_sale() / void_sale() — see migration 2.
-- ------------------------------------------------------------------
create table public.sales (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  product_id uuid not null,
  product_name_snapshot text not null,
  unit_snapshot public.product_unit not null,
  unit_price_kobo_snapshot bigint not null check (unit_price_kobo_snapshot > 0),
  quantity numeric(12, 3) not null check (quantity > 0),
  total_kobo bigint not null check (total_kobo >= 0),
  sold_at timestamptz not null default now(),
  idempotency_key uuid not null,
  voided_at timestamptz,
  voided_by uuid references public.profiles (id),
  void_reason text check (void_reason is null or char_length(btrim(void_reason)) between 1 and 280),
  created_by uuid not null references public.profiles (id),
  created_at timestamptz not null default now(),
  -- Void fields are either all set or all null.
  check (
    (voided_at is null and voided_by is null and void_reason is null)
    or (voided_at is not null and voided_by is not null and void_reason is not null)
  ),
  unique (business_id, idempotency_key),
  foreign key (business_id, product_id)
    references public.products (business_id, id)
);

create index sales_business_sold_at_idx
  on public.sales (business_id, sold_at desc);
create index sales_business_active_sold_at_idx
  on public.sales (business_id, sold_at desc)
  where voided_at is null;
create index sales_product_id_idx
  on public.sales (product_id);

-- ------------------------------------------------------------------
-- updated_at maintenance
-- ------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

create trigger businesses_set_updated_at
  before update on public.businesses
  for each row execute function public.set_updated_at();

create trigger products_set_updated_at
  before update on public.products
  for each row execute function public.set_updated_at();
