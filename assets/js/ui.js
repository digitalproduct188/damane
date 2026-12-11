/* ============================================================
   أدوات الواجهة المشتركة
   ============================================================ */
import { Data } from './store.js';

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
export const esc = (s) => String(s === null || s === undefined ? '' : s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

export const cur = () => (Data.settings && Data.settings.currency) || 'دج';

export function num(n) {
  const v = Math.round(Number(n) || 0);
  return String(Math.abs(v)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}
export const money = (n) => num(n) + ' ' + cur();

export function dateAr(iso, withTime = true) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d)) return '—';
  const p = (x) => String(x).padStart(2, '0');
  const base = `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}`;
  return withTime ? base + ' · ' + p(d.getHours()) + ':' + p(d.getMinutes()) : base;
}

export function timeAgo(iso) {
  if (!iso) return '—';
  const s = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return 'الآن';
  const m = Math.floor(s / 60);
  if (m < 60) return `منذ ${m} دقيقة`;
  const h = Math.floor(m / 60);
  if (h < 24) return `منذ ${h} ساعة`;
  const d = Math.floor(h / 24);
  if (d < 30) return `منذ ${d} يوم`;
  return dateAr(iso, false);
}

export function initials(name) {
  const parts = String(name || '?').trim().split(/\s+/);
  return (parts[0] || '?').slice(0, 1) + (parts[1] ? parts[1].slice(0, 1) : '');
}

export function stars(rating) {
  const r = Math.round(Number(rating) || 0);
  return '★★★★★'.slice(0, r) + '☆☆☆☆☆'.slice(0, 5 - r);
}

export function param(k, def = '') {
  return new URLSearchParams(location.search).get(k) || def;
}

/* ---------------- toast ---------------- */
export function toast(msg, type = 'ok', ms = 3200) {
  let wrap = $('#toasts');
  if (!wrap) { wrap = document.createElement('div'); wrap.id = 'toasts'; wrap.className = 'toast-wrap'; document.body.appendChild(wrap); }
  const t = document.createElement('div');
  t.className = 'toast' + (type === 'err' ? ' err' : type === 'warn' ? ' warn' : '');
  t.textContent = msg;
  wrap.appendChild(t);
  setTimeout(() => { t.style.opacity = '0'; t.style.transform = 'translateY(8px)'; t.style.transition = '.25s'; setTimeout(() => t.remove(), 260); }, ms);
}

/* ---------------- modal ---------------- */
export function modal({ title = '', body = '', footer = '', wide = false, onMount } = {}) {
  const back = document.createElement('div');
  back.className = 'backdrop';
  back.innerHTML = `<div class="modal ${wide ? 'wide' : ''}">
    <div class="modal-h"><h3>${title}</h3><button class="x" aria-label="إغلاق">&times;</button></div>
    <div class="modal-body">${body}</div>
    ${footer ? `<div class="modal-foot mt16 row">${footer}</div>` : ''}
  </div>`;
  const close = () => { back.remove(); document.removeEventListener('keydown', onKey); };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  back.addEventListener('click', (e) => { if (e.target === back) close(); });
  back.querySelector('.x').onclick = close;
  document.addEventListener('keydown', onKey);
  document.body.appendChild(back);
  if (onMount) onMount(back, close);
  return { el: back, close };
}

export function confirmDlg(message, { danger = true, okText = 'تأكيد', cancelText = 'إلغاء' } = {}) {
  return new Promise((resolve) => {
    const { el, close } = modal({
      title: 'تأكيد العملية',
      body: `<p class="muted" style="font-size:13.5px">${esc(message)}</p>`,
      footer: `<button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-ok>${esc(okText)}</button>
               <button class="btn btn-ghost" data-no>${esc(cancelText)}</button>`,
      onMount(root) {
        root.querySelector('[data-ok]').onclick = () => { close(); resolve(true); };
        root.querySelector('[data-no]').onclick = () => { close(); resolve(false); };
      },
    });
    el.addEventListener('click', (e) => { if (e.target === el) resolve(false); });
  });
}

export function statusBadge(status) {
  const map = {
    pending: ['amber', 'بانتظار الدفع'],
    paid: ['blue', 'مدفوع'],
    delivered: ['green', 'تم التسليم'],
    awaiting_stock: ['gray', 'بانتظار التزويد'],
    cancelled: ['red', 'ملغي'],
  };
  const [cls, label] = map[status] || ['gray', status || '—'];
  return `<span class="badge badge-${cls}">${label}</span>`;
}

export const payLabel = (m) => ({ ccp: 'CCP / بريد الجزائر', baridimob: 'Baridimob', card: 'بطاقة CIB / الذهبية', usdt: 'USDT', cod: 'دفع عند الاستلام' }[m] || m || '—');

export function copy(text, msg = 'تم النسخ') {
  const done = () => toast(msg);
  if (navigator.clipboard) navigator.clipboard.writeText(text).then(done).catch(() => fallback());
  else fallback();
  function fallback() {
    const ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); done(); } catch { toast('تعذّر النسخ', 'err'); }
    ta.remove();
  }
}

export function productTile(p, size = 38) {
  if (p.image) return `<img src="${esc(p.image)}" alt="${esc(p.name)}" loading="lazy">`;
  return `<div class="ph" style="font-size:${size}px;color:${esc(p.color || '#0e9f6e')};text-shadow:0 0 30px ${esc(p.color || '#0e9f6e')}66">${esc(p.letter || p.name.slice(0, 2))}</div><div class="glow"></div>`;
}

export function emptyState(icon, title, sub = '') {
  return `<div class="empty"><div class="big">${icon}</div><b>${esc(title)}</b>${sub ? `<p class="small">${esc(sub)}</p>` : ''}</div>`;
}

/* ---- أشرطة إثبات اجتماعي ---- */
const NAMES = ['أمين ب.', 'سارة م.', 'ياسين ح.', 'نور الهدى', 'إلياس ب.', 'مروة ع.', 'عبد الرحمان', 'ليلى ز.', 'رياض ك.', 'هاجر س.'];
const WIL = ['الجزائر', 'وهران', 'قسنطينة', 'سطيف', 'عنابة', 'بجاية', 'تلمسان', 'البليدة', 'باتنة', 'ورقلة'];
export function proofTicker(el, products) {
  if (!el) return;
  const pick = () => {
    const p = products[Math.floor(Math.random() * products.length)];
    if (!p) return '';
    const qty = 1 + Math.floor(Math.random() * 3);
    return `<span class="font-black" style="color:#f5b841">طلب جديد الآن:</span>
      <b>${NAMES[Math.floor(Math.random() * NAMES.length)]}</b>
      <span class="muted">من ${WIL[Math.floor(Math.random() * WIL.length)]}</span>
      طلب <b style="color:#34d399">${qty} × ${esc(p.name)} (${money(p.price * qty)})</b>
      <span class="muted tiny">— منذ لحظات</span>`;
  };
  el.innerHTML = pick();
  setInterval(() => { el.innerHTML = pick(); }, 9000);
}

export function liveVisitors(el, base = 34) {
  if (!el) return;
  const set = () => { el.textContent = base + Math.floor(Math.random() * 40); };
  set(); setInterval(set, 7000);
}
