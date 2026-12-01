(() => {
  const productIds = new Set(["kingsmoor_coins_100","kingsmoor_coins_550","kingsmoor_coins_1500"]);
  const pending = new Set();
  const prices = Object.create(null);
  const show = (message,error=false) => {
    const node=document.getElementById("sn");
    if(node){node.textContent=message;node.style.color=error?"#f1a1a1":"";}
  };
  window.KMPlayBilling = {
    prices,
    async purchase(productId) {
      if(!productIds.has(productId)){show("المنتج غير معتمد.",true);return;}
      if(!window.KMOnline){show("خدمة Firebase غير متاحة. سجّل الدخول أولًا.",true);return;}
      if(!window.KingsmoorAndroid||typeof window.KingsmoorAndroid.purchase!=="function"){
        show("الشراء الحقيقي يحتاج نسخة APK أندرويد مدمجًا بها Google Play Billing.",true);return;
      }
      try {
        const hash=await window.KMOnline.getObfuscatedAccountId();
        show("جارٍ فتح نافذة Google Play الآمنة…");
        window.KingsmoorAndroid.purchase(productId,hash);
      } catch(error) { show(error.message||"تعذّر بدء الشراء.",true); }
    },
    async handlePurchaseResult(result) {
      if(!result)return;
      if(result.error){show(result.error,true);return;}
      if(!productIds.has(result.productId)||typeof result.purchaseToken!=="string"||result.purchaseToken.length<20){
        show("بيانات الشراء غير مكتملة.",true);return;
      }
      if(pending.has(result.purchaseToken))return;
      pending.add(result.purchaseToken);
      try {
        const verified=await window.KMOnline.verifyPlayPurchase(result.productId,result.purchaseToken);
        show(verified.alreadyGranted?"تم تأكيد عملية الشراء السابقة.":"تم التحقق من الشراء بنجاح. يجري تحديث رصيدك.");
      } catch(error) {
        console.error("Google Play purchase verification failed:",error);
        show(error.message||"تعذّر التحقق من الشراء.",true);
      } finally { pending.delete(result.purchaseToken); }
    },
    updateProductPrices(items) {
      for(const item of items||[]){
        if(!productIds.has(item.productId)||!item.price)continue;
        prices[item.productId]=item.price;
        const node=document.querySelector('[data-play-product="'+item.productId+'"] .pack-demo');
        if(node)node.textContent=item.price;
      }
    }
  };
})();