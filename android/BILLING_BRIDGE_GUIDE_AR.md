# ربط Google Play Billing مع KINGSMOOR

النسخة الحالية صفحة Web/Three.js. لا يمكن لـ GitHub Pages وحدها بدء عملية Google Play Billing. يجب أن تعمل اللعبة داخل تطبيق Android أصلي يحتوي على WebView وجسر Android آمن.

## منتجات المتجر
أنشئ منتجات One-time products بهذه المعرّفات:
- `kingsmoor_coins_100` = 100 عملة
- `kingsmoor_coins_550` = 550 عملة
- `kingsmoor_coins_1500` = 1,500 عملة

السعر المحلي يحدّد في Play Console ويُعرض من ProductDetails، لا تكتبه يدويًا في HTML.

## المكتبة
أضف إلى app/build.gradle.kts:

```kotlin
dependencies {
    implementation("com.android.billingclient:billing:9.1.0")
}
```

## جسر WebView المطلوب
أضف JavaScript interface باسم `KMPlayBilling` بدالة:

```kotlin
@JavascriptInterface
fun purchase(productId: String, obfuscatedAccountId: String)
```

تستعلم الدالة عن ProductDetails ثم تستدعي launchBillingFlow. استخدم BillingClient مع:
- `enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build())`
- `enableAutoServiceReconnection()`
- `setObfuscatedAccountId(obfuscatedAccountId)`

بعد اكتمال الشراء وحالة PURCHASED فقط، أرسل النتيجة إلى الصفحة:

```javascript
window.KMPlayBillingResult("kingsmoor_coins_100", "PURCHASE_TOKEN");
```

اللعبة سترسل الرمز إلى Firebase Function للتحقق. لا تمنح العملات من الجسر نفسه، ولا تمنحها في حالة PENDING. أعد فحص المشتريات عند رجوع التطبيق إلى الواجهة.

**أمان WebView:** لا تتيح JavaScriptInterface إلا للصفحة الموثوقة على HTTPS. لا تفتح صفحات خارجية غير موثوقة في نفس WebView مع بقاء الجسر متاحًا.

## إعداد Google Play API
1. فعّل Google Play Developer API في Google Cloud.
2. أنشئ Service Account وامنحه صلاحية مناسبة في Play Console.
3. خزّن JSON في Firebase Secret Manager، ولا ترفعه إلى GitHub.
4. اضبط اسم حزمة Android الحقيقي في Firebase parameter `ANDROID_PACKAGE_NAME`.
5. اختبر المشتريات مع License Testers قبل النشر.

هذا المستودع يحتوي على التحقق الخادمي، لكنه لا يستطيع إنشاء منتجات Play Console أو توقيع تطبيق Android نيابةً عن مالك الحساب.
