-- ============================================================
--  DAMANE | Database schema for Supabase (PostgreSQL)
--  Run once in the SQL Editor: https://supabase.com/dashboard
--  Copy page (recommended on phone): https://damane.netlify.app/sql.html
--  Parts: 1) tables  2) functions  3) security & storage
--  The script is safe to run more than once (idempotent).
-- ============================================================

-- @part:1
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

-- @part:2
-- ============================================================
--  FUNCTIONS
-- ============================================================

-- Next order number. The random suffix makes the number unguessable so that
-- tracking cannot be enumerated with a phone number alone.
create or replace function public.next_order_no() returns text
language sql as $$
  select 'DMN-' || nextval('order_no_seq') || '-'
         || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6));
$$;

-- Create an order from the storefront (anonymous visitor).
create or replace function public.create_order(payload jsonb)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_customer uuid;
  v_order    uuid;
  v_no       text;
  v_item     jsonb;
  v_total    numeric := 0;
begin
  insert into customers (name, phone, wilaya, commune, address)
  values (payload->>'name', payload->>'phone', coalesce(payload->>'wilaya',''),
          coalesce(payload->>'commune',''), coalesce(payload->>'address',''))
  on conflict (phone) do update
    set name = excluded.name,
        wilaya = coalesce(nullif(excluded.wilaya,''), customers.wilaya),
        commune = coalesce(nullif(excluded.commune,''), customers.commune),
        address = coalesce(nullif(excluded.address,''), customers.address)
  returning id into v_customer;

  for v_item in select * from jsonb_array_elements(payload->'items') loop
    v_total := v_total + coalesce((v_item->>'price')::numeric, 0) * coalesce((v_item->>'qty')::int, 1);
  end loop;

  v_no := next_order_no();
  insert into orders (no, customer_id, name, phone, wilaya, commune, address, note,
                      payment_method, proof_url, coupon, subtotal, discount, total, status, timeline)
  values (v_no, v_customer, payload->>'name', payload->>'phone', coalesce(payload->>'wilaya',''),
          coalesce(payload->>'commune',''), coalesce(payload->>'address',''), coalesce(payload->>'note',''),
          coalesce((payload->>'payment_method')::pay_method, 'ccp'),
          coalesce(payload->>'proof_url',''), coalesce(payload->>'coupon',''),
          v_total, coalesce((payload->>'discount')::numeric, 0),
          v_total - coalesce((payload->>'discount')::numeric, 0),
          'pending', jsonb_build_array(jsonb_build_object('at', now(), 'status','pending','note','تم إنشاء الطلب')))
  returning id into v_order;

  for v_item in select * from jsonb_array_elements(payload->'items') loop
    insert into order_items (order_id, product_id, plan_id, sku, name, plan_label, qty, price)
    values (v_order,
            nullif(v_item->>'product_id','')::uuid,
            nullif(v_item->>'plan_id','')::uuid,
            coalesce(v_item->>'sku',''),
            coalesce(v_item->>'name','منتج'),
            coalesce(v_item->>'plan_label',''),
            coalesce((v_item->>'qty')::int, 1),
            coalesce((v_item->>'price')::numeric, 0));
  end loop;

  return jsonb_build_object('ok', true, 'order_id', v_order, 'no', v_no, 'total', v_total);
end $$;

-- Attach a payment receipt from the order page (visitor knows order no + phone).
create or replace function public.attach_proof(p_no text, p_phone text, p_url text)
returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  update orders
     set proof_url = p_url, updated_at = now(),
         timeline = coalesce(timeline,'[]'::jsonb) || jsonb_build_array(
           jsonb_build_object('at', now(), 'status','proof','note','أُرفق إيصال الدفع'))
   where lower(no) = lower(p_no) and phone = p_phone;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'الطلب غير موجود');
  end if;
  return jsonb_build_object('ok', true, 'url', p_url);
end $$;

-- Deliver an order automatically from stock (staff only).
create or replace function public.deliver_order(p_order uuid)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_item   record;
  v_stock  record;
  v_deliv  jsonb := '[]'::jsonb;
  v_creds  jsonb;
  v_need   int;
  v_avail  int;
