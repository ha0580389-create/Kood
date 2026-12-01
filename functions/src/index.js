const crypto = require("node:crypto");
const { initializeApp } = require("firebase-admin/app");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");
const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { setGlobalOptions } = require("firebase-functions/v2");
const { onSchedule } = require("firebase-functions/v2/scheduler");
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


const WORLD_ID = "main";
const WORLD_SIZE = 1000;
const MAX_OFFLINE_HOURS = 48;
const BUILDING_BASE_COSTS = {
  castle:      { wood: 350, iron: 220, wheat: 100, gold: 250 },
  farm:        { wood: 80, iron: 20, wheat: 0, gold: 20 },
  lumberMill:  { wood: 60, iron: 25, wheat: 0, gold: 20 },
  ironMine:    { wood: 90, iron: 20, wheat: 0, gold: 30 },
  crystalMine: { wood: 140, iron: 110, wheat: 0, gold: 80 },
  goldMine:    { wood: 160, iron: 130, wheat: 0, gold: 120 },
  barracks:    { wood: 120, iron: 100, wheat: 50, gold: 80 },
  wall:        { wood: 100, iron: 140, wheat: 0, gold: 60 },
  watchTower:  { wood: 120, iron: 120, wheat: 0, gold: 100, crystal: 10 }
};
const TROOP_DATA = {
  infantry: { wood: 0, iron: 2, wheat: 12, gold: 3, power: 1.0 },
  archers:  { wood: 4, iron: 1, wheat: 14, gold: 5, power: 1.25 },
  cavalry:  { wood: 3, iron: 8, wheat: 24, gold: 12, power: 1.7 }
};
const BUILDING_NAMES = {
  castle:"القلعة", farm:"المزرعة", lumberMill:"منشرة الأخشاب",
  ironMine:"منجم الحديد", crystalMine:"منجم الكريستال", goldMine:"منجم الذهب",
  barracks:"ثكنة الجيش", wall:"السور", watchTower:"برج المراقبة"
};
const TROOP_NAMES = { infantry:"المشاة", archers:"الرماة", cavalry:"الفرسان" };
const kingdomRef = uid => db.collection("kingdoms").doc(uid);
const publicKingdomRef = uid => db.collection("publicKingdoms").doc(uid);
const worldTileRef = (x,y) => db.collection("worldTiles").doc(x+"_"+y);
const battleReportRef = () => db.collection("battleReports").doc();

