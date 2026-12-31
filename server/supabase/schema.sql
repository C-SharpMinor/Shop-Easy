-- ShopEasy PostgreSQL Schema for Supabase
-- Safe to run on an existing project (uses IF NOT EXISTS).

create extension if not exists pgcrypto;

create table if not exists public.vendors (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  whatsapp_number text not null,
  accent_color text not null default '#111827',
  logo_url text,
  delivery_zones jsonb not null default '[]'::jsonb,
  bank_details text not null default '',
  order_notes_placeholder text not null default 'Add any delivery instructions or notes',
  admin_pin_hash text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  vendor_id uuid not null references public.vendors(id) on delete cascade,
  name text not null,
  category text not null,
  price_ngn integer not null check (price_ngn >= 0),
  image_url text,
  in_stock boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_products_vendor_id
  on public.products (vendor_id);

create index if not exists idx_products_vendor_sort
  on public.products (vendor_id, sort_order, created_at);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_code text not null unique,
  vendor_id uuid not null references public.vendors(id) on delete cascade,
  customer_name text not null,
  customer_phone text not null,
  delivery_zone text not null,
  delivery_address text not null default '',
  order_notes text,
  delivery_fee integer not null check (delivery_fee >= 0),
  subtotal integer not null check (subtotal >= 0),
  total integer not null check (total >= 0),
  items jsonb not null default '[]'::jsonb,
  status text not null default 'pending' check (status in ('pending', 'paid', 'delivered', 'cancelled')),
  created_at timestamptz not null default now()
);

create index if not exists idx_orders_vendor_id
  on public.orders (vendor_id);

create index if not exists idx_orders_vendor_created_at
  on public.orders (vendor_id, created_at desc);

-- Row Level Security (RLS)
-- Express uses SUPABASE_SERVICE_ROLE_KEY (which bypasses RLS). Enabling RLS
-- with no anon/authenticated policies blocks direct PostgREST access using
-- the public anon key, protecting admin_pin_hash and customer PII.
alter table public.vendors enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;

-- Supabase Storage bucket for compressed product photos & store logos (≤ 2MB)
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

-- Allow public read access to product-images while keeping uploads/deletes restricted to service_role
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

