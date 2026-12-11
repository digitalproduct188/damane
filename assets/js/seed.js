/* ============================================================
   البيانات التجريبية — تُحمَّل مرة واحدة عند أول تشغيل
   قيم الدعم والدفع تأتي من config.js (مصدر واحد).
   ============================================================ */
import { CONFIG } from './config.js';

const now = Date.now();
const day = 86400000;
const iso = (ms) => new Date(ms).toISOString();
const id = (p) => p + '_' + Math.random().toString(36).slice(2, 9);
const ago = (d, h = 0) => iso(now - d * day - h * 3600000);

/* ---------- المنتجات ---------- */
const P = [
  { pid: 'netflix', name: 'نتفليكس بريميوم', letter: 'N', cat: 'ترفيه', price: 1200, old: 1900, badge: 'الأكثر مبيعًا', color: '#e50914', rating: 4.9, sold: 1842,
    desc: 'حساب نتفليكس 4K بروفايل خاص، ضمان كامل طوال المدة.' },
  { pid: 'chatgpt', name: 'ChatGPT Plus', letter: 'GPT', cat: 'ذكاء اصطناعي', price: 2500, old: 3400, badge: 'مميز', color: '#10a37f', rating: 4.8, sold: 963,
    desc: 'وصول كامل إلى GPT-5 و DALL·E والبحث المتقدم، مع ضمان.' },
  { pid: 'canva', name: 'Canva Pro', letter: 'C', cat: 'أدوات', price: 900, old: 1500, badge: '', color: '#00c4cc', rating: 4.7, sold: 1205,
    desc: 'كل الميزات المدفوعة، قوالب لا نهائية، وإزالة الخلفية.' },
  { pid: 'spotify', name: 'Spotify Premium', letter: 'S', cat: 'ترفيه', price: 800, old: 1200, badge: '', color: '#1db954', rating: 4.8, sold: 1470,
    desc: 'موسيقى بدون إعلانات، تحميل غير محدود، جودة عالية.' },
  { pid: 'youtube', name: 'YouTube Premium', letter: 'YT', cat: 'ترفيه', price: 750, old: 1100, badge: '', color: '#ff0000', rating: 4.7, sold: 1688,
    desc: 'بدون إعلانات + YouTube Music + تشغيل في الخلفية.' },
  { pid: 'adobe', name: 'Adobe Creative Cloud', letter: 'Ai', cat: 'أدوات', price: 2200, old: 3100, badge: 'احترافي', color: '#ff0000', rating: 4.6, sold: 412,
    desc: 'فوتوشوب، إليستريتور، بريمير و20+ تطبيقًا، تفعيل كامل.' },
  { pid: 'capcut', name: 'CapCut Pro', letter: 'CC', cat: 'أدوات', price: 600, old: 950, badge: '', color: '#00e0d5', rating: 4.6, sold: 734,
    desc: 'تصدير 4K بدون علامة مائية، قوالب ومؤثرات برو.' },
  { pid: 'shahid', name: 'Shahid VIP', letter: 'ش', cat: 'ترفيه', price: 1000, old: 1600, badge: '', color: '#00b3e3', rating: 4.7, sold: 958,
    desc: 'مسلسلات وأفلام عربية حصرية بدون إعلانات بجودة FHD.' },
];

const productRows = [];
const planRows = [];
const stockRows = [];
const creds = [
  ['ahmed.belkacem', 'Dz@2026x'], ['sara.meriem', 'Prem!um90'], ['yacine.dz', 'Netflix@dz1'],
  ['nour.haddad', 'Pro#2026dz'], ['amine.k', 'Amine@7733'], ['lina.b', 'Lina#2026'],
];

P.forEach((p, i) => {
  const pid = 'p_' + p.pid;
  productRows.push({
    id: pid, slug: p.pid, name: p.name, letter: p.letter, color: p.color,
    category: p.cat, desc: p.desc, price: p.price, compare_price: p.old,
    image: '', badge: p.badge, rating: p.rating, sold: p.sold,
    active: true, created_at: ago(40 - i),
  });
  [
    { label: 'شهر واحد', months: 1, factor: 1, tag: '' },
    { label: '3 أشهر', months: 3, factor: 2.7, tag: 'وفّر 10%' },
    { label: '6 أشهر', months: 6, factor: 5, tag: 'وفّر 17%' },
    { label: 'سنة كاملة', months: 12, factor: 9, tag: 'الأفضل' },
  ].forEach((pl, j) => {
    planRows.push({
      id: `${pid}_p${j + 1}`, product_id: pid, label: pl.label, months: pl.months,
      price: Math.round(p.price * pl.factor), tag: pl.tag, active: true,
    });
  });
  for (let k = 0; k < 4; k++) {
    const c = creds[(i + k) % creds.length];
    stockRows.push({
      id: id('st'), product_id: pid, email: `${c[0]}${k}@mail.com`, password: c[1],
      note: '', used: false, order_id: '', used_at: '', created_at: ago(10 - k),
    });
  }
});

/* ---------- العملاء ---------- */
const C = [
  ['أمين بلقاسم', '0550112233', 'الجزائر', 'باب الوادي'],
  ['سارة مريم', '0661223344', 'وهران', 'بئر الجير'],
  ['ياسين حداد', '0770334455', 'قسنطينة', 'الخروب'],
  ['نور الهدى', '0555445566', 'سطيف', 'العلمة'],
  ['إلياس بومدين', '0663556677', 'عنابة', 'الحجار'],
];
const customerRows = C.map((c, i) => ({
  id: 'c_' + (i + 1), name: c[0], phone: c[1], wilaya: c[2], commune: c[3], address: 'حي 200 مسكن',
  tags: i === 0 ? ['VIP'] : [], notes: [], created_at: ago(30 - i * 4),
}));