function toMillis(value) {
  if (!value) return Date.now();
  if (typeof value.toMillis === "function") return value.toMillis();
  if (value instanceof Date) return value.getTime();
  if (typeof value === "number") return value;
  if (value._seconds) return value._seconds * 1000;
  return Date.now();
}
function produceEconomy(source, now = Date.now()) {
  const k = { ...source, resources:{...(source.resources||{})},
    buildings:{...(source.buildings||{})}, army:{...(source.army||{})} };
  const last = toMillis(k.lastEconomyAt);
  const hours = Math.min(MAX_OFFLINE_HOURS, Math.max(0,(now-last)/3600000));
  const b = k.buildings;
  const hourly = {
    wood: 5 + (Number(b.lumberMill)||0)*9,
    iron: 3 + (Number(b.ironMine)||0)*7,
    wheat: 8 + (Number(b.farm)||0)*12,
    crystal: (Number(b.crystalMine)||0)*2,
    gold: (Number(b.goldMine)||0)*2
  };
  for (const name of Object.keys(hourly)) {
    const current = Number(k.resources[name]||0);
    k.resources[name] = Math.min(500000, current + Math.floor(hourly[name]*hours));
  }
  k.lastEconomyAt = new Date(now);
  return k;
}
function kingdomPower(k) {
  const army = k.army||{}, buildings = k.buildings||{};
  const troopPower = Number(army.infantry||0) + Number(army.archers||0)*1.25 + Number(army.cavalry||0)*1.7;
  const buildingPower = Object.values(buildings).reduce((sum,n)=>sum+Number(n||0),0)*12;
  return Math.floor((Number(k.castleLevel||1)*100) + troopPower*4 + buildingPower);
}
function publicKingdomData(k) {
  return {
    uid:k.uid, worldId:WORLD_ID, name:k.name, x:k.x, y:k.y,
    castleLevel:k.castleLevel, power:kingdomPower(k),
    shieldUntil:k.shieldUntil, createdAt:k.createdAt,
    updatedAt:FieldValue.serverTimestamp()
  };
}
function saveKingdom(tx,k) {
  k.power=kingdomPower(k);
  tx.set(kingdomRef(k.uid),k);
  tx.set(publicKingdomRef(k.uid),publicKingdomData(k),{merge:true});
}
function resourceCostFor(building, nextLevel) {
  const base=BUILDING_BASE_COSTS[building];
  const multiplier=Math.max(1,nextLevel);
  const cost={};
  for(const [resource,amount] of Object.entries(base)) cost[resource]=amount*multiplier;
  return cost;
}
function deductResources(k,cost) {
  for(const [resource,amount] of Object.entries(cost)) {
    if(Number(k.resources[resource]||0)<amount) {
      throw new HttpsError("failed-precondition","موارد غير كافية: "+resource);
    }
  }
  for(const [resource,amount] of Object.entries(cost)) k.resources[resource]-=amount;
}
function nearestWorldKingdoms(docs,originUid,origin) {
  return docs.map(doc=>({ ...doc.data(), uid:doc.id }))
    .filter(k=>k.uid!==originUid)
    .map(k=>({...k,distance:Math.round(Math.hypot(k.x-origin.x,k.y-origin.y))}))
    .sort((a,b)=>a.distance-b.distance)
    .slice(0,30);
}
async function resolveDueWorldMarches(limit=30) {
  const now=new Date();
  const due=await db.collection("marches")
    .where("status","==","marching")
    .where("arrivesAt","<=",now)
    .orderBy("arrivesAt","asc")
    .limit(limit).get();
  let processed=0;
  for(const marchDoc of due.docs) {
    const marchRef=marchDoc.ref, reportRef=battleReportRef();
    const didResolve=await db.runTransaction(async(tx)=>{
      const marchSnap=await tx.get(marchRef);
      if(!marchSnap.exists) return false;
      const march=marchSnap.data();
      if(march.status!=="marching"||toMillis(march.arrivesAt)>Date.now()) return false;
      const attackRef=kingdomRef(march.attackerUid), defendRef=kingdomRef(march.targetUid);
      const attackSnap=await tx.get(attackRef),defendSnap=await tx.get(defendRef);
      if(!attackSnap.exists) {
        tx.update(marchRef,{status:"cancelled",resolvedAt:FieldValue.serverTimestamp()});
        return true;
      }
      const attacker=produceEconomy(attackSnap.data());
      if(!defendSnap.exists) {
        const returned={...(attacker.army||{})};
        for(const [type,count] of Object.entries(march.troops||{})) returned[type]=(returned[type]||0)+Number(count||0);
        attacker.army=returned;
        saveKingdom(tx,attacker);
        tx.update(marchRef,{status:"target_missing",resolvedAt:FieldValue.serverTimestamp()});
        return true;
      }
      const defender=produceEconomy(defendSnap.data());
      const sent=march.troops||{};
      const defenders=defender.army||{};
      const attackPower=Object.entries(sent).reduce((sum,[type,count])=>sum+(TROOP_DATA[type]?.power||0)*Number(count||0),0);
      const defenceArmy=Object.entries(defenders).reduce((sum,[type,count])=>sum+(TROOP_DATA[type]?.power||0)*Number(count||0),0);
      const buildings=defender.buildings||{};
      const defencePower=defenceArmy*1.15 + (Number(buildings.wall)||0)*24 +
        (Number(buildings.watchTower)||0)*32 + (Number(defender.castleLevel)||1)*35;
      const attackerWon=attackPower>defencePower;
      const attackLossRate=attackerWon?.28:.72;
      const defenceLossRate=attackerWon?.68:.30;
      const survivingAttackers={};
      for(const type of Object.keys(TROOP_DATA)) {
        const count=Number(sent[type]||0);
        const lost=Math.min(count,Math.ceil(count*attackLossRate));
        survivingAttackers[type]=count-lost;
      }
      for(const type of Object.keys(TROOP_DATA)) {
        const count=Number(defenders[type]||0);
        const lost=Math.min(count,Math.ceil(count*defenceLossRate));
        defender.army[type]=count-lost;
      }
      attacker.army={...(attacker.army||{})};
      for(const type of Object.keys(TROOP_DATA)) {
        attacker.army[type]=(Number(attacker.army[type]||0)+survivingAttackers[type]);
      }
      const loot={};
      if(attackerWon) {
        for(const resource of ["wood","iron","wheat","crystal","gold"]) {
          const stolen=Math.floor(Number(defender.resources[resource]||0)*.12);
          defender.resources[resource]-=stolen;
          attacker.resources[resource]=Math.min(500000,Number(attacker.resources[resource]||0)+stolen);
          loot[resource]=stolen;
        }
        defender.shieldUntil=Date.now()+30*60*1000;
      }
      const report={
        attackerUid:march.attackerUid,targetUid:march.targetUid,
        attackerName:attacker.name,defenderName:defender.name,
        attackerWon,attackPower:Math.round(attackPower),defencePower:Math.round(defencePower),
        sent,attackerSurvivors:survivingAttackers,loot,
        createdAt:FieldValue.serverTimestamp()
      };
      tx.create(reportRef,report);
      saveKingdom(tx,attacker);
      saveKingdom(tx,defender);
      tx.update(marchRef,{
        status:"resolved",attackerWon,reportId:reportRef.id,
        resolvedAt:FieldValue.serverTimestamp()
      });
      return true;
    });
    if(didResolve) processed++;
  }
  return processed;
}

