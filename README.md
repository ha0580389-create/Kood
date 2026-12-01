# كينجسمور | Kingsmoor — غزو الممالك

لعبة استراتيجية ثلاثية الأبعاد تعمل على المتصفح، بخريطة سداسية ونظام أدوار وحملات طويلة.

## المميزات
- خريطة سداسية بحواف مشطوفة وقرى وغابات وجبال ومناجم.
- قلاع بتفاصيل حجرية وأبراج وأسوار وأعلام.
- ثلاثة أنواع من الجنود: المبارز، رامي السهام، والفارس.
- حركة خيل بأرجل ومفاصل متحركة، وحركة كاميرا أكثر نعومة.
- إضاءة وظلال محسّنة مع الحفاظ على إعدادات مناسبة للهاتف.
- شريط المعركة يعرض ذهب الجولة ورصيد العملات ونسبة السيطرة كلٌ على حدة.
- أيقونات SVG مرسومة بدل الإيموجي في أزرار التجنيد والمتجر.
- متجر تجريبي، تجنيد، هدية يومية، ترقيات وعضوية VIP.
- 100 مرحلة وخصم آلي وحفظ محلي.

## التشغيل
افتح index.html في متصفح حديث. يلزم اتصال بالإنترنت لتحميل Three.js وGLTFLoader من jsDelivr؛ ملفات الجنود والحصان نفسها مضمّنة محليًا داخل المستودع. لفحص الصياغة:

npm run check

## GitHub Pages
المستودع مهيأ للنشر التلقائي باستخدام GitHub Actions من الفرع main.

## العملات والحفظ
رصيد العملات الدائم منفصل عن ذهب المعركة. مفتاح الحفظ المحلي km متوافق مع النسخة السابقة على نفس عنوان التطبيق. الانتقال إلى نطاق مختلف لا ينقل بيانات localStorage تلقائيًا.

## المتجر
حزم العملات تجريبية فقط ولا تخصم أموالًا حقيقية. لا توجد حاليًا بوابة دفع أو مزامنة أونلاين. اللعب أونلاين مؤجل لمرحلة لاحقة.

## ملاحظات تقنية
- اللعبة تطبيق ويب Three.js وليست تطبيق Android أصليًا أو مشروع Godot.
- لا يوجد نظام صوت في هذه النسخة.
- يحتاج تشغيل Three.js إلى اتصال بالإنترنت.


## مناجم الذهب والخريطة الموسعة
- خرائط المراحل الآن أكبر: تبدأ بنصف قطر 8 خلايا وتتوسع تدريجيًا حتى 11.
- تظهر مناجم الذهب كمواقع ثلاثية الأبعاد يمكن الضغط عليها لمعاينة حالتها.
- الفارس فقط يستطيع دخول خانة المنجم واحتلالها.
- أول احتلال يمنح 45 ذهبًا فوريًا، ثم ينتج المنجم 8 ذهب في كل دور للمالك.
- أزرار التجنيد تعرض رسومات SVG أصلية لشخصية كل وحدة بدل رموز الإيموجي.


## Firebase and Online Multiplayer
The repository includes Firebase Authentication bootstrap, Firestore security rules, Node.js 22 Cloud Functions, room-code multiplayer endpoints, server-validated turn actions, daily rewards, and a server-side Google Play purchase verifier. Follow `FIREBASE_ONLINE_SETUP_AR.md`.

The online backend is inactive until a Firebase project is configured in `js/firebase-config.js` and deployed. Google Play purchases additionally require a native Android BillingClient bridge; see `android/BILLING_BRIDGE_GUIDE_AR.md`.


## Firebase multiplayer and Google Play Billing
See ONLINE_SETUP_AR.md for Firebase configuration, online match testing, Play Console products and Android APK billing integration.
