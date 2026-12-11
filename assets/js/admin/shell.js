/* ============================================================
   هيكل لوحة التحكم (قائمة جانبية + شريط علوي)
   ============================================================ */
import { Data } from '../store.js';
import { esc, initials } from '../ui.js';
import { requireAuth, can, logout, ROLES } from './auth.js';
import { isCloud } from '../config.js';

const NAV = [
  { sec: 'الرئيسية' },
  { k: 'dashboard', href: 'index.html', label: 'لوحة المعلومات', ico: '📊' },
  { k: 'orders', href: 'orders.html', label: 'الطلبات', ico: '🧾' },
  { k: 'cloud', href: 'cloud.html', label: 'الطلبات السحابية', ico: '☁️', cloud: true },
  { k: 'chat', href: 'chat.html', label: 'المحادثات', ico: '💬' },
  { sec: 'المتجر' },
  { k: 'products', href: 'products.html', label: 'المنتجات', ico: '📦' },
  { k: 'inventory', href: 'inventory.html', label: 'المخزون الرقمي', ico: '🔑' },
  { sec: 'النمو' },
  { k: 'crm', href: 'crm.html', label: 'العملاء CRM', ico: '👥' },
  { k: 'marketing', href: 'marketing.html', label: 'التسويق', ico: '📣' },
  { k: 'accounting', href: 'accounting.html', label: 'المحاسبة', ico: '💰' },
  { sec: 'النظام' },
  { k: 'team', href: 'team.html', label: 'الفريق والصلاحيات', ico: '🛡' },
  { k: 'settings', href: 'settings.html', label: 'الإعدادات', ico: '⚙' },
];

export function mountAdmin({ active = 'dashboard', title = '', page = '' } = {}) {
  const user = requireAuth(page || active);
  if (!user) return null;

  if (user.denied) {
    document.body.innerHTML = `<div style="min-height:100vh;display:grid;place-items:center;padding:24px">
      <div class="card center" style="max-width:420px">
        <div style="font-size:34px">🔒</div>
        <h2 style="font-size:18px">لا تملك صلاحية الوصول</h2>
        <p class="muted small mt8">دورك (${esc(ROLES[user.user.role] || user.user.role)}) لا يسمح بفتح هذه الصفحة.</p>
        <div class="mt16 row" style="justify-content:center">
          <a href="index.html" class="btn btn-primary">لوحة المعلومات</a>
          <button class="btn" id="lo">خروج</button>
        </div>
      </div></div>`;
    document.getElementById('lo').onclick = logout;
    return null;
  }

  const s = Data.settings;
  document.body.innerHTML = `
  <div class="adm">
    <aside class="side" id="side">
      <a href="index.html" class="brand"><span class="logo">ض</span>
        <span>${esc(s.store_name)}<small>${esc(s.store_lat)} HUB</small></span></a>
      <div class="side-nav">
        ${NAV.map(n => n.sec
          ? `<div class="sec">${n.sec}</div>`
          : (n.cloud && !isCloud() ? ''
            : (can(user.role, n.k)
              ? `<a href="${n.href}" class="${active === n.k ? 'active' : ''}"><span class="ico">${n.ico}</span>${n.label}</a>`
              : ''))).join('')}
      </div>
      <div class="side-foot">
        <div class="row-between"><span>الإصدار</span><b>1.0.0</b></div>
        <a href="../index.html" target="_blank" style="color:var(--brand2);font-size:11.5px">فتح المتجر ↗</a>
      </div>
    </aside>

    <div class="main">
      <div class="topbar">
        <button class="icon-btn" id="burger" style="display:none">☰</button>
        <h1>${esc(title)}</h1>
        <div class="spacer"></div>
        <a class="icon-btn" href="../index.html" target="_blank" title="المتجر">🛍</a>
        <div class="user-chip">
          <span class="avatar">${esc(initials(user.name))}</span>
          <div style="line-height:1.2">
            <div style="font-size:12px;font-weight:800">${esc(user.name)}</div>
            <div class="tiny muted">${esc(ROLES[user.role] || user.role)}</div>
          </div>
        </div>
        <button class="icon-btn" id="logout" title="خروج">⏻</button>
      </div>
      <div class="content" id="view"></div>
    </div>
  </div>`;

  document.getElementById('logout').onclick = logout;
  const side = document.getElementById('side');
  const burger = document.getElementById('burger');
  if (window.innerWidth <= 980) burger.style.display = 'grid';
  burger.onclick = () => side.classList.toggle('open');
  document.addEventListener('click', e => {
    if (window.innerWidth <= 980 && side.classList.contains('open') && !side.contains(e.target) && e.target !== burger) side.classList.remove('open');
  });

  return { user, view: document.getElementById('view') };
}