begin
  if not public.is_staff() then
    return jsonb_build_object('ok', false, 'error', 'غير مصرح');
  end if;

  -- 1) Check stock is sufficient before consuming anything.
  for v_item in select * from order_items where order_id = p_order loop
    select count(*) into v_avail
      from digital_stock
     where used = false
       and (
         (coalesce(v_item.sku, '') <> '' and sku = v_item.sku)
         or (coalesce(v_item.sku, '') = '' and v_item.product_id is not null and product_id = v_item.product_id)
       );

    if v_avail < v_item.qty then
      update orders set status = 'awaiting_stock', updated_at = now() where id = p_order;
      return jsonb_build_object('ok', false, 'error', 'مخزون غير كافٍ: ' || v_item.name,
                                'missing', v_item.qty - v_avail, 'sku', coalesce(v_item.sku, ''));
    end if;
  end loop;

  -- 2) Consume and deliver.
  for v_item in select * from order_items where order_id = p_order loop
    v_need := v_item.qty;
    v_creds := '[]'::jsonb;

    for v_stock in
      select * from digital_stock
      where used = false
        and (
          (coalesce(v_item.sku, '') <> '' and sku = v_item.sku)
          or (coalesce(v_item.sku, '') = '' and v_item.product_id is not null and product_id = v_item.product_id)
        )
      order by created_at
      for update skip locked
      limit v_need
    loop
      update digital_stock
        set used = true, order_id = p_order, used_at = now()
        where id = v_stock.id;
      v_creds := v_creds || jsonb_build_object('email', v_stock.email, 'password', v_stock.password, 'note', v_stock.note);
      v_need := v_need - 1;
    end loop;

    if v_need > 0 then
      update orders set status = 'awaiting_stock', updated_at = now() where id = p_order;
      return jsonb_build_object('ok', false, 'error', 'مخزون غير كافٍ: ' || v_item.name);
    end if;

    insert into order_deliveries (order_id, item, email, password)
    select p_order, v_item.name, (c->>'email'), (c->>'password')
      from jsonb_array_elements(v_creds) c;

    v_deliv := v_deliv || jsonb_build_object(
      'name', v_item.name, 'plan', v_item.plan_label, 'qty', v_item.qty, 'creds', v_creds);
  end loop;

  update orders
     set status = 'delivered', payment_status = 'paid', delivered_at = now(),
         updated_at = now(), delivery = v_deliv,
         timeline = coalesce(timeline,'[]'::jsonb) || jsonb_build_array(
           jsonb_build_object('at', now(), 'status','delivered','note','تم تسليم بيانات الاشتراك تلقائيًا'))
   where id = p_order;

  return jsonb_build_object('ok', true);
end $$;

-- Confirm payment + automatic delivery in one click (staff only).
create or replace function public.confirm_and_deliver(p_order uuid)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare v jsonb;
begin
  if not public.is_staff() then
    return jsonb_build_object('ok', false, 'error', 'غير مصرح');
  end if;

  update orders
     set status = 'paid', payment_status = 'paid', updated_at = now(),
         timeline = coalesce(timeline,'[]'::jsonb) || jsonb_build_array(
           jsonb_build_object('at', now(), 'status','paid','note','تم تأكيد الدفع'))
   where id = p_order and status in ('pending','paid','awaiting_stock');

  if not found then
    return jsonb_build_object('ok', false, 'error', 'هذا الطلب غير قابل للتأكيد');
  end if;

  v := public.deliver_order(p_order);
  return jsonb_build_object('ok', true, 'paid', true,
                            'delivered', coalesce((v->>'ok')::boolean, false),
                            'error', coalesce(v->>'error', ''));
end $$;

-- Cloud stock summary grouped by SKU (staff only).
create or replace function public.cloud_stock_summary()
returns jsonb
language sql security definer set search_path = public as $$
  select case when public.is_staff() then coalesce(jsonb_agg(x order by x->>'sku'), '[]'::jsonb) else '[]'::jsonb end
  from (
    select jsonb_build_object('sku', coalesce(nullif(sku,''), 'بدون-معرّف'),
                              'total', count(*),
                              'available', count(*) filter (where not used)) as x
      from digital_stock
     group by coalesce(nullif(sku,''), 'بدون-معرّف')
  ) t;
