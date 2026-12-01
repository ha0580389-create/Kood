const crypto = require("node:crypto");
const { initializeApp } = require("firebase-admin/app");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");
const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { setGlobalOptions } = require("firebase-functions/v2");
const { defineSecret, defineString } = require("firebase-functions/params");
const { logger } = require("firebase-functions");

initializeApp();
const db = getFirestore();
setGlobalOptions({ region: "europe-west1", maxInstances: 20 });
const PLAY_SECRET = defineSecret("PLAY_PUBLISHER_SERVICE_ACCOUNT_JSON");
const PACKAGE_NAME = defineString("ANDROID_PACKAGE_NAME");

const STATS = {
  S: { cost: 10, hp: 10, atk: 5, mv: 2, range: 1, charge: 2 },
  A: { cost: 12, hp: 6, atk: 4, mv: 2, range: 2, charge: 0 },
  K: { cost: 18, hp: 14, atk: 6, mv: 3, range: 1, charge: 3 }
};
const COIN_PRODUCTS = {
  kingsmoor_coins_100: 100,
  kingsmoor_coins_550: 550,
  kingsmoor_coins_1500: 1500
};
const RESERVE_COIN_COST = { S: 40, A: 55, K: 90 };
const DIRS = [[1,0],[-1,0],[0,1],[0,-1],[1,-1],[-1,1]];
const key = (q,r) => q + "," + r;
const dist = (a,b) =>
  (Math.abs(a.q-b.q)+Math.abs(a.r-b.r)+Math.abs(a.q+a.r-b.q-b.r))/2;
const profileRef = (uid) => db.collection("profiles").doc(uid);
const hashUid = (uid) => crypto.createHash("sha256").update(uid).digest("hex");

