/* ============================================================
   طبقة البيانات — تعمل محليًا (localStorage) ومهيّأة لـ Supabase
   ============================================================ */
import { seedData } from './seed.js';
import { CONFIG } from './config.js';

const KEY = 'damane_db_v1';
const listeners = new Set();
let db = null;

const uid = (p) => p + '_' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);
const nowIso = () => new Date().toISOString();
const money0 = (n) => Math.round(Number(n) || 0);

/* قيم الدفع والاتصال: config.js هو المصدر الوحيد.
   أي متصفح ما زال يحمل القيم الافتراضية القديمة يُحدَّث تلقائيًا. */
const LEGACY = {
  ccp: ['0012345678 clé 45'],
  baridimob: ['00799999001234567890'],
  usdt: ['TQ5...', 'TQ5dm...'],
  phone: ['0555 00 00 00'],
  whatsapp: ['213555000000'],
};
const FROM_CONFIG = {
  ccp: CONFIG.payment.ccp,
  baridimob: CONFIG.payment.baridimob,
  usdt: CONFIG.payment.usdt,
  phone: CONFIG.supportPhone,
  whatsapp: CONFIG.whatsapp,
};
function syncSettings(d) {
  if (!d || !d.settings) return false;
  let changed = false;
  for (const k of Object.keys(FROM_CONFIG)) {
    const cur = String(d.settings[k] || '').trim();
    if (!cur || (LEGACY[k] || []).includes(cur)) { d.settings[k] = FROM_CONFIG[k]; changed = true; }
  }
  return changed;
}

function load() {
  if (db) return db;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      db = JSON.parse(raw);
      if (syncSettings(db)) persist();
      return db;
    }
  } catch (e) { console.warn('[store] قراءة فاشلة', e); }
  db = seedData();
  persist();
  return db;
}
function persist() {
  try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { console.warn('[store] حفظ فاشل', e); }
}
function commit() { persist(); listeners.forEach((f) => { try { f(); } catch {} }); }
export function subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }
export const raw = () => load();

/* ================================ منتجات ================================ */
const products = {
  list({ activeOnly = false, q = '', cat = '' } = {}) {
    let r = load().products.slice();
    if (activeOnly) r = r.filter((p) => p.active);
    if (cat) r = r.filter((p) => p.category === cat);
    if (q) {
      const s = q.trim().toLowerCase();
      r = r.filter((p) => (p.name + ' ' + p.desc + ' ' + p.category).toLowerCase().includes(s));
    }
    return r.sort((a, b) => (b.sold || 0) - (a.sold || 0));
  },
  get(id) { return load().products.find((p) => p.id === id) || null; },
  bySlug(slug) { return load().products.find((p) => p.slug === slug) || null; },
  categories() { return [...new Set(load().products.map((p) => p.category))]; },
  save(data) {
    const d = load();
    if (data.id) {
      const i = d.products.findIndex((p) => p.id === data.id);
      if (i > -1) d.products[i] = { ...d.products[i], ...data };
    } else {
      const slug = (data.slug || data.name || 'product').toString().trim()
        .replace(/\s+/g, '-').replace(/[^\w\u0600-\u06FF-]/g, '').toLowerCase() || uid('p');
      d.products.push({
        id: uid('p'), slug, letter: (data.letter || data.name || 'P').slice(0, 3),
        color: data.color || '#0e9f6e', category: data.category || 'أخرى',
        desc: '', price: 0, compare_price: 0, image: '', badge: '', rating: 5, sold: 0,
        active: true, created_at: nowIso(), ...data,
      });
    }
    commit(); return true;
  },
  remove(id) {
    const d = load();
    d.products = d.products.filter((p) => p.id !== id);
    d.plans = d.plans.filter((p) => p.product_id !== id);
    d.stock = d.stock.filter((s) => s.product_id !== id);
    commit(); return true;
  },
  lowStock() {
    const d = load();
    return d.products.map((p) => ({
      product: p,
      available: d.stock.filter((s) => s.product_id === p.id && !s.used).length,
    })).filter((x) => x.available <= 2);
  },
};

