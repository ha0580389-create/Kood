const VERSION = "13.4.0";
const CDN = "https://www.gstatic.com/firebasejs/" + VERSION + "/";

export async function initializeKingsmoorOnline(config) {
  const keys = ["apiKey", "authDomain", "projectId", "appId"];
  if (!config || keys.some((key) => {
    const value = String(config[key] || "");
    return !value || value.startsWith("REPLACE_");
  })) return null;

  const [appSdk, authSdk, dbSdk, fnSdk] = await Promise.all([
    import(CDN + "firebase-app.js"),
    import(CDN + "firebase-auth.js"),
    import(CDN + "firebase-firestore.js"),
    import(CDN + "firebase-functions.js")
  ]);
  const app=appSdk.initializeApp(config);
  const auth=authSdk.getAuth(app);
  const db=dbSdk.getFirestore(app);
  const fns=fnSdk.getFunctions(app,"europe-west1");
  const call=(name,data)=>fnSdk.httpsCallable(fns,name)(data||{}).then(result=>result.data);

  return {
    get uid(){return auth.currentUser?auth.currentUser.uid:null;},
    get currentUser(){return auth.currentUser;},
    async signInGuest(){
      if(auth.currentUser)return auth.currentUser;
      const result=await authSdk.signInAnonymously(auth);
      return result.user;
    },
    async signInWithEmail(email,password){
      const result=await authSdk.signInWithEmailAndPassword(auth,email,password);
      return result.user;
    },
    async createAccount(email,password,displayName){
      let user;
      if(auth.currentUser&&auth.currentUser.isAnonymous){
        const credential=authSdk.EmailAuthProvider.credential(email,password);
        const linked=await authSdk.linkWithCredential(auth.currentUser,credential);
        user=linked.user;
      }else{
        const created=await authSdk.createUserWithEmailAndPassword(auth,email,password);
        user=created.user;
      }
      if(displayName)await authSdk.updateProfile(user,{displayName});
      return user;
    },
    async getObfuscatedAccountId(){
      const uid=auth.currentUser?auth.currentUser.uid:"";
      if(!uid||!globalThis.crypto||!globalThis.crypto.subtle)throw new Error("تعذّر إنشاء معرّف الحساب الآمن.");
      const digest=await globalThis.crypto.subtle.digest("SHA-256",new TextEncoder().encode(uid));
      return Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,"0")).join("");
    },
    createKingdom:name=>call("createKingdom",{name}),
    getWorldState:()=>call("getWorldState"),
    upgradeBuilding:building=>call("upgradeBuilding",{building}),
    trainWorldTroops:(type,count)=>call("trainWorldTroops",{type,count}),
    launchWorldAttack:targetUid=>call("launchWorldAttack",{targetUid}),
    refreshWorld:()=>call("refreshWorld"),
    claimDailyReward:()=>call("claimDailyReward"),
    verifyPlayPurchase:(productId,purchaseToken)=>call("verifyPlayPurchase",{productId,purchaseToken}),
    watchKingdom(callback,onError){
      if(!auth.currentUser)return()=>{};
      return dbSdk.onSnapshot(dbSdk.doc(db,"kingdoms",auth.currentUser.uid),snap=>callback(snap.exists()?snap.data():null),onError||(()=>{}));
    },
    watchWorld(callback,onError){
      const worldQuery=dbSdk.query(dbSdk.collection(db,"publicKingdoms"),dbSdk.orderBy("updatedAt","desc"),dbSdk.limit(150));
      return dbSdk.onSnapshot(worldQuery,snapshot=>callback(snapshot.docs.map(doc=>({...doc.data(),uid:doc.id}))),onError||(()=>{}));
    },
    watchProfile(callback,onError){
      if(!auth.currentUser)return()=>{};
      return dbSdk.onSnapshot(dbSdk.doc(db,"profiles",auth.currentUser.uid),snap=>callback(snap.exists()?snap.data():{coins:0,reserve:{}}),onError||(()=>{}));
    }
  };
}