function authUid(req) {
  if (!req.auth || !req.auth.uid) throw new HttpsError("unauthenticated","Authentication required.");
  return req.auth.uid;
}
function ensureProfile(tx, uid) {
  tx.set(profileRef(uid), { coins: 0, reserve: {}, createdAt: FieldValue.serverTimestamp() }, { merge: true });
}
function makeBoard(radius) {
  const seed = crypto.randomInt(1, 0x7fffffff);
  let s = seed >>> 0;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const map = new Map();
  for (let q=-radius;q<=radius;q++) for (let r=-radius;r<=radius;r++) {
    if (Math.abs(q+r)>radius || map.has(key(q,r))) continue;
    const n=rnd(), type=n<.075?"m":n<.24?"f":"g";
    const a={q,r,type,mine:false,owner:null,mineOwner:null};
    const b={q:-q,r:-r,type,mine:false,owner:null,mineOwner:null};
    map.set(key(q,r),a); map.set(key(-q,-r),b);
  }
  const c0={q:1-radius,r:radius-2}, c1={q:radius-1,r:2-radius};
  for (const t of map.values()) {
    if (dist(t,c0)<=2 || dist(t,c1)<=2 || dist(t,{q:0,r:0})<=1) t.type="g";
  }
  const mines=[[0,0],[-2,1],[2,-1],[-1,3],[1,-3],[-4,2],[4,-2],[-2,4],[2,-4],[-3,-1],[3,1],[-5,3],[5,-3],[-3,6],[3,-6],[-4,-2],[4,2],[-1,-5],[1,5]];
  for (const [q,r] of mines) { const t=map.get(key(q,r)); if(t){t.type="g";t.mine=true;} }
  return [...map.values()];
}
const findTile=(s,q,r)=>s.board.find(t=>t.q===q&&t.r===r)||null;
const atUnit=(s,q,r,except)=>s.units.find(u=>u.id!==except&&u.q===q&&u.r===r)||null;
const atCastle=(s,q,r)=>s.castles.find(c=>c.q===q&&c.r===r)||null;
function canEnter(s,u,q,r) {
  const t=findTile(s,q,r);
  return !!t && t.type!=="m" && (!t.mine||u.type==="K") &&
    !atUnit(s,q,r,u.id) && !atCastle(s,q,r);
}
function reach(s,u) {
  const costs=new Map([[key(u.q,u.r),0]]), queue=[{q:u.q,r:u.r}];
  for(let i=0;i<queue.length;i++){
    const p=queue[i], prev=costs.get(key(p.q,p.r));
    for(const [dq,dr] of DIRS){
      const q=p.q+dq,r=p.r+dr;
      if(!canEnter(s,u,q,r)) continue;
      const t=findTile(s,q,r), n=prev+(t.type==="f"?2:1), k=key(q,r);
      if(n<=u.mv && n<(costs.get(k)??999)){costs.set(k,n);queue.push({q,r});}
    }
  }
  return costs;
}
function claim(s,side,q,r) {
  for(const t of s.board) if(t.type!=="m" && dist(t,{q,r})<=1) t.owner=side;
}
function territory(s,side) {
  const land=s.board.filter(t=>t.type!=="m");
  return land.length?land.filter(t=>t.owner===side).length/land.length:0;
}
function checkWin(s) {
  const dead=s.castles.find(c=>c.hp<=0);
  if(dead){s.status="finished";s.winnerSide=1-dead.side;return;}
  for(const side of [0,1]) if(territory(s,side)>=.70){s.status="finished";s.winnerSide=side;return;}
}
function spawnTile(s,side) {
  const own=s.castles.find(c=>c.side===side), enemy=s.castles.find(c=>c.side!==side);
  for(const radius of [2,3,4]){
    const list=s.board.filter(t=>dist(t,own)===radius&&t.type==="g"&&!t.mine&&!atUnit(s,t.q,t.r)&&!atCastle(s,t.q,t.r));
    list.sort((a,b)=>dist(a,enemy)-dist(b,enemy));
    if(list.length)return list[0];
  }
  return null;
}
function cloneState(s) {
  return {...s,players:[...s.players],gold:[...s.gold],board:s.board.map(t=>({...t})),
    castles:s.castles.map(c=>({...c})),units:s.units.map(u=>({...u}))};
}
function applyAction(s,side,a,profile) {
  if(!a||typeof a.type!=="string") throw new HttpsError("invalid-argument","Invalid action.");
  const ownUnit=(id)=>s.units.find(u=>u.id===id&&u.side===side);
  if(a.type==="recruit"){
    const type=a.unitType, st=STATS[type];
    if(!st) throw new HttpsError("invalid-argument","Unknown troop type.");
    if(s.units.filter(u=>u.side===side).length>=s.radius+6) throw new HttpsError("failed-precondition","Army limit reached.");
    if(s.gold[side]>=st.cost) s.gold[side]-=st.cost;
    else {
      const walletCost=RESERVE_COIN_COST[type];
      if(!profile||Number(profile.coins||0)<walletCost) throw new HttpsError("failed-precondition","Not enough battle gold or wallet coins.");
      profile.coins=Number(profile.coins||0)-walletCost;
    }
    const p=spawnTile(s,side);
    if(!p) throw new HttpsError("failed-precondition","No free tile for recruitment.");
    s.units.push({id:crypto.randomUUID(),side,type,q:p.q,r:p.r,hp:st.hp,maxHp:st.hp,atk:st.atk,mv:st.mv,range:st.range,charge:st.charge,level:1,moved:true,done:true,travel:0});
    return;
  }
  if(a.type==="move"){
    const u=ownUnit(a.unitId),q=Number(a.q),r=Number(a.r);
    if(!u||u.done||u.moved) throw new HttpsError("failed-precondition","Unit cannot move now.");
    if(!Number.isInteger(q)||!Number.isInteger(r)) throw new HttpsError("invalid-argument","Invalid destination.");
    const cost=reach(s,u).get(key(q,r));
    if(cost===undefined||cost<=0) throw new HttpsError("permission-denied","Destination is outside movement range.");
    u.q=q;u.r=r;u.travel=cost;u.moved=true;claim(s,side,q,r);
    const tile=findTile(s,q,r);
    if(tile&&tile.mine&&u.type==="K"&&tile.mineOwner!==side){
      s.gold[side]+=(tile.mineOwner===null?45:60);tile.mineOwner=side;tile.owner=side;
    }
    checkWin(s);return;
  }
  if(a.type==="attack"){
    const u=ownUnit(a.unitId);
    if(!u||u.done) throw new HttpsError("failed-precondition","Unit has already acted.");
    const target=s.units.find(x=>x.id===a.targetId)||s.castles.find(x=>x.id===a.targetId);
    if(!target||target.side===side) throw new HttpsError("invalid-argument","Invalid target.");
    if(dist(u,target)>u.range) throw new HttpsError("permission-denied","Target outside attack range.");
    const tile=findTile(s,target.q,target.r);
    const bonus=u.charge&&u.travel>=2?u.charge:0;
    const damage=Math.max(1,u.atk+bonus-(tile&&tile.type==="f"?2:0));
    target.hp=Math.max(0,target.hp-damage);u.done=true;u.moved=true;
    if(target.hp<=0&&s.units.some(x=>x.id===target.id)) s.units=s.units.filter(x=>x.id!==target.id);
    checkWin(s);return;
  }
  if(a.type==="upgrade"){
    const u=ownUnit(a.unitId),castle=s.castles.find(c=>c.side===side);
    if(!u||u.done||u.level>=3||!castle||dist(u,castle)>1) throw new HttpsError("failed-precondition","Unit cannot be upgraded.");
    const cost=u.level===1?14:28;
    if(s.gold[side]>=cost) s.gold[side]-=cost;
    else {
      const walletCost=cost*4;
      if(!profile||Number(profile.coins||0)<walletCost) throw new HttpsError("failed-precondition","Not enough battle gold or wallet coins.");
      profile.coins=Number(profile.coins||0)-walletCost;
    }
    if(crypto.randomInt(0,100)<(u.level===1?85:60)){
      u.level++;u.maxHp+=3;u.hp=Math.min(u.maxHp,u.hp+4);u.atk++;if(u.level===3)u.mv++;
    }
    u.done=true;u.moved=true;return;
  }
  if(a.type==="endTurn"){
    const next=1-side;
    const tiles=s.board.filter(t=>t.owner===next).length;
    const mines=s.board.filter(t=>t.mineOwner===next).length;
    s.gold[next]+=3+mines*8+Math.floor(tiles/6);
    for(const u of s.units) if(u.side===next){u.moved=false;u.done=false;u.travel=0;}
    s.currentSide=next;s.turnNumber++;return;
  }
  throw new HttpsError("invalid-argument","Unsupported action.");
}