/* ================================ الباقات ================================ */
const plans = {
  forProduct(pid, activeOnly = false) {
    return load().plans.filter((p) => p.product_id === pid && (!activeOnly || p.active))
      .sort((a, b) => a.months - b.months);
  },
  get(id) { return load().plans.find((p) => p.id === id) || null; },
  save(data) {
    const d = load();
    if (data.id) {
      const i = d.plans.findIndex((p) => p.id === data.id);
      if (i > -1) d.plans[i] = { ...d.plans[i], ...data };
    } else {
      d.plans.push({ id: uid('pl'), product_id: data.product_id, label: 'شهر واحد', months: 1, price: 0, tag: '', active: true, ...data });
    }
    commit(); return true;
  },
  remove(id) { const d = load(); d.plans = d.plans.filter((p) => p.id !== id); commit(); return true; },
};

/* ================================ المخزون الرقمي ================================ */
const stock = {
  list(pid) {
    const d = load();
    return d.stock.filter((s) => !pid || s.product_id === pid)
      .sort((a, b) => Number(a.used) - Number(b.used));
  },
  available(pid) { return load().stock.filter((s) => s.product_id === pid && !s.used).length; },
  counts() {
    const d = load(); const m = {};
    d.products.forEach((p) => { m[p.id] = 0; });
    d.stock.forEach((s) => { if (!s.used) m[s.product_id] = (m[s.product_id] || 0) + 1; });
    return m;
  },
  add(pid, lines) {
    const d = load();
    const rows = String(lines).split('\n').map((l) => l.trim()).filter(Boolean).map((line) => {
      const parts = line.split(/[|,;\t]/).map((x) => x.trim());
      return { id: uid('st'), product_id: pid, email: parts[0] || '', password: parts[1] || '', note: parts[2] || '', used: false, order_id: '', used_at: '', created_at: nowIso() };
    });
    d.stock.push(...rows); commit(); return rows.length;
  },
  remove(id) { const d = load(); d.stock = d.stock.filter((s) => s.id !== id); commit(); return true; },
  releaseByOrder(orderId) {
    const d = load();
    d.stock.forEach((s) => { if (s.order_id === orderId) { s.used = false; s.order_id = ''; s.used_at = ''; } });
    commit(); return true;
  },
};

/* ================================ العملاء ================================ */
const customers = {
  list(q = '') {
    const d = load();
    let r = d.customers.slice();
    if (q) { const s = q.toLowerCase(); r = r.filter((c) => (c.name + ' ' + c.phone + ' ' + c.wilaya).toLowerCase().includes(s)); }
    return r.map((c) => ({ ...c, ...customerStats(c.id) })).sort((a, b) => b.total - a.total);
  },
  get(id) { const c = load().customers.find((x) => x.id === id); return c ? { ...c, ...customerStats(id) } : null; },
  byPhone(phone) { return load().customers.find((x) => x.phone === phone) || null; },
  ensure({ name, phone, wilaya, commune, address }) {
    const d = load();
    let c = d.customers.find((x) => x.phone === phone);
    if (!c) {
      c = { id: uid('c'), name, phone, wilaya, commune, address, tags: [], notes: [], created_at: nowIso() };
      d.customers.push(c);
    } else {
      c.name = name || c.name; c.wilaya = wilaya || c.wilaya;
      c.commune = commune || c.commune; c.address = address || c.address;
    }
    commit(); return c;
  },
  update(id, patch) {
    const d = load(); const c = d.customers.find((x) => x.id === id);
    if (!c) return false; Object.assign(c, patch); commit(); return true;
  },
  addNote(id, text, actor = 'الأدمن') {
    const d = load(); const c = d.customers.find((x) => x.id === id);
    if (!c) return false;
    c.notes = c.notes || []; c.notes.push({ at: nowIso(), text, actor }); commit(); return true;
  },
  remove(id) { const d = load(); d.customers = d.customers.filter((c) => c.id !== id); commit(); return true; },
  segments() {
    const all = customers.list();
    const day = 86400000;
    return {
      all,
      vip: all.filter((c) => c.total >= 5000 || (c.tags || []).includes('VIP')),
      repeat: all.filter((c) => c.count >= 2),
      inactive: all.filter((c) => c.last && Date.now() - new Date(c.last).getTime() > 30 * day),
      new: all.filter((c) => c.count === 1 && Date.now() - new Date(c.created_at).getTime() < 7 * day),
    };
  },
};

