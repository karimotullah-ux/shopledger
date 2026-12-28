-- ShopLedger Step 0 — Migration 3: private product-image storage
--
-- Bucket is private; images are served via signed URLs only.
-- Path convention: {business_id}/products/{uuid}.webp
--                  {business_id}/logo/{uuid}.webp
-- Policies allow access only to members of the business named in
-- the first path folder.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'product-images',
  'product-images',
  false,
  5242880, -- 5 MB; the app compresses to WebP before upload
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do nothing;

-- Safely extract the business_id from an object path; returns null
-- for malformed paths instead of raising a cast error.
create or replace function private.storage_business_id(p_name text)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when (storage.foldername(p_name))[1] ~
      '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
    then ((storage.foldername(p_name))[1])::uuid
    else null
  end;
$$;

revoke execute on function private.storage_business_id(text) from public, anon;
grant execute on function private.storage_business_id(text) to authenticated;

create policy product_images_select_member on storage.objects
  for select to authenticated
  using (
    bucket_id = 'product-images'
    and (select private.is_business_member(private.storage_business_id(name)))
  );

create policy product_images_insert_member on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'product-images'
    and (select private.is_business_member(private.storage_business_id(name)))
  );

create policy product_images_update_member on storage.objects
  for update to authenticated
  using (
    bucket_id = 'product-images'
    and (select private.is_business_member(private.storage_business_id(name)))
  )
  with check (
    bucket_id = 'product-images'
    and (select private.is_business_member(private.storage_business_id(name)))
  );

create policy product_images_delete_member on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'product-images'
    and (select private.is_business_member(private.storage_business_id(name)))
  );