$$;

-- Public stock availability (counts only, no credentials).
-- Used by the storefront to show an honest "available now" badge.
create or replace function public.public_stock()
returns jsonb
language sql security definer set search_path = public as $$
  select coalesce(jsonb_object_agg(sku, n), '{}'::jsonb)
  from (
    select lower(sku) as sku, count(*) as n
      from digital_stock
     where used = false and coalesce(sku, '') <> ''
     group by lower(sku)
  ) t;
$$;

-- Phone-only listing was removed: it exposed delivered credentials to anyone
-- who knew a customer's phone number. Tracking now requires order no + phone.
drop function if exists public.track_orders_by_phone(text);

-- Customer order tracking (order number + phone; does not expose customer records).
create or replace function public.track_order(p_no text, p_phone text)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare v jsonb;
begin
  select jsonb_build_object(
    'no', no, 'status', status, 'total', total, 'created_at', created_at,
    'items', (select jsonb_agg(jsonb_build_object('name', name, 'plan', plan_label, 'qty', qty))
              from order_items where order_id = orders.id),
    'delivery', delivery)
  into v
  from orders
  where lower(no) = lower(p_no) and phone = p_phone
  limit 1;
  return coalesce(v, '{}'::jsonb);
end $$;

-- Quick dashboard statistics.
create or replace function public.dashboard_stats()
returns jsonb
language sql security definer set search_path = public as $$
  select jsonb_build_object(
    'revenue', coalesce(sum(total) filter (where status in ('paid','delivered')), 0),
    'orders', count(*),
    'pending', count(*) filter (where status = 'pending'),
    'delivered', count(*) filter (where status = 'delivered'),
    'customers', (select count(*) from customers)
  ) from orders where public.is_staff();
$$;

-- @part:3
-- ============================================================
--  SECURITY (RLS) + STORAGE
-- ============================================================
alter table public.profiles          enable row level security;
alter table public.products          enable row level security;
alter table public.product_plans     enable row level security;
alter table public.digital_stock     enable row level security;
alter table public.customers         enable row level security;
alter table public.orders            enable row level security;
alter table public.order_items       enable row level security;
alter table public.coupons           enable row level security;
alter table public.expenses          enable row level security;
alter table public.settings          enable row level security;
alter table public.activity_log      enable row level security;
alter table public.conversations     enable row level security;
alter table public.messages          enable row level security;
alter table public.order_deliveries  enable row level security;

-- Public storefront: read products, plans, settings.
drop policy if exists p_products_read on public.products;
create policy p_products_read on public.products for select using (active or public.is_staff());
drop policy if exists p_products_write on public.products;
create policy p_products_write on public.products for all using (public.is_manager()) with check (public.is_manager());

drop policy if exists p_plans_read on public.product_plans;
create policy p_plans_read on public.product_plans for select using (active or public.is_staff());
drop policy if exists p_plans_write on public.product_plans;
create policy p_plans_write on public.product_plans for all using (public.is_manager()) with check (public.is_manager());

-- Stock: never readable from the browser (delivery only through the function).
drop policy if exists p_stock_mgr on public.digital_stock;
create policy p_stock_mgr on public.digital_stock for all using (public.is_manager()) with check (public.is_manager());

-- Customers: staff only.
drop policy if exists p_customers on public.customers;
create policy p_customers on public.customers for all using (public.is_staff()) with check (public.is_staff());

-- Orders: visitors may insert, reading is staff only.
drop policy if exists p_orders_insert on public.orders;
create policy p_orders_insert on public.orders for insert with check (true);
drop policy if exists p_orders_staff on public.orders;
create policy p_orders_staff on public.orders for select using (public.is_staff());
drop policy if exists p_orders_update on public.orders;
create policy p_orders_update on public.orders for update using (public.is_staff());