function customerStats(id) {
  const d = load();
  const os = d.orders.filter((o) => o.customer_id === id && o.status !== 'cancelled');
  const total = os.reduce((s, o) => s + money0(o.total), 0);
  const last = os.length ? os.map((o) => o.created_at).sort().pop() : '';
  return { count: os.length, total, last, avg: os.length ? Math.round(total / os.length) : 0 };
}

/* ================================ الطلبات ================================ */
const STATUS = {
  pending: { label: 'بانتظار الدفع', cls: 'amber' },
  paid: { label: 'مدفوع', cls: 'blue' },
  delivered: { label: 'تم التسليم', cls: 'green' },
  awaiting_stock: { label: 'بانتظار التزويد', cls: 'gray' },
  cancelled: { label: 'ملغي', cls: 'red' },
};

const orders = {
  STATUS,
  list({ status = '', q = '' } = {}) {
    const d = load();
    let r = d.orders.slice();
    if (status) r = r.filter((o) => o.status === status);
    if (q) {
      const s = q.toLowerCase();
      r = r.filter((o) => (o.no + ' ' + o.name + ' ' + o.phone + ' ' + o.wilaya).toLowerCase().includes(s));
    }
    return r.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  },
  get(id) { return load().orders.find((o) => o.id === id) || null; },
  byNo(no) { return load().orders.find((o) => o.no.toLowerCase() === String(no).toLowerCase().trim()) || null; },
  byPhone(phone) {
    return load().orders.filter((o) => o.phone === String(phone).trim())
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  },
  items(orderId) { return load().order_items.filter((i) => i.order_id === orderId); },

  quote(items, { payment_method = 'ccp', coupon = '', wilaya = '' } = {}) {
    const d = load();
    let subtotal = 0;
    const lines = items.map((it) => {
      const plan = d.plans.find((p) => p.id === it.plan_id);
      const product = d.products.find((p) => p.id === it.product_id);
      const price = plan ? plan.price : product ? product.price : 0;
      const qty = Math.max(1, money0(it.qty));
      subtotal += price * qty;
      return { ...it, qty, price, name: product ? product.name : '', slug: product ? product.slug : '', plan_label: plan ? plan.label : '' };
    });
    let discount = 0, couponRow = null;
    if (coupon) {
      couponRow = d.coupons.find((c) => c.code.toUpperCase() === String(coupon).trim().toUpperCase() && c.active);
      if (couponRow && subtotal >= (couponRow.min_total || 0)) {
        discount = couponRow.type === 'percent' ? Math.round(subtotal * couponRow.value / 100) : couponRow.value;
      } else couponRow = null;
    }
    const digital = lines.every((l) => d.products.find((p) => p.id === l.product_id));
    const shipping = 0; // منتجات رقمية = لا شحن
    return { lines, subtotal, discount, shipping, total: Math.max(0, subtotal - discount + shipping), couponRow, digital };
  },

  create({ name, phone, wilaya, commune = '', address = '', note = '', items, payment_method = 'ccp', coupon = '', proof = '' }) {
    const d = load();
    if (!name || !phone || !items || !items.length) return { ok: false, error: 'بيانات ناقصة' };
    const q = orders.quote(items, { payment_method, coupon, wilaya });
    const cust = customers.ensure({ name, phone, wilaya, commune, address });
    const n = (d.counters.order = (d.counters.order || 1040) + 1);
    const orderId = uid('o');
    const order = {
      id: orderId, no: 'DMN-' + n, customer_id: cust.id, name, phone, wilaya, commune, address, note,
      payment_method, proof, subtotal: q.subtotal, discount: q.discount, shipping: q.shipping, total: q.total,
      coupon: q.couponRow ? q.couponRow.code : '',
      status: 'pending', payment_status: 'unpaid',
      created_at: nowIso(), updated_at: nowIso(), delivered_at: '', delivery: [],
      timeline: [{ at: nowIso(), status: 'pending', note: 'تم إنشاء الطلب' }],
    };
    d.orders.push(order);
    q.lines.forEach((l) => d.order_items.push({
      id: uid('it'), order_id: orderId, product_id: l.product_id, plan_id: l.plan_id,
      name: l.name, plan_label: l.plan_label, qty: l.qty, price: l.price,
    }));
    if (q.couponRow) {
      const c = d.coupons.find((x) => x.id === q.couponRow.id);
      if (c) c.uses = (c.uses || 0) + 1;
    }
    d.products.forEach((p) => {
      const qty = q.lines.filter((l) => l.product_id === p.id).reduce((s, l) => s + l.qty, 0);
      if (qty) p.sold = (p.sold || 0) + qty;
    });
    log('طلب جديد ' + order.no + ' — ' + money0(q.total) + ' دج', name);
    commit();
    return { ok: true, order };
  },

  update(id, patch) {
    const d = load(); const o = d.orders.find((x) => x.id === id);
    if (!o) return false;
    Object.assign(o, patch, { updated_at: nowIso() }); commit(); return true;
  },

  setStatus(id, status, note = '', actor = 'الأدمن') {
    const d = load(); const o = d.orders.find((x) => x.id === id);
    if (!o) return { ok: false, error: 'غير موجود' };
    o.status = status; o.updated_at = nowIso();
    if (status === 'paid') o.payment_status = 'paid';
    if (status === 'delivered') { o.payment_status = 'paid'; o.delivered_at = nowIso(); }
    if (status === 'cancelled') { o.payment_status = 'refunded'; stock.releaseByOrder(id); }
    o.timeline = o.timeline || [];
    o.timeline.push({ at: nowIso(), status, note: note || STATUS[status]?.label || status });
    log(`تغيير حالة ${o.no} → ${STATUS[status]?.label || status}`, actor);
    commit();
    return { ok: true };
  },

  confirmPayment(id, actor = 'الأدمن') {
    const o = orders.get(id);
    if (!o) return { ok: false, error: 'الطلب غير موجود' };
    orders.setStatus(id, 'paid', 'تم تأكيد الدفع', actor);
    if (load().settings.auto_deliver) return orders.deliver(id, actor);
    return { ok: true, delivered: false };
  },

  deliver(id, actor = 'الأدمن') {
    const d = load();
    const o = d.orders.find((x) => x.id === id);
    if (!o) return { ok: false, error: 'الطلب غير موجود' };
    const its = d.order_items.filter((i) => i.order_id === id);
    const picks = [];
    for (const it of its) {
      const avail = d.stock.filter((s) => s.product_id === it.product_id && !s.used).slice(0, it.qty);
      if (avail.length < it.qty) {
        o.status = 'awaiting_stock'; o.updated_at = nowIso();
        o.timeline.push({ at: nowIso(), status: 'awaiting_stock', note: 'مخزون غير كافٍ للمنتج: ' + it.name });
        log('نقص مخزون لطلب ' + o.no + ' (' + it.name + ')', actor);
        commit();
        return { ok: false, error: `مخزون غير كافٍ: ${it.name} (المتاح ${avail.length} من ${it.qty})` };
      }
      picks.push({ it, creds: avail });
    }
    picks.forEach(({ it, creds }) => {
      creds.forEach((c) => { c.used = true; c.order_id = id; c.used_at = nowIso(); });
      it.creds = creds.map((c) => ({ email: c.email, password: c.password, note: c.note }));
    });
    o.delivery = picks.map(({ it, creds }) => ({
      name: it.name, plan: it.plan_label, qty: it.qty,
      creds: creds.map((c) => ({ email: c.email, password: c.password, note: c.note || '' })),
    }));
    o.status = 'delivered'; o.payment_status = 'paid'; o.delivered_at = nowIso(); o.updated_at = nowIso();
    o.timeline.push({ at: nowIso(), status: 'delivered', note: 'تم تسليم بيانات الاشتراك تلقائيًا' });
    log('تسليم تلقائي للطلب ' + o.no, actor);
    commit();
    return { ok: true, delivered: true };
  },

  remove(id) {
    const d = load();
    stock.releaseByOrder(id);
    d.orders = d.orders.filter((o) => o.id !== id);
    d.order_items = d.order_items.filter((i) => i.order_id !== id);
    commit(); return true;
  },

  stats() {
    const d = load();
    const ok = d.orders.filter((o) => ['paid', 'delivered'].includes(o.status));
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const t0 = today.getTime();
    const sum = (arr) => arr.reduce((s, o) => s + money0(o.total), 0);
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const s = t0 - i * 86400000, e = s + 86400000;
      const arr = ok.filter((o) => { const t = new Date(o.created_at).getTime(); return t >= s && t < e; });
      days.push({ label: new Date(s).toLocaleDateString('ar-DZ', { weekday: 'short' }), value: sum(arr), count: arr.length });
    }
    const byProduct = {};
    d.order_items.forEach((i) => {
      const o = d.orders.find((x) => x.id === i.order_id);
      if (!o || !['paid', 'delivered'].includes(o.status)) return;
      byProduct[i.product_id] = byProduct[i.product_id] || { name: i.name, qty: 0, revenue: 0 };
      byProduct[i.product_id].qty += i.qty;
      byProduct[i.product_id].revenue += i.price * i.qty;
    });
    return {
      revenue: sum(ok),
      revenueToday: sum(ok.filter((o) => new Date(o.created_at).getTime() >= t0)),
      ordersTotal: d.orders.length,
      ordersToday: d.orders.filter((o) => new Date(o.created_at).getTime() >= t0).length,
      pending: d.orders.filter((o) => o.status === 'pending').length,
      awaiting: d.orders.filter((o) => o.status === 'awaiting_stock').length,
      delivered: d.orders.filter((o) => o.status === 'delivered').length,
      customers: d.customers.length,
      avgOrder: ok.length ? Math.round(sum(ok) / ok.length) : 0,
      days,
      top: Object.values(byProduct).sort((a, b) => b.revenue - a.revenue).slice(0, 5),
      lowStock: products.lowStock(),
    };
  },
};