/* ---------- الطلبات ---------- */
const orders = [];
const items = [];
const mk = (n, cIdx, pIdx, planIdx, qty, status, pay, dAgo, discount = 0) => {
  const product = productRows[pIdx];
  const plan = planRows.find((x) => x.product_id === product.id && x.id.endsWith('p' + planIdx));
  const cust = customerRows[cIdx];
  const sub = plan.price * qty;
  const ship = 0;
  const total = sub - discount + ship;
  const orderId = 'o_' + n;
  orders.push({
    id: orderId, no: 'DMN-' + (1040 + n), customer_id: cust.id,
    name: cust.name, phone: cust.phone, wilaya: cust.wilaya, commune: cust.commune, address: cust.address,
    note: '', payment_method: pay, proof: pay === 'cod' ? '' : 'proof_demo.jpg',
    subtotal: sub, discount, shipping: ship, total,
    status, payment_status: ['paid', 'delivered'].includes(status) ? 'paid' : status === 'cancelled' ? 'refunded' : 'unpaid',
    created_at: ago(dAgo), updated_at: ago(dAgo),
    delivered_at: status === 'delivered' ? ago(dAgo - 0.2) : '',
    delivery: [], timeline: [{ at: ago(dAgo), status: 'pending', note: 'تم إنشاء الطلب' }],
  });
  items.push({
    id: id('it'), order_id: orderId, product_id: product.id, plan_id: plan.id,
    name: product.name, plan_label: plan.label, qty, price: plan.price,
  });
};
mk(1, 0, 0, 1, 1, 'delivered', 'ccp', 9);
mk(2, 1, 1, 1, 1, 'delivered', 'baridimob', 7);
mk(3, 2, 2, 2, 2, 'paid', 'ccp', 3, 200);
mk(4, 3, 3, 1, 1, 'pending', 'ccp', 1);
mk(5, 4, 5, 1, 1, 'pending', 'ccp', 0.3);
mk(6, 0, 6, 1, 3, 'cancelled', 'cod', 12);

/* ---------- الكوبونات / المصاريف / الفريق ---------- */
const couponRows = [
  { id: 'cp_1', code: 'DAMANE10', type: 'percent', value: 10, min_total: 1500, uses: 34, max_uses: 200, active: true, expires_at: iso(now + 30 * day) },
  { id: 'cp_2', code: 'WELCOME500', type: 'fixed', value: 500, min_total: 2500, uses: 12, max_uses: 100, active: true, expires_at: iso(now + 15 * day) },
];
const expenseRows = [
  { id: 'ex_1', title: 'شراء حسابات نتفليكس (10)', amount: 42000, category: 'مخزون', date: ago(12).slice(0, 10) },
  { id: 'ex_2', title: 'إعلانات فيسبوك', amount: 15000, category: 'تسويق', date: ago(8).slice(0, 10) },
  { id: 'ex_3', title: 'اشتراك ChatGPT Plus للتزويد', amount: 58000, category: 'مخزون', date: ago(4).slice(0, 10) },
];
const userRows = [
  { id: 'u_1', name: 'المدير العام', email: 'admin@damane.dz', pass: 'damane123', role: 'owner', active: true },
  { id: 'u_2', name: 'دعم العملاء', email: 'support@damane.dz', pass: 'support123', role: 'support', active: true },
];

const convRows = [
  {
    id: 'cv_1', name: 'أمين بلقاسم', phone: '0550112233', status: 'open', last_at: ago(0.2),
    messages: [
      { from: 'customer', text: 'سلام، بغيت نتفليكس بريميوم 3 أشهر', at: ago(0.3) },
      { from: 'agent', text: 'وعليكم السلام، متوفر بـ 3.240 دج. نبعثلك رقم CCP؟', at: ago(0.25) },
      { from: 'customer', text: 'نعم ابعث. اسمي أمين بلقاسم من باب الوادي 0550112233', at: ago(0.2) },
    ],
  },
  {
    id: 'cv_2', name: 'نور الهدى', phone: '0555445566', status: 'open', last_at: ago(1.2),
    messages: [
      { from: 'customer', text: 'شحال سعر Canva Pro سنة؟', at: ago(1.3) },
      { from: 'agent', text: '8.100 دج لسنة كاملة مع الضمان.', at: ago(1.2) },
    ],
  },
];

export function seedData() {
  return {
    v: 1,
    products: productRows,
    plans: planRows,
    stock: stockRows,
    customers: customerRows,
    orders,
    order_items: items,
    coupons: couponRows,
    expenses: expenseRows,
    users: userRows,
    conversations: convRows,
    activity: [{ id: id('act'), at: ago(0.1), actor: 'النظام', action: 'تهيئة المتجر بالبيانات التجريبية' }],
    counters: { order: 1046 },
    settings: {
      store_name: 'ضمانة',
      store_lat: 'DAMANE',
      tagline: 'اشتراكاتك الرقمية… بضمانة',
      phone: CONFIG.supportPhone,
      whatsapp: CONFIG.whatsapp,
      currency: 'دج',
      announcement: 'توصيل فوري للاشتراكات — ضمان طوال المدة — دعم 7/24',
      pixel_meta: '',
      pixel_tiktok: '',
      ccp: CONFIG.payment.ccp,
      baridimob: CONFIG.payment.baridimob,
      usdt: CONFIG.payment.usdt,
      auto_deliver: true,
    },
  };
}
