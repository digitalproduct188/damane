# نشر ضمانة — دليل سريع

_آخر نشر: عبر `tools/deploy-netlify.sh` + `tools/deploy.sh`_

## الروابط
- **الأساسي (Netlify):** https://damane.netlify.app/
- **مرآة (GitHub Pages):** https://digitalproduct188.github.io/damane/
- المستودع: `github.com/digitalproduct188/damane` (public)

## تحديث الموقع
```bash
cd damane
bash tools/deploy-netlify.sh       # Netlify (الأساسي) — zip عبر API
bash tools/deploy.sh "رسالة"       # GitHub Pages (مرآة) — Git Data API
```
كلاهما لا يحتاج git محليًا (أندرويد يمنع helper الـHTTPS).

## Netlify
- الموقع: `damane` — معرفه في `~/.netlify_site` والرمز في `~/.netlify_token`
- إدارة الرمز: https://app.netlify.com/user/applications#personal-access-tokens
- `netlify.toml` و`_headers` يضبطان 404 و`noindex` للوحة الإدارة والكاش والرؤوس الأمنية
- الربط التلقائي بـGitHub (اختياري): Site configuration → Build & deploy → Link repository
  (Build command فارغ، Publish directory: `.`) — يتطلب تفويض GitHub من المتصفح

## نطاق مخصص (damane.store)
1. اشترِ النطاق (nic.dz يتطلب سجلًا تجاريًا).
2. GitHub → Settings → Pages → Custom domain → `damane.store`
3. في DNS: `A` إلى `185.199.108.153` و`185.199.109.153` و`185.199.110.153` و`185.199.111.153`، و`CNAME` لـ`www` إلى `digitalproduct188.github.io`
4. أضف ملف `CNAME` في جذر المشروع يحتوي `damane.store`
5. حدّث `sitemap.xml` و`robots.txt` و`og:image` إلى النطاق الجديد

## Supabase (لتشغيل الطلبات من أي جهاز)
1. أنشئ مشروعًا على supabase.com
2. افتح **`sql.html`** → **نسخ المخطط الكامل** → الصقه في SQL Editor → **Run**
   (الصفحة تنسخ الملف حرفيًا وتتجنّب تشويه النص العربي؛ بديل: `sql/01-tables.sql` ثم
   `sql/02-functions.sql` ثم `sql/03-security.sql` بالترتيب)
3. Authentication → Users → Add user (بريدك + كلمة سر)
4. `insert into public.profiles (id, full_name, role) select id, 'المدير العام', 'owner' from auth.users where email='بريدك@example.com' on conflict (id) do update set role='owner', active=true;`
5. Settings → API → انسخ `Project URL` و`anon key` إلى `assets/js/config.js` ثم:

```bash
bash tools/deploy-netlify.sh
bash tools/deploy.sh "ربط Supabase"
```

6. `admin/cloud.html` → دخول سحابي → تبويب «المخزون السحابي» → أضف الحسابات
7. عند كل طلب: زر «تأكيد الدفع والتسليم» → تسليم فوري تلقائي

### أتمتة كاملة (اختياري)
إن أنشأت **Personal Access Token** من
https://supabase.com/dashboard/account/tokens يمكن تنفيذ كل ما سبق بأمر واحد:

```bash
SUPABASE_ACCESS_TOKEN=sbp_xxx \
python3 tools/supabase-setup.py --ref <project-ref> \
  --email you@example.com --password 'كلمة-قوية' --write-config
```
ينفّذ المخطط، ينشئ مستخدم Auth ويؤكّده، يضبط دوره `owner`، ويضع المفتاحين في `config.js`.

### الحالة: مربوط ويعمل ✅
- المشروع: `kvfcituqdfivnrgbpoca` — `https://kvfcituqdfivnrgbpoca.supabase.co`
- `config.js` يحتوي URL + anon key على الموقعين.
- 14 جدولًا، 10 دوال، RLS على كل الجداول، وBucketان (`products`, `proofs`).
- اختبار حقيقي: `create_order` (زائر) → `confirm_and_deliver` (owner) → `track_order` يعرض بيانات الاشتراك.
- تسجيل الدخول: `admin/cloud.html` ببريد Supabase وكلمة السر.