exports.createKingdom=onCall(async(req)=>{
  const uid=authUid(req),name=String((req.data||{}).name||"").trim().slice(0,24);
  if(name.length<2) throw new HttpsError("invalid-argument","اكتب اسم المملكة من حرفين على الأقل.");
  const ref=kingdomRef(uid);
  for(let attempt=0;attempt<80;attempt++) {
    const x=crypto.randomInt(0,WORLD_SIZE),y=crypto.randomInt(0,WORLD_SIZE);
    const tileRef=worldTileRef(x,y);
    const created=await db.runTransaction(async(tx)=>{
      const existing=await tx.get(ref);
      if(existing.exists) {
        const updated=produceEconomy(existing.data());
        saveKingdom(tx,updated);
        ensureProfile(tx,uid);
        return {created:false,kingdom:updated};
      }
      const occupied=await tx.get(tileRef);
      if(occupied.exists) return null;
      const now=new Date();
      const kingdom={
        uid,worldId:WORLD_ID,name,x,y,
        castleLevel:1,
        buildings:{castle:1,farm:1,lumberMill:1,ironMine:1,crystalMine:0,goldMine:0,barracks:1,wall:1,watchTower:0},
        resources:{wood:500,iron:250,wheat:650,crystal:40,gold:300},
        army:{infantry:20,archers:8,cavalry:3},
        power:0,
        shieldUntil:now.getTime()+24*60*60*1000,
        lastEconomyAt:now,createdAt:now,updatedAt:now
      };
      tx.create(tileRef,{uid,worldId:WORLD_ID,createdAt:FieldValue.serverTimestamp()});
      tx.create(ref,kingdom);
      tx.create(publicKingdomRef(uid),publicKingdomData(kingdom));
      ensureProfile(tx,uid);
      return {created:true,kingdom};
    });
    if(created) return created;
  }
  throw new HttpsError("resource-exhausted","تعذّر إيجاد موقع فارغ. حاول مرة أخرى.");
});

exports.getWorldState=onCall(async(req)=>{
  const uid=authUid(req);
  await resolveDueWorldMarches(30);
  const ref=kingdomRef(uid);
  const result=await db.runTransaction(async(tx)=>{
    const snap=await tx.get(ref);
    if(!snap.exists) return null;
    const k=produceEconomy(snap.data());
    saveKingdom(tx,k);
    return k;
  });
  if(!result) return {hasKingdom:false,nearby:[]};
  const docs=await db.collection("publicKingdoms").orderBy("updatedAt","desc").limit(150).get();
  return {hasKingdom:true,kingdom:result,nearby:nearestWorldKingdoms(docs.docs,uid,result)};
});

