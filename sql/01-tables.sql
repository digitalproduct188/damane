-- ============================================================
--  DAMANE | Part 1/3 - Types, tables, indexes
--  Generated from sql/schema.sql - do not edit by hand.
-- ============================================================

-- ---------- 1. Staff profiles ----------
create table if not exists public.profiles (
  id          uuid primary key references auth.users on delete cascade,
  full_name   text not null default '',
  role        text not null default 'support'
              check (role in ('owner','admin','support','accountant')),
  active      boolean not null default true,
  created_at  timestamptz not null default now()
);

-- Only active staff can manage sensitive data.
create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.active and p.role in ('owner','admin','support','accountant')
  );
$$;

create or replace function public.is_manager() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.active and p.role in ('owner','admin')
  );
$$;

-- ---------- 2. Products and plans ----------
create table if not exists public.products (
  id            uuid primary key default gen_random_uuid(),
  slug          text unique not null,
  name          text not null,
  letter        text default '',
  color         text default '#0e9f6e',
  category      text not null default 'أخرى',
  description   text default '',
  price         numeric(12,2) not null default 0,
  compare_price numeric(12,2) default 0,
  image_url     text default '',
  badge         text default '',
  rating        numeric(2,1) default 5,
  sold          integer default 0,
  active        boolean default true,
  created_at    timestamptz default now()
);

create table if not exists public.product_plans (
  id          uuid primary key default gen_random_uuid(),
  product_id  uuid not null references public.products on delete cascade,
  label       text not null,
  months      integer not null default 1,
  price       numeric(12,2) not null default 0,
  tag         text default '',
  active      boolean default true
);

-- ---------- 3. Digital stock (secret) ----------
create table if not exists public.digital_stock (
  id          uuid primary key default gen_random_uuid(),
  product_id  uuid references public.products on delete cascade,
  sku         text default '',
  email       text not null,
  password    text not null,
  note        text default '',
  used        boolean not null default false,
  order_id    uuid,
  used_at     timestamptz,
  created_at  timestamptz default now()
);
-- Upgrade v1.0 -> v1.1: stock is addressed by text SKU.
alter table public.digital_stock add column if not exists sku text default '';
alter table public.digital_stock alter column product_id drop not null;

create index if not exists digital_stock_avail on public.digital_stock (product_id) where used = false;
create index if not exists digital_stock_sku_avail on public.digital_stock (sku) where used = false;

-- ---------- 4. Customers ----------
create table if not exists public.customers (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  phone       text unique not null,
  wilaya      text default '',
  commune     text default '',
  address     text default '',
  tags        text[] default '{}',
  notes       jsonb default '[]'::jsonb,
  created_at  timestamptz default now()
);
create index if not exists customers_phone on public.customers (phone);

-- ---------- 5. Orders ----------
-- Enum types are wrapped so the script can be re-run safely.
do $$
begin
  create type public.order_status as enum ('pending','paid','delivered','awaiting_stock','cancelled');
exception when duplicate_object then null;
end $$;

do $$
begin
  create type public.pay_method as enum ('ccp','baridimob','card','usdt','cod');
exception when duplicate_object then null;
end $$;

create table if not exists public.orders (
  id             uuid primary key default gen_random_uuid(),
  no             text unique not null,
  customer_id    uuid references public.customers on delete set null,
  name           text not null,
  phone          text not null,
  wilaya         text default '',
  commune        text default '',
  address        text default '',
  note           text default '',
  payment_method public.pay_method not null default 'ccp',
  proof_url      text default '',
  subtotal       numeric(12,2) not null default 0,
  discount       numeric(12,2) default 0,
  shipping       numeric(12,2) default 0,
  total          numeric(12,2) not null default 0,
  coupon         text default '',
  status         public.order_status not null default 'pending',
  payment_status text not null default 'unpaid',
  delivery       jsonb default '[]'::jsonb,
  timeline       jsonb default '[]'::jsonb,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz default now(),
  delivered_at   timestamptz
);
create index if not exists orders_phone on public.orders (phone);
create index if not exists orders_status on public.orders (status, created_at desc);

create table if not exists public.order_items (
  id          uuid primary key default gen_random_uuid(),
  order_id    uuid not null references public.orders on delete cascade,
  product_id  uuid references public.products on delete set null,
  plan_id     uuid references public.product_plans on delete set null,
  sku         text default '',
  name        text not null,
  plan_label  text default '',
  qty         integer not null default 1,
  price       numeric(12,2) not null default 0
);

-- Upgrade: link order items to products by SKU.
alter table public.order_items add column if not exists sku text default '';

-- ---------- 6. Coupons, expenses, settings ----------
create table if not exists public.coupons (
  id         uuid primary key default gen_random_uuid(),
  code       text unique not null,
  type       text not null default 'percent' check (type in ('percent','fixed')),
  value      numeric(12,2) not null default 0,
  min_total  numeric(12,2) default 0,
  uses       integer default 0,
  max_uses   integer default 100,
  active     boolean default true,
  expires_at timestamptz
);

create table if not exists public.expenses (
  id         uuid primary key default gen_random_uuid(),
  title      text not null,
  amount     numeric(12,2) not null default 0,
  category   text default 'أخرى',
  date       date not null default current_date,
  created_at timestamptz default now()
);

create table if not exists public.settings (
  id         integer primary key default 1 check (id = 1),
  data       jsonb not null default '{}'::jsonb,
  updated_at timestamptz default now()
);

create table if not exists public.activity_log (
  id         bigserial primary key,
  actor      text default 'النظام',
  action     text not null,
  at         timestamptz default now()
);

-- ---------- 7. Conversations ----------
create table if not exists public.conversations (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  phone      text not null,
  status     text default 'open',
  last_at    timestamptz default now()
);

create table if not exists public.messages (
  id              uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations on delete cascade,
  sender          text not null default 'agent' check (sender in ('customer','agent')),
  text            text not null,
  at              timestamptz default now()
);

-- ---------- 8. Delivery log (used by reports) ----------
create table if not exists public.order_deliveries (
  id         bigserial primary key,
  order_id   uuid not null references public.orders on delete cascade,
  item       text,
  email      text,
  password   text,
  created_at timestamptz default now()
);

-- ---------- 9. Order number sequence ----------
create sequence if not exists order_no_seq start 1041;
