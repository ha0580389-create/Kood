# تجهيز Firebase والأونلاين — KINGSMOOR

## ما يضيفه هذا المجلد
- Firebase Authentication بحساب مجهول مؤقت للاختبار.
- Firestore لملفات اللاعبين وغرف المباريات.
- Cloud Functions للتحقق من الدور والحركة والهجوم والتجنيد والترقية ونهاية الدور.
- قواعد تمنع المتصفح من تعديل رصيد اللاعب أو حالة المباراة مباشرة.
- تحقق خادمي من رموز مشتريات Google Play.
- مكافأة يومية خادمية.

## 1. إعداد Firebase
1. أنشئ مشروعًا في https://console.firebase.google.com/.
2. أضف تطبيق Web وانسخ الإعدادات إلى `js/firebase-config.js`.
3. فعّل Authentication > Sign-in method > Anonymous للاختبار الأولي.
4. أنشئ Cloud Firestore في الموقع `europe-west1`.
5. لا تضع Service Account JSON في ملفات الموقع أو GitHub.

## 2. النشر
من جهاز يحتوي على Node.js وFirebase CLI:

```bash
npm install -g firebase-tools
firebase login
firebase use --add
npm install
npm --prefix functions install
npm run check
firebase deploy --only firestore:rules,firestore:indexes,functions
```

قد يتطلب نشر Cloud Functions خطة Blaze؛ راقب ميزانية المشروع قبل تشغيله للجمهور.

## 3. تجربة مباراة
1. افتح اللعبة بعد إدخال إعدادات Firebase.
2. اختر «اللعب عبر الإنترنت» ثم أنشئ غرفة.
3. شارك كود الغرفة مع لاعب آخر.
4. اللاعب الثاني يدخل الكود وينضم.
5. تبدأ مباراة دورية لاعبين. الخادم يرفض الحركة خارج النطاق أو تنفيذ الأوامر في دور الخصم.

## 4. Google Play Billing
راجع `android/BILLING_BRIDGE_GUIDE_AR.md`. صفحة الويب وحدها لا تستطيع فتح Google Play Billing؛ يلزم تطبيق Android أصلي وجسر WebView.

أنشئ منتجات One-time product في Play Console:
- `kingsmoor_coins_100`
- `kingsmoor_coins_550`
- `kingsmoor_coins_1500`

ثم خزّن حساب Google Play Service Account في Firebase Secret Manager:

```bash
firebase functions:secrets:set PLAY_PUBLISHER_SERVICE_ACCOUNT_JSON
```

أدخل اسم حزمة تطبيق Android الحقيقي عند نشر الدوال، وامنح Service Account صلاحية على التطبيق في Play Console وفعّل Google Play Developer API.

## حدود النسخة الحالية
- الغرف الخاصة بكود فقط؛ لا يوجد بحث تلقائي عن خصم أو دردشة.
- الحساب المجهول للاختبار؛ لا يحفظ الحساب بين الأجهزة. يلزم ربط Google Sign-In/طرق استعادة الحساب قبل الإطلاق العام.
- خدمة التحقق من Play جاهزة على الخادم، لكنها لا تعمل قبل إعداد المنتج والحساب والخدمة الأصلية في Android.
- لا تعلن عن شراء حقيقي قبل رفع التطبيق إلى مسار اختبار داخلي وإجراء عملية شراء اختبارية كاملة.