/* ================================ كوبونات ================================ */
const coupons = {
  list() { return load().coupons.slice().sort((a, b) => (a.active === b.active ? 0 : a.active ? -1 : 1)); },
  get(id) { return load().coupons.find((c) => c.id === id) || null; },
  save(data) {
    const d = load();
    data.code = String(data.code || '').toUpperCase().trim();
    if (data.id) { const i = d.coupons.findIndex((c) => c.id === data.id); if (i > -1) d.coupons[i] = { ...d.coupons[i], ...data }; }
    else d.coupons.push({ id: uid('cp'), uses: 0, max_uses: 100, active: true, type: 'percent', value: 10, min_total: 0, expires_at: '', ...data });
    commit(); return true;
  },
  remove(id) { const d = load(); d.coupons = d.coupons.filter((c) => c.id !== id); commit(); return true; },
  find(code) {
    return load().coupons.find((c) => c.code.toUpperCase() === String(code).trim().toUpperCase() && c.active) || null;
  },
};

/* ================================ المصاريف / المحاسبة ================================ */
const expenses = {
  list() { return load().expenses.slice().sort((a, b) => (a.date < b.date ? 1 : -1)); },
  save(data) {
    const d = load();
    if (data.id) { const i = d.expenses.findIndex((e) => e.id === data.id); if (i > -1) d.expenses[i] = { ...d.expenses[i], ...data }; }
    else d.expenses.push({ id: uid('ex'), title: 'مصروف', amount: 0, category: 'أخرى', date: nowIso().slice(0, 10), ...data });
    commit(); return true;
  },
  remove(id) { const d = load(); d.expenses = d.expenses.filter((e) => e.id !== id); commit(); return true; },
  summary() {
    const d = load();
    const revenue = d.orders.filter((o) => ['paid', 'delivered'].includes(o.status)).reduce((s, o) => s + money0(o.total), 0);
    const spent = d.expenses.reduce((s, e) => s + money0(e.amount), 0);
    const byMonth = {};
    d.orders.filter((o) => ['paid', 'delivered'].includes(o.status)).forEach((o) => {
      const k = o.created_at.slice(0, 7); byMonth[k] = (byMonth[k] || 0) + money0(o.total);
    });
    const expByMonth = {};
    d.expenses.forEach((e) => {
      const k = (e.date || '').slice(0, 7); expByMonth[k] = (expByMonth[k] || 0) + money0(e.amount);
    });
    const months = [...new Set([...Object.keys(byMonth), ...Object.keys(expByMonth)])].sort().slice(-6);
    return {
      revenue, spent, profit: revenue - spent,
      months: months.map((m) => ({ month: m, revenue: byMonth[m] || 0, expenses: expByMonth[m] || 0, profit: (byMonth[m] || 0) - (expByMonth[m] || 0) })),
    };
  },
};