exports.upgradeBuilding=onCall(async(req)=>{
  const uid=authUid(req),building=String((req.data||{}).building||"");
  if(!Object.prototype.hasOwnProperty.call(BUILDING_BASE_COSTS,building)) throw new HttpsError("invalid-argument","مبنى غير معروف.");
  let updated;
  await db.runTransaction(async(tx)=>{
    const snap=await tx.get(kingdomRef(uid));
    if(!snap.exists) throw new HttpsError("failed-precondition","أنشئ مملكتك أولًا.");
    const k=produceEconomy(snap.data()),current=Number(k.buildings[building]||0),next=current+1;
    if(next>30) throw new HttpsError("failed-precondition","وصل المبنى إلى المستوى الأقصى.");
    if(building!=="castle"&&next>Number(k.castleLevel||1)*2) throw new HttpsError("failed-precondition","طوّر القلعة الرئيسية أولًا.");
    const cost=resourceCostFor(building,next);
    deductResources(k,cost);
    k.buildings[building]=next;
    if(building==="castle") k.castleLevel=next;
    k.updatedAt=new Date();
    updated=k;saveKingdom(tx,k);
  });
  return {kingdom:updated};
});

exports.trainWorldTroops=onCall(async(req)=>{
  const uid=authUid(req),data=req.data||{},type=String(data.type||""),count=Math.floor(Number(data.count)||0),price=TROOP_DATA[type];
  if(!price||count<1||count>100) throw new HttpsError("invalid-argument","عدد الجنود أو نوعهم غير صحيح.");
  let updated;
  await db.runTransaction(async(tx)=>{
    const snap=await tx.get(kingdomRef(uid));
    if(!snap.exists) throw new HttpsError("failed-precondition","أنشئ مملكتك أولًا.");
    const k=produceEconomy(snap.data());
    if(Number(k.buildings.barracks||0)<1) throw new HttpsError("failed-precondition","ابنِ ثكنة الجيش أولًا.");
    const cost={};
    for(const resource of ["wood","iron","wheat","gold"]) if(price[resource]) cost[resource]=price[resource]*count;
    deductResources(k,cost);
    k.army[type]=Number(k.army[type]||0)+count;
    if(k.army[type]>10000) throw new HttpsError("resource-exhausted","وصل الجيش إلى الحد الأقصى.");
    k.updatedAt=new Date();updated=k;saveKingdom(tx,k);
  });
  return {kingdom:updated};
});

exports.launchWorldAttack=onCall(async(req)=>{
  const uid=authUid(req),targetUid=String((req.data||{}).targetUid||"");
  if(!targetUid||targetUid===uid) throw new HttpsError("invalid-argument","اختر مملكة عدوًا.");
  const marchRef=db.collection("marches").doc();
  let arrivalMs=0;
  await db.runTransaction(async(tx)=>{
    const ownSnap=await tx.get(kingdomRef(uid));
    const targetSnap=await tx.get(kingdomRef(targetUid));
    if(!ownSnap.exists||!targetSnap.exists) throw new HttpsError("not-found","إحدى المملكتين غير موجودة.");
    const own=produceEconomy(ownSnap.data()),target=produceEconomy(targetSnap.data());
    if(toMillis(target.shieldUntil)>Date.now()) throw new HttpsError("failed-precondition","هذه المملكة محمية مؤقتًا.");
    const sent={};
    for(const type of Object.keys(TROOP_DATA)) {
      const available=Number(own.army[type]||0);
      sent[type]=Math.floor(available*.5);
    }
    if(Object.values(sent).reduce((a,b)=>a+b,0)<3) throw new HttpsError("failed-precondition","تحتاج إلى ثلاثة جنود على الأقل لإرسال حملة.");
    for(const type of Object.keys(TROOP_DATA)) own.army[type]-=sent[type];
    const distance=Math.hypot(own.x-target.x,own.y-target.y);
    arrivalMs=Date.now()+Math.min(6*60*60*1000,Math.max(60*1000,45*1000+distance*450));
    const march={
      worldId:WORLD_ID,attackerUid:uid,targetUid,
      attackerName:own.name,targetName:target.name,
      troops:sent,status:"marching",distance:Math.round(distance),
      launchedAt:new Date(),arrivesAt:new Date(arrivalMs)
    };
    saveKingdom(tx,own);
    tx.create(marchRef,march);
  });
  return {marchId:marchRef.id,arrivesAt:arrivalMs};
});

exports.refreshWorld=onCall(async(req)=>{
  authUid(req);
  const processed=await resolveDueWorldMarches(50);
  return {processed};
});

// Server-side world clock: attacks resolve even when both players are offline.
exports.worldMarchTicker=onSchedule("every 1 minutes",async()=>{
  await resolveDueWorldMarches(50);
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
