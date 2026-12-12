/* ============================================================
   طبقة Supabase — ضمانة
   تستعمل anon key فقط. لا تضع service_role هنا أبدًا.
   - SB        : قراءة عامة (منتجات، كوبونات) + إنشاء/تتبع طلب
   - Cloud     : أدوات مساعدة (اختبار، رفع ملفات، دفع طلب، تسجيل دخول)
   - req/...   : أدوات داخلية تستعملها لوحة التحكم السحابية
   ============================================================ */
import { CONFIG, isCloud } from './config.js';

/* الصفحات تستورد isCloud من هنا */
export { isCloud };

const _cache = {};

function base() { return (CONFIG.supabase.url || '').replace(/\/$/, ''); }
export function url(path) { return base() + path; }

export function headers(extra = {}, admin = false) {
  const h = {
    apikey: CONFIG.supabase.anonKey,
    'Content-Type': 'application/json',
    ...extra,
  };
  const tok = admin ? (sessionStorage.getItem('damane_admin_jwt') || '') : '';
  h.Authorization = 'Bearer ' + (tok || CONFIG.supabase.anonKey);
  return h;
}

export async function req(path, { method = 'GET', body, admin = false, prefer } = {}) {
  if (!isCloud()) throw new Error('Supabase غير مُعد. املأ assets/js/config.js');
  const h = headers({}, admin);
  if (prefer) h.Prefer = prefer;
  const r = await fetch(url(path), { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) });
  const txt = await r.text();
  let data = null; try { data = txt ? JSON.parse(txt) : null; } catch { data = txt; }
  if (!r.ok) {
    const msg = (data && (data.message || data.error_description || data.error || data.hint)) || ('HTTP ' + r.status);
    throw new Error(msg);
  }
  return data;
}

/* ============== تحويل صفوف قاعدة البيانات إلى شكل المتجر ============== */
export function mapProduct(p) {
  return {
    id: p.id,
    slug: p.slug,
    name: p.name,
    letter: p.letter || (p.name || '?').slice(0, 2),
    color: p.color || '#0e9f6e',
    category: p.category || 'أخرى',
    desc: p.description || '',
    price: Number(p.price) || 0,
    compare_price: Number(p.compare_price) || 0,
    image: p.image_url || '',
    badge: p.badge || '',
    rating: Number(p.rating) || 5,
    sold: Number(p.sold) || 0,
    active: p.active !== false,
    created_at: p.created_at,
    plans: (p.product_plans || [])
      .filter((pl) => pl.active !== false)
      .map((pl) => ({
        id: pl.id, product_id: pl.product_id, label: pl.label,
        months: Number(pl.months) || 1, price: Number(pl.price) || 0,
        tag: pl.tag || '', active: pl.active !== false,
      }))
      .sort((a, b) => a.months - b.months),
  };
}

export function mapOrder(o) {
  return {
    ...o,
    total: Number(o.total) || 0,
    subtotal: Number(o.subtotal) || 0,
    discount: Number(o.discount) || 0,
    shipping: Number(o.shipping) || 0,
    proof: o.proof_url || '',
    delivery: o.delivery || [],
    timeline: o.timeline || [],
    items: (o.order_items || []).map((i) => ({ ...i, price: Number(i.price) || 0 })),
  };
}

/* رفع ملف (base64) إلى bucket عام وإرجاع الرابط */
export async function uploadProof(base64, name = 'f', bucket = 'proofs') {
  if (!base64 || !String(base64).startsWith('data:')) return '';
  const m = String(base64).match(/^data:([^;]+);base64,(.+)$/);
  if (!m) return '';
  const mime = m[1] || 'image/jpeg';
  const ext = mime.includes('png') ? 'png' : mime.includes('webp') ? 'webp' : 'jpg';
  const bin = atob(m[2]);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const fileName = `${bucket}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${String(name).replace(/\D/g, '').slice(-6) || 'x'}.${ext}`;
  const r = await fetch(url('/storage/v1/object/' + fileName), {
    method: 'POST',
    headers: {
      apikey: CONFIG.supabase.anonKey,
      Authorization: 'Bearer ' + (sessionStorage.getItem('damane_admin_jwt') || CONFIG.supabase.anonKey),
      'Content-Type': mime,
      'x-upsert': 'true',
    },
    body: bytes,
  });
  if (!r.ok) throw new Error('رفع الملف فشل: ' + (await r.text()).slice(0, 120));
  return url('/storage/v1/object/public/' + fileName);
}