/* ================================ الفريق ================================ */
const team = {
  list() { return load().users.slice(); },
  save(data) {
    const d = load();
    if (data.id) { const i = d.users.findIndex((u) => u.id === data.id); if (i > -1) d.users[i] = { ...d.users[i], ...data, pass: data.pass || d.users[i].pass }; }
    else d.users.push({ id: uid('u'), role: 'support', active: true, ...data });
    commit(); return true;
  },
  remove(id) { const d = load(); d.users = d.users.filter((u) => u.id !== id); commit(); return true; },
};

/* ================================ المحادثات ================================ */
const chat = {
  list() { return load().conversations.slice().sort((a, b) => new Date(b.last_at) - new Date(a.last_at)); },
  get(id) { return load().conversations.find((c) => c.id === id) || null; },
  create({ name, phone }) {
    const d = load();
    let c = d.conversations.find((x) => x.phone === phone);
    if (!c) { c = { id: uid('cv'), name, phone, status: 'open', last_at: nowIso(), messages: [] }; d.conversations.push(c); }
    commit(); return c;
  },
  send(id, text, from = 'agent') {
    const d = load(); const c = d.conversations.find((x) => x.id === id);
    if (!c) return false;
    c.messages.push({ from, text, at: nowIso() }); c.last_at = nowIso(); commit(); return true;
  },
  remove(id) { const d = load(); d.conversations = d.conversations.filter((c) => c.id !== id); commit(); return true; },

  /* استخراج طلب من نص محادثة ملصوق */
  parse(text) {
    const d = load();
    const t = String(text || '');
    const phone = (t.match(/(?:\+?213|0)([5-7]\d{8})/) || [])[0] || '';
    const WILAYAS = ['الجزائر','وهران','قسنطينة','سطيف','عنابة','بجاية','تلمسان','البليدة','باتنة','ورقلة','بسكرة','الشلف','جيجل','مستغانم','المسيلة','تيزي وزو','أدرار','بشار','غرداية','الوادي'];
    const hits = WILAYAS.map((w) => ({ w, i: t.indexOf(w) })).filter((x) => x.i > -1).sort((a, b) => a.i - b.i);
    const wilaya = hits.length ? hits[0].w : '';
    const qty = (t.match(/(\d+)\s*(?:حساب|اشتراك|نسخة|قطعة|وحدة|شهر)/) || [])[1];
    let product = null;
    const aliases = { netflix: ['نتفليكس', 'netflix'], chatgpt: ['chatgpt', 'شات جي بي تي', 'شات'], canva: ['canva', 'كانفا'], spotify: ['spotify', 'سبوتيفاي'], youtube: ['youtube', 'يوتيوب'], adobe: ['adobe', 'أدوبي', 'ادوبي'], capcut: ['capcut', 'كاب كات'], shahid: ['shahid', 'شاهد'] };
    for (const p of d.products) {
      const al = aliases[p.slug] || [];
      if (t.toLowerCase().includes(p.name.toLowerCase()) || al.some((a) => t.toLowerCase().includes(a))) { product = p; break; }
    }
    let name = '';
    const nm = t.match(/(?:اسمي|انا|أنا|الاسم)\s*[:\s]\s*([\u0600-\u06FF\s]{3,30})/);
    if (nm) name = nm[1].trim().split(/\s{2,}|[،,.\n]/)[0].trim();
    if (!name) {
      const lines = t.split('\n').map((l) => l.trim()).filter(Boolean);
      if (lines.length && /^[\u0600-\u06FF\s]{3,25}$/.test(lines[0])) name = lines[0];
    }
    return { name, phone, wilaya, product_id: product ? product.id : '', qty: qty ? Number(qty) : 1, raw: t };
  },
};

