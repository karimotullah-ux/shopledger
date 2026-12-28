-- ShopLedger verification — Migration 4: concurrent onboarding guard
--
-- V1 allows one business per owner. The existence check inside
-- create_business() is not sufficient under concurrency: two
-- simultaneous requests can both pass the check before either
-- commits. This partial unique index makes the guarantee at the
-- database level — the second concurrent insert blocks on the
-- index and then fails with a unique violation, which
-- create_business() translates to 'already_has_business'.
-- (The losing transaction's business row rolls back with it, so
-- no orphan business is left behind.)

create unique index business_members_one_owner_business_per_user
  on public.business_members (user_id)
  where role = 'owner';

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

  insert into public.profiles (id) values (v_user_id)
  on conflict (id) do nothing;

  if exists (
    select 1 from public.business_members m
    where m.user_id = v_user_id and m.role = 'owner'
  ) then
    raise exception 'already_has_business';
  end if;

  begin
    insert into public.businesses (name, logo_path)
    values (btrim(p_name), p_logo_path)
    returning * into v_business;

    insert into public.business_members (business_id, user_id, role)
    values (v_business.id, v_user_id, 'owner');
  exception
    when unique_violation then
      -- Concurrent onboarding won the race; the partial unique
      -- index rejected this membership. The business insert above
      -- is rolled back with this subtransaction.
      raise exception 'already_has_business';
  end;

  return v_business;
end;
$$;

revoke execute on function public.create_business(text, text) from public, anon;
grant execute on function public.create_business(text, text) to authenticated;