drop policy if exists p_items_insert on public.order_items;
create policy p_items_insert on public.order_items for insert with check (true);
drop policy if exists p_items_staff on public.order_items;
create policy p_items_staff on public.order_items for select using (public.is_staff());

-- Coupons: readable to validate, managed by managers.
drop policy if exists p_coupons_read on public.coupons;
create policy p_coupons_read on public.coupons for select using (active or public.is_staff());
drop policy if exists p_coupons_mgr on public.coupons;
create policy p_coupons_mgr on public.coupons for all using (public.is_manager()) with check (public.is_manager());

-- Expenses, activity, team.
drop policy if exists p_expenses on public.expenses;
create policy p_expenses on public.expenses for all using (public.is_manager()) with check (public.is_manager());
drop policy if exists p_activity on public.activity_log;
create policy p_activity on public.activity_log for all using (public.is_staff()) with check (public.is_staff());
drop policy if exists p_profiles_self on public.profiles;
create policy p_profiles_self on public.profiles for select using (id = auth.uid() or public.is_manager());
drop policy if exists p_profiles_mgr on public.profiles;
create policy p_profiles_mgr on public.profiles for all using (public.is_manager()) with check (public.is_manager());

-- Conversations: support team.
drop policy if exists p_conv on public.conversations;
create policy p_conv on public.conversations for all using (public.is_staff()) with check (public.is_staff());
drop policy if exists p_msg on public.messages;
create policy p_msg on public.messages for all using (public.is_staff()) with check (public.is_staff());

-- Settings: public read, manager write.
drop policy if exists p_settings_read on public.settings;
create policy p_settings_read on public.settings for select using (true);
drop policy if exists p_settings_write on public.settings;
create policy p_settings_write on public.settings for all using (public.is_manager()) with check (public.is_manager());

-- Delivery log.
drop policy if exists p_deliv on public.order_deliveries;
create policy p_deliv on public.order_deliveries for all using (public.is_staff()) with check (public.is_staff());

-- ---------- Privileges ----------
-- Tables created through the Management API do not inherit Supabase's default
-- grants, so grant them explicitly. RLS still restricts every row.
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to anon, authenticated;
grant usage, select on all sequences in schema public to anon, authenticated;
grant execute on all functions in schema public to anon, authenticated;

alter default privileges in schema public
  grant select, insert, update, delete on tables to anon, authenticated;
alter default privileges in schema public
  grant usage, select on sequences to anon, authenticated;
alter default privileges in schema public
  grant execute on functions to anon, authenticated;

-- Supabase revokes EXECUTE on new functions by default, so grant it explicitly too.
grant execute on function public.create_order(jsonb) to anon, authenticated;
grant execute on function public.attach_proof(text, text, text) to anon, authenticated;
grant execute on function public.track_order(text, text) to anon, authenticated;
grant execute on function public.public_stock() to anon, authenticated;
grant execute on function public.deliver_order(uuid) to authenticated;
grant execute on function public.confirm_and_deliver(uuid) to authenticated;
grant execute on function public.cloud_stock_summary() to authenticated;
grant execute on function public.dashboard_stats() to authenticated;

-- ---------- Storage buckets: product images and payment receipts ----------
insert into storage.buckets (id, name, public) values ('products', 'products', true)
  on conflict (id) do update set public = true;
insert into storage.buckets (id, name, public) values ('proofs', 'proofs', true)
  on conflict (id) do update set public = true;

drop policy if exists s_products_read on storage.objects;
create policy s_products_read on storage.objects for select
  using (bucket_id = 'products');
drop policy if exists s_products_write on storage.objects;
create policy s_products_write on storage.objects for all to authenticated
  using (bucket_id = 'products' and public.is_manager())
  with check (bucket_id = 'products' and public.is_manager());

-- Receipts: visitors upload, reading is public (unguessable URLs).
drop policy if exists s_proofs_insert on storage.objects;
create policy s_proofs_insert on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'proofs');
drop policy if exists s_proofs_read on storage.objects;
create policy s_proofs_read on storage.objects for select to anon, authenticated
  using (bucket_id = 'proofs');

-- End of schema.
