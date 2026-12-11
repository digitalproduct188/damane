/* ============================================================
   إعدادات ضمانة — عدّل هذا الملف فقط
   ============================================================ */
export const CONFIG = {
  brand: {
    ar: 'ضمانة',
    lat: 'DAMANE',
    tagline: 'اشتراكاتك الرقمية… بضمانة',
    domain: 'damane.store',
  },

  currency: 'دج',
  country: 'الجزائر',
  supportPhone: '0555 00 00 00',
  whatsapp: '213555000000', // بصيغة دولية بدون +

  /* ---- Supabase (اتركه فارغًا للعمل محليًا) ----
     Project Settings → API
     url:     https://xxxxx.supabase.co
     anonKey: eyJhbGci... (anon public فقط، أبدًا service_role)
  */
  supabase: {
    url: 'https://kvfcituqdfivnrgbpoca.supabase.co',
    anonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imt2ZmNpdHVxZGZpdm5yZ2Jwb2NhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY5OTQwNTcsImV4cCI6MjExMjU3MDA1N30.xlizwPoxPiQsVkYAbGkFuMw6Kk31vzctkgcudyzkUnk',
  },

  /* ---- طرق الدفع ----
     هذه القيم هي المصدر الوحيد: تُستخدم في صفحة الدفع تلقائيًا،
     وتُحدّث أي نسخة قديمة محفوظة في المتصفح.
  */
  payment: {
    ccp: '0017493873 clé 49',
    baridimob: '00799999001749387349',
    usdt: 'TPpfsyXVCF2CE9p22GR3GqPThKpkEBPak7',
    usdtNetwork: 'TRC20',
  },

  /* ---- الشحن / التوصيل ---- */
  shipping: {
    freeFrom: 15000,
    flat: 600,
    wilayaFees: { 'الجزائر': 400, 'وهران': 600, 'قسنطينة': 600, 'سطيف': 600, 'عنابة': 700 },
  },

  /* ---- الولايات (58) ---- */
  wilayas: [
    'أدرار','الشلف','الأغواط','أم البواقي','باتنة','بجاية','بسكرة','بشار','البليدة','البويرة',
    'تمنراست','تبسة','تلمسان','تيارت','تيزي وزو','الجزائر','الجلفة','جيجل','سطيف','سعيدة',
    'سكيكدة','سيدي بلعباس','عنابة','قالمة','قسنطينة','المدية','مستغانم','المسيلة','معسكر','ورقلة',
    'وهران','البيض','إليزي','برج بوعريريج','بومرداس','الطارف','تندوف','تيسمسيلت','الوادي','خنشلة',
    'سوق أهراس','تيبازة','ميلة','عين الدفلى','النعامة','عين تموشنت','غرداية','غليزان','تيميمون','برج باجي مختار',
    'أولاد جلال','بني عباس','عين صالح','عين قزام','تقرت','جانت','المغير','المنيعة',
  ],
};

export const isCloud = () => !!(CONFIG.supabase.url && CONFIG.supabase.anonKey);
