-- ============================================================
--  DAMANE | Part 2/3 - Functions (orders, delivery, tracking)
--  Generated from sql/schema.sql - do not edit by hand.
-- ============================================================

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
