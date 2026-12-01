package com.kingsmoor.game

import android.app.Activity
import android.util.Log
import android.webkit.JavascriptInterface
import android.webkit.WebView
import com.android.billingclient.api.*

/**
 * Register only on the trusted Kingsmoor WebView using the name KingsmoorAndroid.
 * Firebase verifies purchase tokens and adds coins; this bridge never grants currency.
 */
class KingsmoorBillingBridge(
    private val activity: Activity,
    private val webView: WebView
) : PurchasesUpdatedListener {

    private val productIds = setOf(
        "kingsmoor_coins_100",
        "kingsmoor_coins_550",
        "kingsmoor_coins_1500"
    )
    @Volatile private var firebaseReady = false
    @Volatile private var connecting = false

    private val billingClient = BillingClient.newBuilder(activity)
        .setListener(this)
        .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build())
        .enableAutoServiceReconnection()
        .build()

    init { connect() }

    private fun connect() {
        if (billingClient.isReady || connecting) return
        connecting = true
        billingClient.startConnection(object : BillingClientStateListener {
            override fun onBillingSetupFinished(result: BillingResult) {
                connecting = false
                if (result.responseCode == BillingClient.BillingResponseCode.OK) {
                    if (firebaseReady) {
                        loadProductPrices()
                        queryOwnedPurchases()
                    }
                } else send(mapOf("error" to "تعذّر الاتصال بمتجر Google Play."))
            }
            override fun onBillingServiceDisconnected() {
                connecting = false
                Log.w("KingsmoorBilling", "Billing disconnected; automatic reconnection is enabled")
            }
        })
    }

    @JavascriptInterface
    fun onFirebaseReady() {
        firebaseReady = true
        activity.runOnUiThread {
            if (!billingClient.isReady) connect()
            else {
                loadProductPrices()
                queryOwnedPurchases()
            }
        }
    }

    @JavascriptInterface
    fun purchase(productId: String, obfuscatedAccountId: String) {
        if (productId !in productIds || obfuscatedAccountId.length != 64) {
            send(mapOf("error" to "بيانات الشراء أو الحساب غير صالحة."))
            return
        }
        activity.runOnUiThread {
            if (!billingClient.isReady) {
                connect()
                send(mapOf("error" to "متجر Google Play غير جاهز. حاول مرة أخرى."))
                return@runOnUiThread
            }
            val product = QueryProductDetailsParams.Product.newBuilder()
                .setProductId(productId)
                .setProductType(BillingClient.ProductType.INAPP)
                .build()
            val query = QueryProductDetailsParams.newBuilder().setProductList(listOf(product)).build()
            billingClient.queryProductDetailsAsync(query) { result, detailsResult ->
                if (result.responseCode != BillingClient.BillingResponseCode.OK) {
                    send(mapOf("error" to "تعذّر تحميل المنتج من Google Play."))
                    return@queryProductDetailsAsync
                }
                val details = detailsResult.productDetailsList.firstOrNull()
                if (details == null) {
                    send(mapOf("error" to "المنتج غير متاح في حساب Google Play هذا."))
                    return@queryProductDetailsAsync
                }
                val params = BillingFlowParams.ProductDetailsParams.newBuilder().setProductDetails(details)
                details.oneTimePurchaseOfferDetailsList.firstOrNull()?.offerToken?.let { params.setOfferToken(it) }
                val flow = BillingFlowParams.newBuilder()
                    .setProductDetailsParamsList(listOf(params.build()))
                    .setObfuscatedAccountId(obfuscatedAccountId)
                    .build()
                val launch = billingClient.launchBillingFlow(activity, flow)
                if (launch.responseCode != BillingClient.BillingResponseCode.OK) {
                    send(mapOf("error" to "تعذّر فتح نافذة الشراء."))
                }
            }
        }
    }

    private fun loadProductPrices() {
        if (!billingClient.isReady) return
        val products = productIds.map { id ->
            QueryProductDetailsParams.Product.newBuilder()
                .setProductId(id)
                .setProductType(BillingClient.ProductType.INAPP)
                .build()
        }
        val query = QueryProductDetailsParams.newBuilder().setProductList(products).build()
        billingClient.queryProductDetailsAsync(query) { result, detailsResult ->
            if (result.responseCode != BillingClient.BillingResponseCode.OK) return@queryProductDetailsAsync
            val prices = detailsResult.productDetailsList.mapNotNull { details ->
                val price = details.oneTimePurchaseOfferDetailsList.firstOrNull()?.formattedPrice
                if (price.isNullOrBlank()) null else mapOf("productId" to details.productId, "price" to price)
            }
            val json = org.json.JSONArray(prices).toString()
            activity.runOnUiThread {
                webView.evaluateJavascript(
                    "window.KMPlayBilling && window.KMPlayBilling.updateProductPrices($json);", null
                )
            }
        }
    }

    @JavascriptInterface
    fun reconcilePurchases() {
        if (!firebaseReady) return
        if (!billingClient.isReady) { connect(); return }
        queryOwnedPurchases()
    }

    private fun queryOwnedPurchases() {
        if (!billingClient.isReady || !firebaseReady) return
        val params = QueryPurchasesParams.newBuilder()
            .setProductType(BillingClient.ProductType.INAPP)
            .build()
        billingClient.queryPurchasesAsync(params) { result, purchases ->
            if (result.responseCode == BillingClient.BillingResponseCode.OK) {
                purchases.filter { it.purchaseState == Purchase.PurchaseState.PURCHASED }.forEach { purchase ->
                    val productId = purchase.products.firstOrNull() ?: return@forEach
                    if (productId in productIds) sendPurchase(productId, purchase.purchaseToken)
                }
            }
        }
    }

    override fun onPurchasesUpdated(result: BillingResult, purchases: MutableList<Purchase>?) {
        when (result.responseCode) {
            BillingClient.BillingResponseCode.OK -> purchases.orEmpty().forEach { purchase ->
                if (purchase.purchaseState == Purchase.PurchaseState.PENDING) {
                    send(mapOf("error" to "عملية الدفع معلّقة. لن تضاف العملات حتى يكتمل الدفع."))
                } else if (purchase.purchaseState == Purchase.PurchaseState.PURCHASED) {
                    val productId = purchase.products.firstOrNull() ?: return@forEach
                    if (productId in productIds) sendPurchase(productId, purchase.purchaseToken)
                }
            }
            BillingClient.BillingResponseCode.USER_CANCELED ->
                send(mapOf("error" to "تم إلغاء عملية الشراء."))
            else -> send(mapOf("error" to "فشل الشراء: " + result.debugMessage))
        }
    }

    private fun sendPurchase(productId: String, token: String) {
        send(mapOf("productId" to productId, "purchaseToken" to token))
    }

    private fun send(data: Map<String, String>) {
        val json = org.json.JSONObject(data).toString()
        activity.runOnUiThread {
            webView.evaluateJavascript(
                "window.KMPlayBilling && window.KMPlayBilling.handlePurchaseResult($json);", null
            )
        }
    }

    fun close() {
        if (billingClient.isReady) billingClient.endConnection()
    }
}

/*
 * app/build.gradle.kts:
 * implementation("com.android.billingclient:billing:9.1.0")
 *
 * In Activity, after WebView creation:
 * webView.settings.javaScriptEnabled = true
 * webView.addJavascriptInterface(KingsmoorBillingBridge(this, webView), "KingsmoorAndroid")
 * Call bridge.close() from Activity.onDestroy().
 * Restrict navigation to the trusted Kingsmoor origin.
 */
