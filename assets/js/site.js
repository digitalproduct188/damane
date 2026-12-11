/* ============================================================
   الهيكل المشترك للمتجر (header / footer)
   ============================================================ */
import { Data, subscribe } from './store.js';
import { $, esc, money, liveVisitors, proofTicker, productTile, param } from './ui.js';

const WA = () => (Data.settings.whatsapp || '').replace(/[^\d]/g, '');

export function mountChrome(active = '') {
  const s = Data.settings;
  const nav = [
    ['index.html', 'الرئيسية', 'home'],
    ['shop.html', 'المتجر', 'shop'],
    ['track.html', 'تتبع طلب', 'track'],
    ['account.html', 'حسابي', 'account'],
    ['admin/index.html', 'لوحة التحكم', 'admin'],
  ];
  const head = document.createElement('div');
  head.innerHTML = `
  <div class="proof">
    <div class="container">
      <span class="live-dot"></span>
      <span>الزوار الآن بالمتجر:</span>
      <span class="proof-count"><span id="liveVisitors">36</span> زائر</span>
      <span class="hide-sm muted tiny">يتصفحون العروض حالياً</span>
      <span class="hide-sm muted tiny">•</span>
      <span class="hide-sm" style="color:#fcd34d;font-size:11px">ضمان كامل طوال المدة — تسليم فوري</span>
    </div>
  </div>
  <div class="ticker-bar"><div class="container"><div class="t" id="ticker"></div></div></div>
  <header class="site-head">
    <div class="container">
      <a href="index.html" class="brand">
        <span class="logo">ض</span>
        <span>${esc(s.store_name || 'ضمانة')}<small>${esc(s.store_lat || 'DAMANE')}</small></span>
      </a>
      <nav class="nav">
        ${nav.map(([href, label, key]) => `<a href="${href}" class="${active === key ? 'active' : ''}">${label}</a>`).join('')}
      </nav>
      <div class="spacer"></div>
      <a class="icon-btn" href="https://wa.me/${WA()}" target="_blank" rel="noopener" title="واتساب">☎</a>
      <a class="icon-btn" href="cart.html" title="السلة">🛍<span class="cart-badge" id="cartBadge">0</span></a>
    </div>
  </header>`;
  document.body.prepend(head);

  const foot = document.createElement('footer');
  foot.className = 'footer';
  foot.innerHTML = `<div class="container">
    <div class="cols">
      <div>
        <div class="brand mb8"><span class="logo">ض</span><span>${esc(s.store_name || 'ضمانة')}<small>${esc(s.store_lat || 'DAMANE')}</small></span></div>
        <p class="muted small" style="max-width:38ch">${esc(s.tagline || '')} — متجر جزائري متخصص في بيع الاشتراكات الرقمية بأسعار مناسبة، تسليم فوري عبر البريد، ودعم على مدار الساعة.</p>
        <div class="row mt16">
          <span class="badge badge-green">✓ ضمان</span>
          <span class="badge badge-blue">⚡ تسليم فوري</span>
          <span class="badge badge-gold">💳 CCP / Baridimob</span>
        </div>
      </div>
      <div>
        <h4>روابط</h4>
        <a href="shop.html">كل المنتجات</a>
        <a href="track.html">تتبع طلب</a>
        <a href="account.html">حسابي</a>
        <a href="admin/index.html">لوحة التحكم</a>
      </div>
      <div>
        <h4>الدعم</h4>
        <a href="https://wa.me/${WA()}" target="_blank" rel="noopener">واتساب</a>
        <a href="tel:${esc(s.phone || '')}">${esc(s.phone || '')}</a>
        <a href="index.html#faq">الأسئلة الشائعة</a>
        <a href="terms.html">الشروط والضمان</a>
      </div>
    </div>
    <div class="divider"></div>
    <div class="row-between wrap small">
      <span class="muted">© ${new Date().getFullYear()} ${esc(s.store_name || 'ضمانة')} — جميع الحقوق محفوظة.</span>
      <span class="muted">صُنع في الجزائر 🇩🇿</span>
    </div>
  </div>`;
  document.body.appendChild(foot);

  liveVisitors($('#liveVisitors'));
  proofTicker($('#ticker'), Data.products.list({ activeOnly: true }));
  bindCart();
  injectPixels();
}

/* حقن بيكسل Meta / TikTok إن وُجد معرّف في الإعدادات */
function injectPixels() {
  const s = Data.settings || {};
  if (s.pixel_meta && !window.fbq) {
    const t = document.createElement('script');
    t.textContent = `!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?
      n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;
      n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;
      s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script',
      'https://connect.facebook.net/en_US/fbevents.js');fbq('init','${String(s.pixel_meta).replace(/'/g, '')}');fbq('track','PageView');`;
    document.head.appendChild(t);
  }
  if (s.pixel_tiktok && !window.ttq) {
    const t = document.createElement('script');
    t.async = true;
    t.src = 'https://analytics.tiktok.com/i18n/pixel/events.js?sdkid=' + encodeURIComponent(s.pixel_tiktok) + '&lib=ttq';
    document.head.appendChild(t);
  }
}

export function bindCart() {
  const upd = () => { const b = $('#cartBadge'); if (b) b.textContent = String(cartCount()); };
  upd();
  subscribe(upd);
  window.addEventListener('storage', upd);
}

/* عدد عناصر السلة — يُستورد بشكل كسول لتجنّب الدورات */
function cartCount() {
  try { return JSON.parse(localStorage.getItem('damane_cart_v1') || '[]').reduce((s, i) => s + (i.qty || 0), 0); }
  catch { return 0; }
}

/* بطاقة منتج جاهزة */
export function productCard(p) {
  const off = p.compare_price > p.price ? Math.round((1 - p.price / p.compare_price) * 100) : 0;
  return `<a class="prod" href="product.html?id=${encodeURIComponent(p.slug)}">
    <div class="prod-img" style="background:linear-gradient(150deg,${esc(p.color)}22,#0a1626)">
      ${p.badge ? `<span class="prod-tag badge badge-gold">${esc(p.badge)}</span>` : ''}
      ${productTile(p)}
    </div>
    <div class="prod-body">
      <div class="row-between">
        <span class="badge badge-gray tiny">${esc(p.category)}</span>
        <span class="rating">★ ${esc(p.rating || 5)} <span class="muted tiny">(${esc(p.sold || 0)})</span></span>
      </div>
      <div class="prod-name">${esc(p.name)}</div>
      <div class="prod-desc">${esc(p.desc || '')}</div>
      <div class="price-row">
        <span class="price">${money(p.price)}</span>
        ${p.compare_price > p.price ? `<span class="price-old">${money(p.compare_price)}</span><span class="badge badge-red tiny">-${off}%</span>` : ''}
      </div>
      <div class="prod-foot">
        <span class="btn btn-primary btn-sm">اشترِ الآن</span>
      </div>
    </div>
  </a>`;
}

export function requireProduct() {
  const slug = param('id');
  return Data.products.bySlug(slug) || Data.products.get(slug);
}