exports.createMatch=onCall(async(req)=>{
  const uid=authUid(req),radius=13,match=db.collection("matches").doc();
  const code=crypto.randomBytes(4).toString("hex").slice(0,7).toUpperCase();
  const codeRef=db.collection("matchCodes").doc(code);
  const state={matchId:match.id,code,status:"waiting",players:[uid,null],radius,level:0,
    board:makeBoard(radius),
    castles:[
      {id:"castle_0",side:0,q:1-radius,r:radius-2,hp:24,maxHp:24},
      {id:"castle_1",side:1,q:radius-1,r:2-radius,hp:24,maxHp:24}
    ],
    units:[],gold:[30,30],currentSide:0,turnNumber:1,winnerSide:null,
    createdAt:FieldValue.serverTimestamp(),updatedAt:FieldValue.serverTimestamp()
  };
  await db.runTransaction(async(tx)=>{
    const old=await tx.get(codeRef);
    if(old.exists) throw new HttpsError("aborted","Please create the room again.");
    tx.create(match,state);tx.create(codeRef,{matchId:match.id});
    ensureProfile(tx,uid);
  });
  return {matchId:match.id,code};
});

exports.joinMatch=onCall(async(req)=>{
  const uid=authUid(req),code=String((req.data||{}).code||"").trim().toUpperCase();
  if(!/^[A-Z0-9]{5,7}$/.test(code)) throw new HttpsError("invalid-argument","Invalid room code.");
  const lookup=await db.collection("matchCodes").doc(code).get();
  if(!lookup.exists) throw new HttpsError("not-found","Room not found.");
  const ref=db.collection("matches").doc(lookup.get("matchId"));
  await db.runTransaction(async(tx)=>{
    const snap=await tx.get(ref);
    if(!snap.exists) throw new HttpsError("not-found","Room not found.");
    const s=snap.data();
    if(s.players.includes(uid)) return;
    if(s.status!=="waiting"||s.players[1]!==null) throw new HttpsError("failed-precondition","Room is full or already started.");
    s.players[1]=uid;s.status="active";s.updatedAt=FieldValue.serverTimestamp();
    tx.set(ref,s);ensureProfile(tx,uid);
  });
  return {matchId:ref.id,code};
});

