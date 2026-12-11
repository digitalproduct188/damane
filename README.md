# ضمانة · DAMANE

متجر اشتراكات رقمية + لوحة تحكم + CRM — عربي بالكامل (RTL)، يعمل على الهاتف بدون أدوات بناء.

---

## 1. تشغيل سريع

```bash
cd damane
python3 -m http.server 8080
```
ثم افتح: <http://127.0.0.1:8080>

> ⚠️ لا تفتح `index.html` مباشرة بنقر مزدوج (file://) — متصفحات تمنع تحميل وحدات JS من الملفات المحلية. استعمل خادمًا محليًا دائمًا.

أو:

```bash
bash serve.sh
```

### حسابات الدخول للوحة التحكم
| الدور | البريد | كلمة السر |
|---|---|---|
| المدير العام | `admin@damane.dz` | `damane123` |
| دعم العملاء | `support@damane.dz` | `support123` |

---

## 2. الميزات

### المتجر (عام)
- رئيسية بهوية جزائرية (أخضر/كحلي) + شريط إثبات اجتماعي حي (زوار + طلبات)
- كتالوج بفئات وبحث وترتيب
- صفحة منتج بباقات (شهر / 3 / 6 / سنة) وحساب سعر تلقائي
- سلة + إتمام طلب (اسم، هاتف، 58 ولاية، ملاحظة)
- دفع: CCP / Baridimob / CIB / USDT + **رفع صورة الإيصال** (ضغط تلقائي)
- كوبونات خصم
- صفحة طلب: تعليمات الدفع + **بيانات الاشتراك بعد التسليم** + سجل الحالة
- تتبع الطلب برقم الطلب أو الهاتف
- «حسابي»: كل الطلبات + الاشتراكات النشطة

### لوحة التحكم
| الصفحة | الميزات |
|---|---|
| لوحة المعلومات | إيرادات، طلبات اليوم، متوسط الطلب، رسم 7 أيام، أفضل المنتجات، تنبيهات مخزون، سجل نشاط |
| الطلبات | فلاتر بالحالة، بحث، تأكيد الدفع، **تسليم تلقائي**، إلغاء، تصدير CSV |
| تفاصيل الطلب | إيصال الدفع، بيانات العميل، البيانات المُسلَّمة، التايم لاين، واتساب |
| المحادثات | صندوق وارد + رد + **استخراج طلب من نص محادثة ملصوق** |
| المنتجات | CRUD كامل + باقات + صور + إيقاف/عرض |
| المخزون الرقمي | إضافة حسابات بالجملة (`email \| password`) + خصم تلقائي + تنبيه نفاد |
| CRM | شرائح (VIP / متكرر / جديد / غير نشط)، LTV، وسوم، ملاحظات متابعة، ملف عميل كامل |
| التسويق | كوبونات، سلات متروكة، بيكسل Meta/TikTok |
| المحاسبة | إيرادات/مصاريف/صافي ربح، رسم شهري، إدارة المصاريف |
| الفريق | أعضاء + 4 أدوار + **مصفوفة صلاحيات** + سجل عمليات |
| الإعدادات | الهوية، حسابات الدفع، التسليم التلقائي، **اختبار اتصال Supabase**، تصدير/استيراد/تصفير |
| الطلبات السحابية ☁️ | تظهر تلقائيًا بعد ربط Supabase: طلبات العملاء من أي جهاز، تأكيد الدفع، تسليم تلقائي، عرض الإيصال |

---

## 3. هيكل المشروع

```
damane/
├── index.html · shop · product · cart · checkout · order · track · account
├── terms.html · 404.html · manifest.webmanifest · robots.txt · sitemap.xml
├── admin/            ← login, index(dashboard), orders, order, products, inventory,
│                        chat, crm, customer, accounting, marketing, team, settings,
│                        cloud (الطلبات السحابية)
├── assets/
│   ├── css/app.css            نظام تصميم كامل (RTL + ثيم)
│   ├── img/                   الشعار، أيقونات التطبيق، صورة المشاركة og.png
│   └── js/
│       ├── config.js          ← الإعدادات: العلامة، الدفع، الولايات، Supabase
│       ├── seed.js            البيانات التجريبية (8 منتجات + طلبات)
│       ├── store.js           طبقة البيانات المحلية + السلة + التسليم + الإحصاء
│       ├── cloud.js           قراءة عامة من Supabase + رفع الإيصالات
│       ├── cloud-admin.js     عمليات الإدارة السحابية (طلبات، تسليم، CRM)
│       ├── ui.js              أدوات الواجهة (toast, modal, money…)
│       ├── site.js            الهيدر/الفوتر/بطاقة المنتج + البيكسل
│       └── admin/{auth,shell}.js
├── sql/schema.sql             مخطط Supabase كامل + RLS + دوال التسليم + Storage
├── tools/                     سكربتات مساعدة (توليد الأيقونات، تحديث الهيدر)
└── docs/README.md
```

---

## 4. كيف يعمل التسليم التلقائي

1. العميل يشتري → `orders.status = pending`
2. يرفع الإيصال → الأدمن يضغط **تأكيد الدفع**
3. `deliver()` تبحث عن حسابات غير مستخدمة في `digital_stock`
4. تُخصم وتُربط بالطلب، تظهر للعميل في صفحة الطلب و«حسابي»
5. إذا نقص المخزون → `awaiting_stock` + تنبيه في الداشبورد

---

## 5. الربط بـ Supabase

> **النسخة الحالية تعمل محليًا (localStorage)**: البيانات محفوظة في متصفح الجهاز الذي تستعمله. هذا ممتاز للتجربة والعرض، لكنه **لا يشارك البيانات بين الأجهزة** — طلب يرسله عميل من هاتفه لا يظهر في لوحتك على جهاز آخر.

في الكود **طبقة سحابية جاهزة**: بمجرد وضع المفتاحين، تُرسَل كل طلب جديد تلقائيًا إلى Supabase،
وتظهر صفحة **«الطلبات السحابية»** في اللوحة (تعمل من أي جهاز).

للتشغيل الحقيقي:

1. أنشئ مشروعًا على [supabase.com](https://supabase.com)
2. **افتح `sql.html`** (صفحة «تشغيل قاعدة البيانات») → زر **نسخ المخطط الكامل** → الصقه في
   SQL Editor → **Run** (ينشئ الجداول + RLS + الدوال + Buckets).
   الصفحة تنسخ الملف كما هو، وتتجنّب أخطاء النسخ اليدوي (مثل `syntax error at or near ";"`).
   بديل: شغّل `sql/01-tables.sql` ثم `02-functions.sql` ثم `03-security.sql` بالترتيب.
3. Authentication → Users → Add user (بريدك وكلمة السر)
4. نفّذ:
   ```sql
   insert into profiles (id, full_name, role)
   select id, 'المدير العام', 'owner' from auth.users where email = 'بريدك@example.com';
   ```
5. Project Settings → API → انسخ `URL` و `anon key` إلى `assets/js/config.js`:
   ```js
   supabase: { url: 'https://xxxx.supabase.co', anonKey: 'eyJhbGci...' }
   ```
6. افتح `admin/settings.html` → **اختبار الاتصال**، ثم `admin/cloud.html` وسجّل الدخول بحساب Supabase.

> **أتمتة اختيارية:** بوجود Personal Access Token من
> [supabase.com/dashboard/account/tokens](https://supabase.com/dashboard/account/tokens)
> يمكن تنفيذ الخطوات 2–4 وكتابة المفتاحين بأمر واحد:
> ```bash
> SUPABASE_ACCESS_TOKEN=sbp_xxx python3 tools/supabase-setup.py \
>   --ref <project-ref> --email you@example.com --password 'كلمة-قوية' --write-config
> ```

### الحالة الحالية: مربوط ✅
- المشروع: `kvfcituqdfivnrgbpoca` — `https://kvfcituqdfivnrgbpoca.supabase.co`
- المخطط منفّذ بالكامل (14 جدولًا + 10 دوال + RLS + Storage bucketين).
- مستخدم المدير: `digitalproduct188@gmail.com` بدور `owner` في `profiles`.
- تم اختبار الدورة كاملة: طلب من الزائر → `confirm_and_deliver` → ظهور بيانات الاشتراك في `track_order`.
- تسجيل الدخول للوحة السحابية: `admin/cloud.html` بنفس بريد/كلمة سر Supabase.

الدوال الجاهزة: `create_order` (ينشئ الطلب + العميل + البنود)، `attach_proof` (إيصال من صفحة العميل)،
`deliver_order` (تسليم تلقائي من المخزون)، `confirm_and_deliver` (تأكيد الدفع + التسليم بضغطة واحدة)،
`cloud_stock_summary`، `track_order`، `dashboard_stats`.

**ما يعمل سحابيًا الآن:** إرسال الطلبات، الإيصالات، عرض/تأكيد/تسليم الطلبات **من أي جهاز**،
وإدارة **المخزون السحابي** من أي جهاز أيضًا (`admin/cloud.html` ← تبويب «المخزون السحابي»).

طريقة التسليم التلقائي:
1. من أي جهاز افتح `admin/cloud.html` وسجّل الدخول بحساب Supabase.
2. تبويب **المخزون السحابي** → اختر المنتج (SKU) → الصق الحسابات، سطر لكل حساب:
   `email | password | ملاحظة`
3. عند وصول طلب: زر **«تأكيد الدفع والتسليم»** → يُعلَّم مدفوعًا ويُسلَّم العميل بياناته فورًا،
   ويستهلك الحساب من المخزون. إن نفد المخزون تصبح الحالة «بانتظار التزويد».
4. العميل يرى بيانه في `track.html` برقم الطلب + هاتفه.

> المنتجات تُطابَق بالمُعرّف النصي `sku` (مثل `netflix`) لأن كتالوج المتجر محلي، وهذا يجعل المخزون
> السحابي يعمل من أي جهاز دون الحاجة إلى رفع المنتجات إلى Supabase.

🔒 **لا تضع `service_role` في الواجهة أبدًا.** التسليم يمر عبر دالة `deliver_order` محمية بـ RLS.

---

## 6. النشر

**الموقع منشور الآن:** https://damane.netlify.app/ (الأساسي)
ومرآة على GitHub Pages: https://digitalproduct188.github.io/damane/
(المستودع: `github.com/digitalproduct188/damane`)

- **تحديث الموقع بأمر واحد:**
  ```bash
  bash tools/deploy.sh "وصف التغيير"            # GitHub Pages (مرآة)
  bash tools/deploy-netlify.sh                  # Netlify (الأساسي)
  ```
  النشر على GitHub يتم عبر **GitHub Git Data API** (`tools/publish.py`) بدون git محلي — مناسب لبيئات
  أندرويد التي تمنع helper الـHTTPS. النشر على Netlify يتم عبر API بحزمة zip (`tools/deploy-netlify.sh`)
  ويحتاج رمز `NETLIFY_AUTH_TOKEN` (يُقرأ أيضًا من `~/.netlify_token`) ومعرّف الموقع `~/.netlify_site`.
- **Netlify**: الموقع مُنشأ ومربوط بالملفات: `damane.netlify.app`. للربط التلقائي بـGitHub لاحقًا:
  Site configuration → Build & deploy → Link repository (يتطلب تفويض GitHub من المتصفح).
- **Cloudflare Pages**: ارفع `damane-site.zip` (Direct Upload) → لا يحتاج build.
- **نطاق**: `damane.store` متاح (نطاق `.dz` يتطلب سجلًا تجاريًا عبر nic.dz).
  بعد ربطه في GitHub Pages: أضف ملف `CNAME` يحتوي `damane.store` وحدّث الروابط في
  `sitemap.xml` و`robots.txt` ووسوم `og:image`.
- **حزمة جاهزة**: `damane-site.zip` (أعد بناءها بعد أي تعديل):
  ```bash
  cd damane && python3 - <<'EOF'
  import zipfile, os
  with zipfile.ZipFile('../damane-site.zip', 'w', zipfile.ZIP_DEFLATED) as z:
      for b, ds, fs in os.walk('.'):
          ds[:] = [d for d in ds if not d.startswith('.')]
          for f in fs: z.write(os.path.join(b, f), os.path.relpath(os.path.join(b, f), '.'))
  EOF
  ```

---

## 7. ملاحظات أمنية

- كلمات سر الفريق محفوظة كنص عادي في النسخة المحلية (تجريبية). عند الانتقال إلى Supabase تُدار عبر `auth.users` (تشفير bcrypt).
- بيانات الاشتراكات (المخزون) لا تُكشف أبدًا في المتجر: في Supabase جدولها بلا سياسة قراءة، والتسليم فقط عبر دالة `SECURITY DEFINER`.
- ارفع صورة الإيصال بحجم صغير (تُضغط تلقائيًا إلى ≤900px).
- في السحابة: جدول `digital_stock` بلا سياسة قراءة للزوار، والإيصالات في bucket عام لكن بأسماء عشوائية غير قابلة للتخمين.

---

## 8. أدوات واختبارات

```bash
# توليد الشعار والأيقونات وصورة og.png
python3 tools/make-assets.py

# تحديث وسوم <head> (أيقونة + manifest + OG) في كل الصفحات
python3 tools/update-heads.py

# فحص صياغة كل وحدات JS والسكربتات المدمجة
bash tools/check.sh

# فحص وجود كل الصفحات والأصول (يحتاج خادمًا محليًا على 8090)
for p in index.html admin/cloud.html assets/img/og.png; do
  curl -s -o /dev/null -w "%{http_code} $p\n" http://127.0.0.1:8090/$p; done
```

سكربت `tools/check.sh` يستخرج السكربتات المدمجة من HTML ثم يشغّل `node --check` عليها.

---

صُنع في الجزائر 🇩🇿 — ضمانة v1.0.0
