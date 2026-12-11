/* ============================================================
   طبقة Supabase — الإدارة (تحتاج JWT أدمن)
   ============================================================ */
import { CONFIG, isCloud } from './config.js';
import { req, mapProduct, mapOrder, uploadProof } from './cloud.js';

const SKEY = 'damane_admin_jwt';
const SUSER = 'damane_admin_user';

export const AdminAPI = {
  /* ============== مصادقة ============== */
  async login(email, password) {
    const data = await fetch(CONFIG.supabase.url.replace(/\/$/, '') + '/auth/v1/token?grant_type=password', {
      method: 'POST',
      headers: { apikey: CONFIG.supabase.anonKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    }).then(async (r) => {
      const j = await r.json();
      if (!r.ok) throw new Error(j.error_description || j.msg || j.error || 'فشل الدخول');
      return j;
    });

    sessionStorage.setItem(SKEY, data.access_token);

    // جلب الملف الشخصي والدور
    const prof = await req('/rest/v1/profiles?id=eq.' + encodeURIComponent(data.user.id) + '&select=*', { admin: true });
    const p = (prof && prof[0]) || { id: data.user.id, full_name: data.user.email, role: 'support', active: true };
    if (!p.active) { this.logout(); throw new Error('هذا الحساب موقوف'); }
    sessionStorage.setItem(SUSER, JSON.stringify(p));
    return p;
  },

  logout(redirect = 'login.html') {
    sessionStorage.removeItem(SKEY);
    sessionStorage.removeItem(SUSER);
    if (redirect) location.replace(redirect);
  },

  current() {
    try { return JSON.parse(sessionStorage.getItem(SUSER) || 'null'); } catch { return null; }
  },

  token() { return sessionStorage.getItem(SKEY) || ''; },

  /* ============== منتجات ============== */
  async listProducts() {
    const rows = await req('/rest/v1/products?select=*,product_plans(*)&order=created_at.desc', { admin: true });
    return (rows || []).map(mapProduct);
  },
  async saveProduct(p) {
    const body = { slug: p.slug, name: p.name, letter: p.letter, color: p.color, category: p.category, description: p.desc, price: p.price, compare_price: p.compare_price || 0, image_url: p.image || '', badge: p.badge || '', active: !!p.active };
    if (p.id && !String(p.id).startsWith('p_')) {
      await req('/rest/v1/products?id=eq.' + p.id, { method: 'PATCH', admin: true, body });
      return p.id;
    } else {
      const r = await req('/rest/v1/products', { method: 'POST', admin: true, prefer: 'return=representation', body });
      return r && r[0] ? r[0].id : null;
    }
  },
  async removeProduct(id) {
    await req('/rest/v1/products?id=eq.' + id, { method: 'DELETE', admin: true });
  },

  /* ============== باقات ============== */
  async savePlan(p) {
    const body = { product_id: p.product_id, label: p.label, months: p.months, price: p.price, tag: p.tag || '', active: true };
    if (p.id && !String(p.id).startsWith('pl_')) {
      await req('/rest/v1/product_plans?id=eq.' + p.id, { method: 'PATCH', admin: true, body });
    } else {
      await req('/rest/v1/product_plans', { method: 'POST', admin: true, body });
    }
  },
  async removePlan(id) {
    await req('/rest/v1/product_plans?id=eq.' + id, { method: 'DELETE', admin: true });
  },

  /* ============== مخزون ============== */
  async stock(sku) {
    const q = sku ? '&sku=eq.' + encodeURIComponent(sku) : '';
    return await req('/rest/v1/digital_stock?select=*&order=used.asc,created_at.desc' + q, { admin: true }) || [];
  },
  async addStock(sku, lines) {
    const rows = String(lines).split('\n').map((l) => l.trim()).filter(Boolean).map((line) => {
      const parts = line.split(/[|,;\t]/).map((x) => x.trim());
      return { sku, product_id: null, email: parts[0] || '', password: parts[1] || '', note: parts[2] || '' };
    });
    if (!rows.length) return 0;
    await req('/rest/v1/digital_stock', { method: 'POST', admin: true, body: rows });
    return rows.length;
  },
  async removeStock(id) {
    await req('/rest/v1/digital_stock?id=eq.' + id, { method: 'DELETE', admin: true });
  },
  async stockSummary() {
    try { return await req('/rest/v1/rpc/cloud_stock_summary', { method: 'POST', admin: true, body: {} }) || []; }
    catch { return []; }
  },

  /* ============== طلبات ============== */
  async orders({ status = '', q = '' } = {}) {
    let path = '/rest/v1/orders?select=*,order_items(*)&order=created_at.desc';
    if (status) path += '&status=eq.' + encodeURIComponent(status);
    const rows = await req(path, { admin: true }) || [];
    let list = rows.map(mapOrder);
    if (q) {
      const s = q.toLowerCase();
      list = list.filter((o) => (o.no + ' ' + o.name + ' ' + o.phone).toLowerCase().includes(s));
    }
    return list;
  },
  async order(id) {
    const rows = await req('/rest/v1/orders?select=*,order_items(*)&id=eq.' + encodeURIComponent(id), { admin: true });
    return rows && rows[0] ? mapOrder(rows[0]) : null;
  },
  async setOrderStatus(id, status, note) {
    // ملاحظة الحالة
    const o = await this.order(id);
    const timeline = (o?.timeline || []).concat([{ at: new Date().toISOString(), status, note: note || status }]);
    const patch = { status, updated_at: new Date().toISOString(), timeline };
    if (status === 'paid') patch.payment_status = 'paid';
    if (status === 'delivered') { patch.payment_status = 'paid'; patch.delivered_at = new Date().toISOString(); }
    if (status === 'cancelled') patch.payment_status = 'refunded';
    await req('/rest/v1/orders?id=eq.' + id, { method: 'PATCH', admin: true, body: patch });
  },
  async deliverOrder(id) {
    return await req('/rest/v1/rpc/deliver_order', { method: 'POST', admin: true, body: { p_order: id } });
  },
  async confirmAndDeliver(id) {
    return await req('/rest/v1/rpc/confirm_and_deliver', { method: 'POST', admin: true, body: { p_order: id } });
  },

  /* ============== العملاء ============== */
  async customers(q = '') {
    let path = '/rest/v1/customers?select=*&order=created_at.desc';
    const rows = await req(path, { admin: true }) || [];
    let list = rows;
    if (q) { const s = q.toLowerCase(); list = list.filter((c) => (c.name + ' ' + c.phone + ' ' + c.wilaya).toLowerCase().includes(s)); }
    // LTV
    const orders = await req('/rest/v1/orders?select=customer_id,total,status', { admin: true }) || [];
    return list.map((c) => {
      const os = orders.filter((o) => o.customer_id === c.id && o.status !== 'cancelled');
      const total = os.reduce((s, o) => s + Number(o.total || 0), 0);
      return { ...c, count: os.length, total, avg: os.length ? Math.round(total / os.length) : 0, last: null };
    });
  },
  async updateCustomer(id, patch) {
    await req('/rest/v1/customers?id=eq.' + id, { method: 'PATCH', admin: true, body: patch });
  },

  /* ============== كوبونات ============== */
  async coupons() { return await req('/rest/v1/coupons?select=*&order=created_at.desc', { admin: true }) || []; },
  async saveCoupon(c) {
    const body = { code: String(c.code || '').toUpperCase().trim(), type: c.type, value: c.value, min_total: c.min_total || 0, max_uses: c.max_uses || 100, active: !!c.active };
    if (c.id) await req('/rest/v1/coupons?id=eq.' + c.id, { method: 'PATCH', admin: true, body });
    else await req('/rest/v1/coupons', { method: 'POST', admin: true, body });
  },
  async removeCoupon(id) { await req('/rest/v1/coupons?id=eq.' + id, { method: 'DELETE', admin: true }); },

  /* ============== مصاريف ============== */
  async expenses() { return await req('/rest/v1/expenses?select=*&order=date.desc', { admin: true }) || []; },
  async saveExpense(e) {
    const body = { title: e.title, amount: e.amount, category: e.category || 'أخرى', date: e.date };
    if (e.id) await req('/rest/v1/expenses?id=eq.' + e.id, { method: 'PATCH', admin: true, body });
    else await req('/rest/v1/expenses', { method: 'POST', admin: true, body });
  },
  async removeExpense(id) { await req('/rest/v1/expenses?id=eq.' + id, { method: 'DELETE', admin: true }); },

  /* ============== إعدادات ============== */
  async getSettings() {
    const rows = await req('/rest/v1/settings?id=eq.1&select=data', { admin: true });
    return (rows && rows[0] && rows[0].data) || {};
  },
  async saveSettings(data) {
    await req('/rest/v1/settings', {
      method: 'POST', admin: true, prefer: 'resolution=merge-duplicates',
      body: { id: 1, data, updated_at: new Date().toISOString() },
    });
  },

  /* ============== إحصاءات ============== */
  async stats() {
    try { return await req('/rest/v1/rpc/dashboard_stats', { method: 'POST', admin: true, body: {} }); }
    catch {
      const orders = await this.orders({});
      const ok = orders.filter((o) => ['paid', 'delivered'].includes(o.status));
      const sum = (a) => a.reduce((s, o) => s + Number(o.total || 0), 0);
      return { revenue: sum(ok), orders: orders.length, pending: orders.filter(o => o.status === 'pending').length, delivered: orders.filter(o => o.status === 'delivered').length, customers: (await this.customers()).length };
    }
  },
};