/* ============== واجهة القراءة العامة ============== */
export const SB = {
  async products() {
    if (_cache.products && Date.now() - _cache.productsAt < 60000) return _cache.products;
    const data = await req('/rest/v1/products?select=*,product_plans(*)&active=eq.true&order=sold.desc');
    const rows = (data || []).map(mapProduct);
    _cache.products = rows; _cache.productsAt = Date.now();
    return rows;
  },

  async productBySlug(slug) {
    const list = await SB.products();
    return list.find((p) => p.slug === slug || p.id === slug) || null;
  },

  clearCache() { delete _cache.products; delete _cache.productsAt; },

  async findCoupon(code) {
    const rows = await req('/rest/v1/coupons?select=*&code=eq.' + encodeURIComponent(String(code).toUpperCase()) + '&active=eq.true&limit=1');
    return (rows && rows[0]) || null;
  },

  async createOrder(order, items) {
    let proof_url = '';
    if (order.proof) proof_url = await uploadProof(order.proof, order.phone, 'proofs');
    const res = await req('/rest/v1/rpc/create_order', {
      method: 'POST',
      body: {
        payload: {
          name: order.name,
          phone: order.phone,
          wilaya: order.wilaya || '',
          commune: order.commune || '',
          address: order.address || '',
          note: order.note || '',
          payment_method: order.payment_method || 'ccp',
          proof_url,
          coupon: order.coupon || '',
          discount: order.discount || 0,
          items: items.map((i) => ({
            product_id: /^[0-9a-f-]{36}$/i.test(i.product_id || '') ? i.product_id : null,
            plan_id: /^[0-9a-f-]{36}$/i.test(i.plan_id || '') ? i.plan_id : null,
            name: i.name, plan_label: i.plan_label || '',
            sku: i.slug || i.sku || '',
            qty: i.qty, price: i.price,
          })),
        },
      },
    });
    SB.clearCache();
    return res;
  },

  async trackOrder(no, phone) {
    try {
      const r = await req('/rest/v1/rpc/track_order', { method: 'POST', body: { p_no: no, p_phone: phone } });
      if (r && r.no) return r;
    } catch { /* fallback */ }
    const rows = await req('/rest/v1/orders?select=*,order_items(*)&no=ilike.' + encodeURIComponent(no) + '&phone=eq.' + encodeURIComponent(phone) + '&limit=1');
    return rows && rows[0] ? mapOrder(rows[0]) : null;
  },

  async ordersByPhone(phone) {
    const rows = await req('/rest/v1/orders?select=*,order_items(*)&phone=eq.' + encodeURIComponent(phone) + '&order=created_at.desc');
    return (rows || []).map(mapOrder);
  },

  /* توفر المخزون لكل SKU (أعداد فقط) — لإظهار حالة التسليم بصدق */
  async stock() {
    try {
      const r = await req('/rest/v1/rpc/public_stock', { method: 'POST', body: {} });
      return r && typeof r === 'object' ? r : {};
    } catch { return {}; }
  },

  async getOrder(id) {
    const rows = await req('/rest/v1/orders?select=*,order_items(*)&id=eq.' + encodeURIComponent(id) + '&limit=1');
    return rows && rows[0] ? mapOrder(rows[0]) : null;
  },

  async getOrderByNo(no) {
    const rows = await req('/rest/v1/orders?select=*,order_items(*)&no=ilike.' + encodeURIComponent(no) + '&limit=1');
    return rows && rows[0] ? mapOrder(rows[0]) : null;
  },

  async updateOrderProof(orderId, proofBase64) {
    const proof_url = await uploadProof(proofBase64, 'proof', 'proofs');
    await req('/rest/v1/orders?id=eq.' + encodeURIComponent(orderId), { method: 'PATCH', admin: true, body: { proof_url } });
    return proof_url;
  },

  /* إرفاق إيصال من حساب العميل (بدون تسجيل دخول) */
  async attachProof(no, phone, proofBase64) {
    const proof_url = await uploadProof(proofBase64, phone, 'proofs');
    return await req('/rest/v1/rpc/attach_proof', { method: 'POST', body: { p_no: no, p_phone: phone, p_url: proof_url } });
  },

  async settings() {
    try {
      const rows = await req('/rest/v1/settings?id=eq.1&select=data');
      return (rows && rows[0] && rows[0].data) || null;
    } catch { return null; }
  },
};

/* ============== أدوات مساعدة للمزامنة ============== */
export const Cloud = {
  enabled: isCloud,

  /* اختبار الاتصال */
  async test() {
    if (!isCloud()) return { ok: false, error: 'لم تُضبط مفاتيح Supabase في config.js' };
    try {
      const rows = await req('/rest/v1/products?select=id,name&limit=3');
      return { ok: true, count: Array.isArray(rows) ? rows.length : 0 };
    } catch (e) { return { ok: false, error: e.message }; }
  },

  /* رفع صورة */
  upload(bucket, base64, prefix = 'f') { return uploadProof(base64, prefix, bucket); },

  /* دفع طلب إلى السحابة (best-effort: لا يعطّل الشراء إن فشل) */
  async pushOrder(order, items, proof = '') {
    if (!isCloud()) return { ok: false, skipped: true };
    try {
      const res = await SB.createOrder({ ...order, proof }, items);
      return { ok: true, ...(res || {}) };
    } catch (e) {
      console.warn('[cloud] pushOrder', e);
      return { ok: false, error: e.message };
    }
  },

  /* تسجيل دخول سحابي (للمدير) */
  async signIn(email, password) {
    if (!isCloud()) throw new Error('Supabase غير مُعد');
    const r = await fetch(url('/auth/v1/token?grant_type=password'), {
      method: 'POST',
      headers: { apikey: CONFIG.supabase.anonKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const j = await r.json();
    if (!r.ok) throw new Error(j.error_description || j.msg || j.error || 'فشل الدخول');
    return j;
  },
};