exports.submitMatchAction=onCall(async(req)=>{
  const uid=authUid(req),data=req.data||{},matchId=String(data.matchId||"");
  if(!/^[A-Za-z0-9_-]{10,40}$/.test(matchId)) throw new HttpsError("invalid-argument","Invalid match id.");
  const ref=db.collection("matches").doc(matchId),playerRef=profileRef(uid);
  await db.runTransaction(async(tx)=>{
    const snap=await tx.get(ref);
    if(!snap.exists) throw new HttpsError("not-found","Match not found.");
    const playerSnap=await tx.get(playerRef);
    const profile=playerSnap.exists?playerSnap.data():{coins:0,reserve:{}};
    const old=snap.data();
    if(old.status!=="active") throw new HttpsError("failed-precondition","Match is not active.");
    const side=old.players.indexOf(uid);
    if(side<0) throw new HttpsError("permission-denied","You are not in this match.");
    if(old.currentSide!==side) throw new HttpsError("failed-precondition","It is not your turn.");
    const previousCoins=Number(profile.coins||0);
    const next=cloneState(old);applyAction(next,side,data.action,profile);
    next.updatedAt=FieldValue.serverTimestamp();tx.set(ref,next);
    if(Number(profile.coins||0)!==previousCoins){
      tx.set(playerRef,{coins:Number(profile.coins||0),updatedAt:FieldValue.serverTimestamp()},{merge:true});
    }
  });
  return {accepted:true};
});

exports.claimDailyReward=onCall(async(req)=>{
  const uid=authUid(req),ref=profileRef(uid),day=new Date().toISOString().slice(0,10);
  await db.runTransaction(async(tx)=>{
    const snap=await tx.get(ref),p=snap.exists?snap.data():{};
    if(p.dailyClaimDate===day) throw new HttpsError("already-exists","Daily reward already claimed.");
    tx.set(ref,{coins:FieldValue.increment(35),reserve:p.reserve||{},dailyClaimDate:day,updatedAt:FieldValue.serverTimestamp()},{merge:true});
  });
  return {granted:35};
});

exports.verifyPlayPurchase=onCall({secrets:[PLAY_SECRET]},async(req)=>{
  const uid=authUid(req),data=req.data||{},productId=String(data.productId||""),token=String(data.purchaseToken||"");
  const amount=COIN_PRODUCTS[productId];
  if(!amount||token.length<20||token.length>4096) throw new HttpsError("invalid-argument","Invalid purchase data.");
  const packageName=PACKAGE_NAME.value();
  if(!packageName||packageName.startsWith("REPLACE_")) throw new HttpsError("failed-precondition","Android package name is not configured.");
  let credentials;
  try{credentials=JSON.parse(PLAY_SECRET.value());}
  catch(e){throw new HttpsError("failed-precondition","Google Play service account secret is not configured.");}
  const {google}=require("googleapis");
  const auth=new google.auth.GoogleAuth({credentials,scopes:["https://www.googleapis.com/auth/androidpublisher"]});
  const publisher=google.androidpublisher({version:"v3",auth});
  let purchase;
  try{
    const result=await publisher.purchases.productsv2.getproductpurchasev2({packageName,token});
    purchase=result.data;
  }catch(e){
    logger.error("Google Play verification failed",{message:e.message});
    throw new HttpsError("permission-denied","Google Play could not verify this purchase.");
  }
  if(purchase.obfuscatedExternalAccountId!==hashUid(uid)) throw new HttpsError("permission-denied","Purchase is not linked to this player account.");
  if(!purchase.purchaseStateContext||purchase.purchaseStateContext.purchaseState!=="PURCHASED") throw new HttpsError("failed-precondition","Payment is not completed.");
  const line=(purchase.productLineItem||[]).find(x=>x.productId===productId);
  if(!line) throw new HttpsError("permission-denied","Purchased product does not match.");
  const quantity=Math.max(1,Math.min(10,Number(line.productOfferDetails&&line.productOfferDetails.quantity)||1));
  const tokenHash=crypto.createHash("sha256").update(token).digest("hex");
  const receiptRef=db.collection("playPurchases").doc(tokenHash);
  let alreadyGranted=false;
  await db.runTransaction(async(tx)=>{
    const old=await tx.get(receiptRef);
    if(old.exists){
      if(old.get("uid")!==uid||old.get("productId")!==productId) throw new HttpsError("already-exists","Purchase token has already been used.");
      alreadyGranted=true;return;
    }
    tx.set(profileRef(uid),{coins:FieldValue.increment(amount*quantity),updatedAt:FieldValue.serverTimestamp()},{merge:true});
    tx.create(receiptRef,{uid,productId,coinsGranted:amount*quantity,orderId:purchase.orderId||null,createdAt:FieldValue.serverTimestamp()});
  });
  const consumed=line.productOfferDetails&&line.productOfferDetails.consumptionState==="CONSUMPTION_STATE_CONSUMED";
  if(!consumed){
    try{await publisher.purchases.products.consume({packageName,productId,token});}
    catch(e){logger.warn("Coins granted; Play consumption needs reconciliation",{message:e.message});}
  }
  return {granted:true,alreadyGranted,coins:amount*quantity};
});
