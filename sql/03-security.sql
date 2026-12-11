-- ============================================================
--  DAMANE | Part 3/3 - Security (RLS) and storage
--  Generated from sql/schema.sql - do not edit by hand.
-- ============================================================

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
grant execute on function public.track_orders_by_phone(text) to anon, authenticated;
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
