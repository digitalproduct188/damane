# نشر ضمانة — دليل سريع

_آخر نشر: عبر `tools/deploy.sh`_

## الرابط الحالي
**https://digitalproduct188.github.io/damane/**

- المستودع: `github.com/digitalproduct188/damane` (public)
- الاستضافة: GitHub Pages من فرع `main` (المجلد الجذري `/`)
- Deployment: تلقائي عند كل push — يستغرق ~30 ثانية

## تحديث الموقع
```bash
cd damane
bash tools/deploy.sh "وصف التغيير"
```
ينسخ الملفات إلى `damane-deploy`، يعمل commit وpush بمصادقة `gh`، ثم ينشر GitHub Pages تلقائيًا.

## Netlify (اختياري، جاهز للاستيراد)
1. app.netlify.com → **Add new site** → **Import an existing project**
2. **GitHub** → اختر المستودع `digitalproduct188/damane`
3. Build command: *(فارغ)* — Publish directory: `.`
4. Deploy

`netlify.toml` و`_headers` يضبطان 404 و`noindex` للوحة الإدارة والكاش والرؤوس الأمنية.

أو بدون حساب: اسحب `damane-site.zip` إلى https://app.netlify.com/drop

## نطاق مخصص (damane.store)
1. اشترِ النطاق (nic.dz يتطلب سجلًا تجاريًا).
2. GitHub → Settings → Pages → Custom domain → `damane.store`
3. في DNS: `A` إلى `185.199.108.153` و`185.199.109.153` و`185.199.110.153` و`185.199.111.153`، و`CNAME` لـ`www` إلى `digitalproduct188.github.io`
4. أضف ملف `CNAME` في جذر المشروع يحتوي `damane.store`
5. حدّث `sitemap.xml` و`robots.txt` و`og:image` إلى النطاق الجديد

## Supabase (لتشغيل الطلبات من أي جهاز)
1. أنشئ مشروعًا على supabase.com
2. SQL Editor → `sql/schema.sql` → Run
3. Authentication → Users → Add user (بريدك + كلمة سر)
4. `insert into profiles (id, full_name, role) select id, 'المدير العام', 'owner' from auth.users where email='بريدك@example.com';`
5. Settings → API → انسخ `Project URL` و`anon key` إلى `assets/js/config.js` ثم:

```bash
bash tools/deploy.sh "ربط Supabase"
```

6. `admin/cloud.html` → دخول سحابي → تبويب «المخزون السحابي» → أضف الحسابات
7. عند كل طلب: زر «تأكيد الدفع والتسليم» → تسليم فوري تلقائي
change 1797002328
_test 1797002727_
_x 1797002830_
_y 1797002928_
_z 1797002961_
_w 1797003023_
_v 1797003119_
_u 1797003148_
_t 1797003450_
_q 1797003479_
_final 1797003534_
