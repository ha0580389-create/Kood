# إعداد KINGSMOOR: Firebase والأونلاين ومشتريات Google Play

المستودع يحتوي الآن على ربط الواجهة بخدمات المباراة الموجودة، والتحقق الخادمي من الشراء. لكن اللعبة لن تتصل بمشروعك قبل إدخال إعداد Firebase ونشر الدوال. كذلك GitHub Pages وحده لا يشغّل Google Play Billing؛ يحتاج الأمر جسر Android داخل APK الأصلي.

## 1) إعداد Firebase
1. أنشئ مشروعًا في Firebase Console وأضف Web App.
2. استبدل القيم REPLACE_ في js/firebase-config.js بإعدادات تطبيق الويب.
3. فعّل Authentication > Sign-in method > Anonymous وEmail/Password.
4. أنشئ Cloud Firestore.
5. ثبّت Firebase CLI على الكمبيوتر: npm install -g firebase-tools ثم firebase login.
6. عدّل .firebaserc وضع معرّف مشروعك الحقيقي.
7. نفّذ firebase use --add من مجلد المشروع.
8. انسخ functions/.env.example إلى functions/.env.PROJECT_ID وعدّل ANDROID_PACKAGE_NAME إلى اسم حزمة APK الحقيقي.
9. خزّن ملف JSON لحساب خدمة Google Play كـ Secret عبر الأمر: firebase functions:secrets:set PLAY_PUBLISHER_SERVICE_ACCOUNT_JSON
10. نفّذ cd functions ثم npm install.
11. ارجع إلى جذر المشروع ونفّذ firebase deploy --only firestore:rules,functions.

نشر Cloud Functions يتطلب خطة Firebase Blaze مع تفعيل الفوترة. قواعد Firestore تمنع المتصفح من تعديل حالة المباراة أو رصيد العملات مباشرة؛ الحركة والتجنيد والتطوير ونهاية الدور يتم التحقق منها على الخادم.

## 2) منتجات Google Play
في Play Console > Monetize > Products > In-app products أنشئ هذه المعرفات كما هي:

| Product ID | العملات |
|---|---:|
| kingsmoor_coins_100 | 100 |
| kingsmoor_coins_550 | 550 |
| kingsmoor_coins_1500 | 1500 |

اضبط الأسعار من Play Console. فعّل Google Play Android Developer API في مشروع Google Cloud المرتبط، وأنشئ Service Account وامنحه صلاحية الوصول إلى بيانات المشتريات في Play Console.

الخادم يراجع Purchase Token وحالة الدفع والمنتج وهوية الحساب المموّهة قبل إضافة العملات. رمز الشراء يُسجّل مرة واحدة، ثم يستهلكه الخادم عبر Google Play Developer API.

## 3) دمج الدفع في APK
المستودع الحالي لعبة ويب ولا يحتوي مشروع Android الأصلي الذي يغلّف WebView. أضف android-bridge/KingsmoorBillingBridge.kt إلى مشروع Android وأضف في Gradle:

implementation("com.android.billingclient:billing:9.1.0")

بعد إنشاء WebView، فعّل JavaScript وسجّل الجسر باسم KingsmoorAndroid كما في تعليقات Kotlin. احصر التنقل داخل WebView في نطاق اللعبة الموثوق. ابنِ APK جديدًا واختبره من خلال Internal testing بحساب مرخّص ومنتجات اختبار.

## 4) تجربة اللعب الجماعي
1. بعد إعداد Firebase ونشر Functions والقواعد، افتح رابط اللعبة.
2. من القائمة اضغط اللعب عبر الإنترنت ثم إنشاء غرفة.
3. انسخ كود الغرفة وأرسله لصديقك.
4. يفتح صديقك اللعبة على جهاز ثانٍ، ويكتب الكود ويضغط انضمام.
5. تبدأ المباراة بعد انضمامه. تحديثات الخريطة والجيش والموارد تصل عبر Firestore، والأفعال تمر عبر Cloud Functions.

إذا لم تدخل إعدادات Firebase، تظل اللعبة الفردية متاحة، وتظهر رسالة أن إعداد الأونلاين غير مكتمل.