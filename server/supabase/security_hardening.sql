-- ShopEasy Security Hardening SQL (Idempotent)
-- Run this once in your Supabase Dashboard -> SQL Editor for existing databases.
--
-- Why this is safe for ShopEasy:
-- Express connects with SUPABASE_SERVICE_ROLE_KEY, which bypasses RLS.
-- Enabling RLS with no anon/authenticated policies blocks direct browser or
-- PostgREST access via the public anon key (protecting vendors.admin_pin_hash
-- and buyer PII in orders).

alter table if exists public.vendors enable row level security;
alter table if exists public.products enable row level security;
alter table if exists public.orders enable row level security;

-- Lock down product-images bucket constraints (2MB limit, raster images only)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'product-images',
  'product-images',
  true,
  2097152,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Ensure public browsers can read product-images while only service_role can mutate them
do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'Public read access for product-images'
  ) then
    create policy "Public read access for product-images"
      on storage.objects
      for select
      to public
      using (bucket_id = 'product-images');
  end if;
end
$$;