/* ================================ سجل النشاط ================================ */
function log(action, actor = 'النظام') {
  const d = load();
  d.activity.unshift({ id: uid('act'), at: nowIso(), actor, action });
  d.activity = d.activity.slice(0, 200);
}
const activity = {
  list: (n = 20) => load().activity.slice(0, n),
  add: (a, who) => { log(a, who); commit(); },
};

/* ================================ السلة ================================ */
const CART_KEY = 'damane_cart_v1';
export const Cart = {
  read() { try { return JSON.parse(localStorage.getItem(CART_KEY) || '[]'); } catch { return []; } },
  write(items) { localStorage.setItem(CART_KEY, JSON.stringify(items)); listeners.forEach((f) => { try { f(); } catch {} }); },
  add(product_id, plan_id, qty = 1) {
    const items = Cart.read();
    const ex = items.find((i) => i.product_id === product_id && i.plan_id === plan_id);
    if (ex) ex.qty += qty; else items.push({ product_id, plan_id, qty });
    Cart.write(items); return items;
  },
  setQty(i, qty) { const items = Cart.read(); if (items[i]) { items[i].qty = Math.max(1, qty); if (items[i].qty === 0) items.splice(i, 1); Cart.write(items); } },
  remove(i) { const items = Cart.read(); items.splice(i, 1); Cart.write(items); },
  clear() { Cart.write([]); },
  count() { return Cart.read().reduce((s, i) => s + i.qty, 0); },
  detailed() {
    return Cart.read().map((i, idx) => {
      const p = products.get(i.product_id);
      const pl = plans.get(i.plan_id);
      return { ...i, idx, product: p, plan: pl, price: pl ? pl.price : p ? p.price : 0, line: (pl ? pl.price : 0) * i.qty };
    }).filter((x) => x.product);
  },
  total() { return Cart.detailed().reduce((s, i) => s + i.line, 0); },
};

/* ================================ التصدير ================================ */
export const Data = {
  get settings() { return load().settings; },
  saveSettings(patch) { Object.assign(load().settings, patch); commit(); return true; },
  products, plans, stock, customers, orders, coupons, expenses, team, chat, activity,
  reset() { try { localStorage.removeItem(KEY); } catch {} db = null; load(); commit(); return true; },
  exportJSON() { return JSON.stringify(load(), null, 2); },
  importJSON(txt) { try { const o = JSON.parse(txt); localStorage.setItem(KEY, JSON.stringify(o)); db = o; commit(); return true; } catch { return false; } },
  subscribe,
  money0,
};

/* تجهيز قاعدة البيانات فور الاستيراد */
load();
