/* ============================================================
   مصادقة لوحة التحكم
   ============================================================ */
import { Data } from './store.js';

const SKEY = 'damane_session';

export const ROLES = {
  owner: 'المدير العام',
  admin: 'مدير',
  support: 'دعم العملاء',
  accountant: 'محاسب',
};

/* الصفحات المسموحة لكل دور */
export const PERMS = {
  owner: ['*'],
  admin: ['dashboard', 'orders', 'cloud', 'chat', 'products', 'inventory', 'crm', 'marketing', 'accounting', 'settings'],
  support: ['dashboard', 'orders', 'cloud', 'chat', 'crm', 'products'],
  accountant: ['dashboard', 'accounting', 'orders', 'cloud'],
};

export function can(role, page) {
  const p = PERMS[role] || [];
  return p.includes('*') || p.includes(page);
}

export function current() {
  try {
    const s = JSON.parse(localStorage.getItem(SKEY) || 'null');
    if (!s || !s.id) return null;
    const u = Data.team.list().find(x => x.id === s.id);
    if (!u || !u.active) return null;
    return u;
  } catch { return null; }
}

export function login(email, pass) {
  const u = Data.team.list().find(x =>
    x.email.toLowerCase() === String(email).trim().toLowerCase() && x.pass === pass);
  if (!u) return { ok: false, error: 'البريد أو كلمة السر غير صحيحة' };
  if (!u.active) return { ok: false, error: 'هذا الحساب موقوف' };
  localStorage.setItem(SKEY, JSON.stringify({ id: u.id, at: Date.now() }));
  Data.activity.add('دخول إلى لوحة التحكم', u.name);
  return { ok: true, user: u };
}

export function logout() {
  localStorage.removeItem(SKEY);
  location.replace('login.html');
}

export function requireAuth(page) {
  const u = current();
  if (!u) { location.replace('login.html'); return null; }
  if (page && !can(u.role, page)) return { denied: true, user: u };
  return u;
}
