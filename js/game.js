if (!window.THREE) {
  const panel = document.getElementById('bootError');
  const text = document.getElementById('bootErrorText');
  if (text) text.textContent = 'Three.js could not be downloaded. Connect to the internet, then reload the game.';
  if (panel) panel.hidden = false;
  throw new Error('Three.js failed to load');
}

const $=id=>document.getElementById(id),sleep=ms=>new Promise(r=>setTimeout(r,ms));
const icon=name=>`<svg aria-hidden="true"><use href="#i-${name}"></use></svg>`;
const D=[[1,0],[-1,0],[0,1],[0,-1],[1,-1],[-1,1]],K=(q,r)=>q+','+r;
const dist=(a,b)=>(Math.abs(a.q-b.q)+Math.abs(a.r-b.r)+Math.abs(a.q+a.r-b.q-b.r))/2;
const pos=(q,r,y=0)=>new THREE.Vector3(1.732*(q+r/2),y,1.5*r);
const T={S:{n:'المبارز',cost:10,hp:10,atk:5,mv:2,rg:1,ch:2},A:{n:'رامي السهام',cost:12,hp:6,atk:4,mv:2,rg:2,ch:0},K:{n:'الفارس',cost:18,hp:14,atk:6,mv:3,rg:1,ch:3}};
const H={g:.3,f:.3,m:.62},C={g:0x9ed36c,f:0x7eaf5b,m:0xc0b9a9};
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(38,1,.5,320);
let renderer;
try { renderer=new THREE.WebGLRenderer({canvas:$('c'),antialias:true,powerPreference:'high-performance'}); }
catch(error) { const panel=$('bootError'), text=$('bootErrorText'); if(text) text.textContent='هذا الجهاز لم يتمكن من تشغيل الرسوم ثلاثية الأبعاد. جرّب متصفحًا أحدث.'; if(panel) panel.hidden=false; throw error; }
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFShadowMap;renderer.shadowMap.autoUpdate=false;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.16;renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.45));
renderer.setSize(window.innerWidth,window.innerHeight,false);
scene.add(new THREE.HemisphereLight(0xffffff,0x77745b,1.08));
scene.add(new THREE.AmbientLight(0xffffff,.40));
const fillLight=new THREE.DirectionalLight(0xe4f2ff,.36);fillLight.position.set(-7,8,-5);scene.add(fillLight);
const sun=new THREE.DirectionalLight(0xfff5df,1.34);sun.position.set(6,12,5);sun.castShadow=true;
sun.shadow.radius=3;sun.shadow.bias=-0.0002;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-15,right:15,top:15,bottom:-15});scene.add(sun);
const setBg=()=>{const c=new THREE.Color(getComputedStyle(document.body).getPropertyValue('--bg').trim());scene.background=c;scene.fog=new THREE.Fog(c,95,190)};
setBg();const colorScheme=matchMedia('(prefers-color-scheme: dark)');if(colorScheme.addEventListener)colorScheme.addEventListener('change',setBg);else if(colorScheme.addListener)colorScheme.addListener(setBg);
const mk3=(o)=>new THREE.MeshBasicMaterial(Object.assign({transparent:true,opacity:.5,depthWrite:false},o));
const mats={mv:mk3({color:0x35c8ff}),at:mk3({color:0xff3b30,opacity:.7}),se:mk3({color:0xffffff,opacity:.55})};
let world,tiles,units,castles,G,turn,sel,busy,over,diff=1,R=5,lvl=0,SV={coins:0,cl:0,perks:{},res:{},daily:''},mines=[],villageGroups=[],sh=3;
let onlineMode=false,onlineSide=0,onlineMatchId=null,onlineRoomCode='',onlineBoardOverride=null,onlineRenderKey=null,onlineUnsubscribe=null,onlineProfileUnsubscribe=null,onlineActionPending=false;
const REAL_ASSETS={ready:false,models:{},geometries:new Set(),materials:new Set()};
try{const old=JSON.parse(localStorage.getItem('km')||'{}');if(old&&typeof old==='object'){SV.coins=Math.max(0,Math.min(999999,Number(old.coins)||0));SV.cl=Math.max(0,Math.min(100,Number(old.cl)||0));SV.perks=old.perks&&typeof old.perks==='object'?old.perks:{};SV.res=old.res&&typeof old.res==='object'?old.res:{};SV.daily=typeof old.daily==='string'?old.daily:''}}catch(e){try{localStorage.removeItem('km')}catch(_){}}
SV.perks=SV.perks&&typeof SV.perks==='object'?SV.perks:{};SV.res=SV.res&&typeof SV.res==='object'?SV.res:{};for(const k of ['gold','smith','guard','vip'])SV.perks[k]=SV.perks[k]?1:0;for(const k of Object.keys(T))SV.res[k]=Math.max(0,Math.min(99,Math.floor(Number(SV.res[k])||0)));
const save=()=>{try{localStorage.setItem('km',JSON.stringify({v:2,coins:SV.coins,cl:SV.cl,perks:SV.perks,res:SV.res,daily:SV.daily}))}catch(e){msg('تعذر حفظ التقدم على هذا الجهاز.')}};
let pg=Math.min(9,SV.cl/10|0);
const BI=['المروج الخضراء','السهل العظيم','شتاء الحديد','رمال الحصون','الغابة العميقة','الأرض الرمادية','ساحل العواصف','المرتفعات','الوادي الغارق','كينجسمور'],
TH=[{},{g:0x8aa05a},{g:0xdce7ee,f:0x6f9a8c,m:0x8d99a6},{g:0xcaa862,f:0x8a8f4a,m:0xa08060},{g:0x5f8a4a,f:0x2f5a3a,m:0x6a6e78},{g:0x58555c,f:0x5a3a2a,m:0x3a3a42},{g:0x6f9aa0,f:0x3f6f6a,m:0x7a8a96},{g:0x9a9a8a,f:0x6a7a52,m:0x8a8478},{g:0x4f8a6a,f:0x2a6a4a,m:0x607a80},{g:0x6a9a4f}];
const LV=Array.from({length:100},(_,i)=>{const b=i/10|0;return{n:`${BI[b]} ${i%10+1}`,R:i<15?13:i<40?14:i<70?15:16,d:i<20?0:i<55?1:2,g:30,e:12+Math.round(i*1.3),c:TH[b],o:i%10==9?'معركة الزعيم':'اهزم القلعة الحمراء'}});
const SO=[['S',40],['A',55],['K',90]],RECRUIT_COIN_COST={S:40,A:55,K:90};
function makeTerrainTexture(kind){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=512;
 const ctx=canvas.getContext('2d');
 const base=kind==='g'?'#91c85c':kind==='f'?'#6b9c4b':'#d0c9bb';
 ctx.fillStyle=base;ctx.fillRect(0,0,512,512);
 let seed=kind==='g'?1717:kind==='f'?4141:7979;
 const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
 const palette=kind==='g'?['#78ad49','#8fc75a','#a2d66b','#679c3b','#b1df78','#80b94c']:
   kind==='f'?['#5d9140','#72a94b','#8abc58','#4d7e35','#9bc86b']:
   ['#aaa497','#c4bcad','#a09a8e','#ded8ca','#8e8b80'];
 for(let i=0;i<2600;i++){
  const x=rand()*512,y=rand()*512,r=.8+rand()*5.5;
  ctx.globalAlpha=.08+rand()*.13;ctx.fillStyle=palette[(rand()*palette.length)|0];
  ctx.beginPath();ctx.ellipse(x,y,r,r*(.35+rand()*.6),rand()*Math.PI,0,Math.PI*2);ctx.fill();
 }
 if(kind!=='m'){
  for(let i=0;i<780;i++){
   const x=rand()*512,y=rand()*512;
   ctx.globalAlpha=.22+rand()*.22;ctx.strokeStyle=palette[(rand()*palette.length)|0];
   ctx.lineWidth=.35+rand()*.7;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-1+rand()*3,y-2-rand()*5);ctx.stroke();
  }
 }else{
  for(let i=0;i<420;i++){
   const x=rand()*256,y=rand()*256;ctx.globalAlpha=.12+rand()*.18;
   ctx.fillStyle=palette[(rand()*palette.length)|0];ctx.beginPath();ctx.arc(x,y,.7+rand()*2.2,0,Math.PI*2);ctx.fill();
  }
 }
 if(kind==='m'){
  const vein=['#d1c6a9','#a9a69b','#4d5558'];
  for(let i=0;i<95;i++){
   const x=rand()*512,y=rand()*512;
   ctx.globalAlpha=.10+rand()*.18;ctx.strokeStyle=vein[(rand()*vein.length)|0];
   ctx.lineWidth=.7+rand()*1.2;ctx.beginPath();ctx.moveTo(x,y);
   ctx.lineTo(x+8+rand()*22,y-5+rand()*13);ctx.lineTo(x+15+rand()*30,y+rand()*18);ctx.stroke();
  }
 }else{
  for(let i=0;i<105;i++){
   const x=rand()*512,y=rand()*512,r=8+rand()*23;
   ctx.globalAlpha=.035+rand()*.055;
   ctx.fillStyle=palette[(rand()*palette.length)|0];
   ctx.beginPath();ctx.ellipse(x,y,r,r*(.45+rand()*.55),rand()*Math.PI,0,Math.PI*2);ctx.fill();
  }
 }
 ctx.globalAlpha=1;
 const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;
 tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.repeat.set(1.15,1.15);
 tex.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());return tex
}
const terrainMaterials={g:new THREE.MeshStandardMaterial({map:makeTerrainTexture('g'),vertexColors:true,roughness:.96}),f:new THREE.MeshStandardMaterial({map:makeTerrainTexture('f'),vertexColors:true,roughness:.98}),m:new THREE.MeshStandardMaterial({map:makeTerrainTexture('m'),vertexColors:true,roughness:.93})};
const HX={},OG=new THREE.CylinderGeometry(.82,.82,.04,24),CG=new THREE.OctahedronGeometry(.22),TG=new THREE.ConeGeometry(.2,.5,7),TG2=new THREE.ConeGeometry(.14,.4,7),MG=new THREE.ConeGeometry(.43,.62,6),MS=new THREE.ConeGeometry(.16,.22,6),
TM=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.85}),FM=new THREE.MeshStandardMaterial({color:0x2d6638,flatShading:true}),SM=new THREE.MeshStandardMaterial({color:0xf4f7fa,flatShading:true}),RM=new THREE.MeshStandardMaterial({color:0x9a9fa9,flatShading:true});
[OG,CG,TG,TG2,MG,MS].forEach(g=>g.userData.keep=1);
function hexG(ty){if(!HX[ty]){
 const h=H[ty],shape=new THREE.Shape(),radius=.985,bevel=.035;
 for(let i=0;i<6;i++){const a=i*Math.PI/3+Math.PI/6,x=Math.cos(a)*radius,z=Math.sin(a)*radius;if(i===0)shape.moveTo(x,z);else shape.lineTo(x,z)}shape.closePath();
 const g=new THREE.ExtrudeGeometry(shape,{depth:Math.max(.08,h-2*bevel),bevelEnabled:true,bevelSegments:3,steps:1,bevelSize:.035,bevelThickness:bevel,curveSegments:2});
 g.rotateX(-Math.PI/2);g.translate(0,bevel,0);
 const n=g.attributes.normal,col=[];for(let i=0;i<n.count;i++){const y=n.getY(i),c=y>.55?1:y<-.55?.42:.72;col.push(c,c*.94,c*.88)}
 g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.userData.keep=1;HX[ty]=g
 }return HX[ty]}

function makeMountainGeometry(){
 const positions=[],colors=[];let seed=82463;
 const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
 const palette=[0x707d80,0x879492,0x9da9a3,0xb8b9ae,0xc9c8bb,0x898477,0xb0aea2];
 const light=new THREE.Vector3(-.45,.86,.28).normalize();
 const tri=(a,b,c,altitude,ox=0,oz=0)=>{
  let A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),C=new THREE.Vector3(...c);
  let normal=B.clone().sub(A).cross(C.clone().sub(A)).normalize();
  const center=new THREE.Vector3((A.x+B.x+C.x)/3,0,(A.z+B.z+C.z)/3);
  if(normal.x*(center.x-ox)+normal.z*(center.z-oz)<0){
   const swap=b;b=c;c=swap;B=new THREE.Vector3(...b);C=new THREE.Vector3(...c);
   normal=B.clone().sub(A).cross(C.clone().sub(A)).normalize();
  }
  const tone=palette[Math.min(palette.length-1,Math.max(0,Math.floor(altitude*palette.length)))];
  const col=new THREE.Color(tone);
  const shade=.78+Math.max(0,normal.dot(light))*.22+(rnd()-.5)*.13;
  col.multiplyScalar(shade);
  for(const v of [a,b,c]){positions.push(v[0],v[1],v[2]);colors.push(col.r,col.g,col.b)}
 };
 const peak=(cx,cz,r,h,sides,phase)=>{
  const rings=[];
  const levels=[{y:0,rad:1},{y:h*.25,rad:.83},{y:h*.62,rad:.52},{y:h*.84,rad:.24}];
  for(let k=0;k<levels.length;k++){
   const L=levels[k],ring=[];
   for(let i=0;i<sides;i++){
    const a=phase+i*Math.PI*2/sides+(rnd()-.5)*.16;
    const rr=r*L.rad*(.82+rnd()*.34);
    const drift=(k===0?0:(rnd()-.5)*r*.15);
    ring.push([cx+Math.cos(a)*rr+drift,L.y+(rnd()-.5)*h*.035,cz+Math.sin(a)*rr-drift]);
   }
   rings.push(ring);
  }
  for(let k=0;k<rings.length-1;k++){
   const low=rings[k],high=rings[k+1],alt=.15+k*.23;
   for(let i=0;i<sides;i++){
    const n=(i+1)%sides;
    if(rnd()>.5){tri(low[i],low[n],high[i],alt,cx,cz);tri(low[n],high[n],high[i],alt+.05,cx,cz)}
    else{tri(low[i],low[n],high[n],alt,cx,cz);tri(low[i],high[n],high[i],alt+.04,cx,cz)}
   }
  }
  const top=[cx+(rnd()-.5)*r*.12,h,cz+(rnd()-.5)*r*.12],last=rings[rings.length-1];
  for(let i=0;i<sides;i++)tri(last[i],last[(i+1)%sides],top,.78+rnd()*.2,cx,cz);
 };
 peak(-.03,.02,.66,.91,9,.18);
 peak(-.36,.22,.40,.62,8,.62);
 peak(.36,-.23,.37,.57,8,.32);
 peak(.20,.38,.27,.38,7,.12);
 for(let i=0;i<7;i++){
  const a=i*Math.PI*2/7,r=.58+rnd()*.06;
  peak(Math.cos(a)*r,Math.sin(a)*r,.13+rnd()*.05,.12+rnd()*.13,6,rnd()*2);
 }
 const g=new THREE.BufferGeometry();
 g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
 g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
 g.computeVertexNormals();g.computeBoundingSphere();g.userData.keep=1;return g;
}

function buildMap(){mines=[];const by={g:[],f:[],m:[]},cl=new THREE.Color(),mx=new THREE.Matrix4(),tr=[],mt=[];
 for(const t of tiles.values()){by[t.ty].push(t);
  const ov=new THREE.Mesh(OG,mats.se);ov.position.copy(pos(t.q,t.r,H[t.ty]+.03));ov.visible=false;ov.raycast=()=>{};ov.matrixAutoUpdate=false;ov.updateMatrix();world.add(ov);t.ov=ov;
  if(t.mine)makeMine(t);
  if(t.ty=='f')for(let i=0;i<3;i++)tr.push(pos(t.q,t.r,H.f+.22).add(new THREE.Vector3((i-1)*.35,0,(i%2)*.3-.15)));
  if(t.ty=='m')mt.push(pos(t.q,t.r,H.m+.025))}
 for(const ty in by){const L=by[ty],im=new THREE.InstancedMesh(hexG(ty),terrainMaterials[ty],L.length);im.frustumCulled=false;im.receiveShadow=true;im.castShadow=ty=='m';
  L.forEach((t,i)=>{mx.makeTranslation(...pos(t.q,t.r).toArray());im.setMatrixAt(i,mx);t.base=cl.setHex(C[ty]).offsetHSL(0,0,(Math.random()-.5)*.05).clone();t.im=im;t.ii=i;im.setColorAt(i,t.base)});im.userData.tl=L;world.add(im)}
 const inst=(g,m,P,y)=>{if(!P.length)return;const im=new THREE.InstancedMesh(g,m,P.length);im.frustumCulled=false;im.castShadow=true;im.raycast=()=>{};P.forEach((p,i)=>{mx.makeTranslation(p.x,p.y+(y||0),p.z);im.setMatrixAt(i,mx)});world.add(im)};
 inst(new THREE.CylinderGeometry(.065,.095,.48,9),new THREE.MeshStandardMaterial({color:0x765438,roughness:1}),tr,-.08);inst(new THREE.IcosahedronGeometry(.31,1),new THREE.MeshStandardMaterial({color:0x477c3e,roughness:1}),tr,.30);inst(new THREE.IcosahedronGeometry(.255,1),new THREE.MeshStandardMaterial({color:0x68a54a,roughness:1}),tr,.53);inst(new THREE.IcosahedronGeometry(.19,1),new THREE.MeshStandardMaterial({color:0x8abe58,roughness:1}),tr,.72);const rockMaterial=new THREE.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:.98,metalness:0});
 const mountainGeometry=makeMountainGeometry();mountainGeometry.scale(1.14,1.60,1.14);inst(mountainGeometry,rockMaterial,mt);
 const isl=new THREE.Mesh(new THREE.CylinderGeometry(1.732*R+1.4,1.732*R+1.7,.5,6),new THREE.MeshStandardMaterial({color:0x82ad4d,roughness:1}));isl.rotation.y=Math.PI/6;isl.position.y=-.2;isl.receiveShadow=true;isl.matrixAutoUpdate=false;isl.updateMatrix();world.add(isl)}
function merge(parts,o,u){const by=new Map();for(const[g,m,x]of parts){const c=g.clone().applyMatrix4(x);g.dispose();if(!by.has(m))by.set(m,[]);by.get(m).push(c)}
 for(const[m,gs]of by){const P=[],N=[],I=[];let off=0;for(const g of gs){P.push(...g.attributes.position.array);N.push(...g.attributes.normal.array);const ix=g.index.array;for(let i=0;i<ix.length;i++)I.push(ix[i]+off);off+=g.attributes.position.count;g.dispose()}
  const B=new THREE.BufferGeometry();B.setAttribute('position',new THREE.Float32BufferAttribute(P,3));B.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));B.setIndex(I);const e=new THREE.Mesh(B,m);e.castShadow=true;e.userData.u=u;o.add(e)}sh=3}
const _B=(w,h,d)=>new THREE.BoxGeometry(w,h,d),_Y=(a,b,h,n=18)=>new THREE.CylinderGeometry(a,b,h,n),_S=(r,pc)=>new THREE.SphereGeometry(r,24,16,0,6.283,0,pc||3.1416),_C=(r,h,n=16)=>new THREE.ConeGeometry(r,h,n);
const ARCHER_CLOTH=new THREE.MeshStandardMaterial({color:0x526f48,roughness:.92});
const ARCHER_LEATHER=new THREE.MeshStandardMaterial({color:0x765034,roughness:.9});
const MODELS={
 S:({add,m,sk,st,wd,dk,gd})=>{
  // Foot soldier: plated boots, chain sleeves, breastplate, closed helmet, shield and sword.
  [-1,1].forEach(side=>{
   add(_B(.13,.12,.17),dk,.12,side*.115,.035);
   add(_Y(.065,.075,.25,10),m,.29,side*.115,0,side*.05);
   add(_S(.075),st,.49,side*.235,.015,0,1,1,.88);
   add(_Y(.052,.06,.23,10),st,.57,side*.255,.035,side*.34);
   add(_B(.075,.09,.10),dk,.43,side*.27,.10);
  });
  add(_Y(.16,.19,.34,12),m,.53,0,0);
  add(_B(.29,.31,.075),st,.59,0,.145,-.025);
  add(_B(.24,.035,.025),gd,.70,0,.188);
  add(_B(.23,.025,.025),gd,.47,0,.188);
  add(_B(.035,.22,.022),gd,.59,0,.188);
  add(_S(.055),gd,.59,0,.207);
  add(_Y(.085,.09,.13,12),sk,.78,0,0);
  add(_S(.105),sk,.91,0,.015);
  add(_Y(.145,.16,.065,12),gd,.96,0,0);
  add(_S(.145,1.48),st,1.035,0,0);
  add(_B(.22,.055,.10),st,1.00,0,.115);
  add(_B(.12,.045,.022),dk,.91,0,.12);
  add(_C(.035,.22,8),gd,1.17,0,-.01);
  add(_B(.32,.38,.065),m,.49,-.245,.19,-.03);
  add(_B(.27,.32,.026),gd,.49,-.245,.231,-.03);
  add(_C(.12,.18,5),gd,.30,-.245,.245,Math.PI);
  add(_B(.045,.17,.035),dk,.49,-.245,.252);
  add(_B(.035,.37,.035),st,.82,.30,.08,-.25);
  add(_C(.045,.22,4),st,1.105,.345,.145,0,1,1,1,.10);
  add(_B(.16,.035,.05),gd,.69,.30,.08,-.25);
  add(_B(.045,.12,.04),wd,.60,.30,.08,-.25);
  add(_S(.035),gd,.54,.30,.08);
 },
 A:({add,m,sk,st,wd,dk,gd})=>{
  // Archer: hood and mantle, leather chest gear, visible bow, quiver and arrows.
  [-1,1].forEach(side=>{
   add(_B(.12,.12,.15),dk,.12,side*.105,.015);
   add(_Y(.06,.07,.24,10),ARCHER_LEATHER,.29,side*.11,0);
   add(_Y(.05,.055,.24,10),m,.55,side*.235,0,side*.18);
   add(_S(.06),sk,.48,side*.26,.055);
  });
  add(_C(.23,.48,8),ARCHER_CLOTH,.48,0,-.045,Math.PI);
  add(_Y(.145,.16,.34,10),ARCHER_LEATHER,.53,0,.035);
  add(_B(.23,.23,.055),m,.58,0,.145);
  add(_B(.045,.27,.025),wd,.57,.04,.18,-.08);
  add(_B(.035,.16,.025),gd,.56,0,.19);
  add(_Y(.085,.085,.12,12),sk,.78,0,.015);
  add(_S(.105),sk,.91,0,.025);
  add(_S(.14,1.65),ARCHER_CLOTH,.99,0,-.015);
  add(_C(.10,.16,8),ARCHER_CLOTH,1.08,0,-.01,Math.PI);
  add(_B(.15,.07,.08),ARCHER_LEATHER,.39,-.18,-.18,-.16);
  add(new THREE.TorusGeometry(.27,.022,8,24,Math.PI*1.16),wd,.70,.31,.04,-1.5708,1,1,1,.10);
  add(_Y(.009,.009,.72,5),dk,.70,.31,.04,1.5708);
  add(_B(.035,.32,.035),ARCHER_LEATHER,.70,-.24,-.16,-.05);
  add(_B(.045,.045,.045),gd,.52,-.24,-.16);
  for(let i=0;i<3;i++){
   add(_B(.018,.30,.018),st,.77+i*.035,-.24+i*.025,-.16,.08);
   add(_C(.025,.07,5),st,.96+i*.035,-.24+i*.025,-.16,.08);
  }
  add(_B(.025,.31,.025),wd,.80,-.19,-.20,-.08);
  add(_B(.025,.31,.025),wd,.80,-.14,-.20,-.08);
  add(_B(.025,.31,.025),wd,.80,-.09,-.20,-.08);
 },
 K:({add,m,sk,st,wd,hs,dk,gd})=>{
  // Mounted knight: sculpted horse, layered saddle, armored rider, shield and lance.
  add(_S(.29),hs,.56,-.02,0,0,1.32,.88,.82);
  add(_S(.20),hs,.61,.31,0,0,1.12,1.12,.96);
  add(_Y(.11,.15,.40,12),hs,.82,.43,0,-.58);
  add(_S(.14),hs,.98,.59,0,0,1.18,.92,.84);
  add(_B(.13,.11,.17),hs,.91,.70,0,-.25);
  add(_S(.09),dk,.91,.77,.04);
  add(_C(.045,.12,6),hs,1.12,.56,.075,.18);
  add(_C(.045,.12,6),hs,1.12,.56,-.075,-.18);
  add(_B(.06,.06,.04),dk,.98,.70,.10);
  add(_S(.018),dk,.99,.72,.115);
  add(_B(.27,.055,.34),dk,.78,-.02,0);
  add(_B(.48,.28,.025),m,.47,-.02,.205);
  add(_B(.50,.035,.035),gd,.31,-.02,.22);
  add(_B(.50,.035,.035),gd,.63,-.02,.22);
  add(_B(.06,.25,.16),st,.85,-.02,0);
  [-1,1].forEach(side=>{
   add(_B(.20,.28,.035),m,.94,-.02,side*.19,-.08);
   add(_B(.055,.24,.08),st,.77,.06,side*.18,side*.14);
   add(_B(.11,.12,.09),dk,.70,.08,side*.18);
  });
  add(_B(.17,.22,.20),dk,.89,-.15,0);
  add(_B(.16,.23,.12),m,1.08,-.16,0);
  add(_Y(.13,.16,.36,12),st,1.20,-.16,0);
  add(_B(.28,.30,.07),st,1.22,-.16,.115,-.04);
  add(_B(.23,.035,.025),gd,1.37,-.16,.16);
  add(_B(.23,.025,.025),gd,1.08,-.16,.16);
  add(_S(.075),st,1.42,-.16,0);
  add(_Y(.09,.10,.12,12),sk,1.43,-.16,.005);
  add(_S(.105),sk,1.55,-.16,.015);
  add(_Y(.14,.16,.065,12),gd,1.59,-.16,0);
  add(_S(.14,1.45),st,1.68,-.16,0);
  add(_C(.04,.20,8),gd,1.82,-.16,0);
  add(_B(.22,.27,.06),m,1.20,-.36,.13,-.12);
  add(_B(.20,.025,.025),gd,1.20,-.36,.17,-.12);
  add(_B(.035,.38,.035),st,1.40,.12,.16,-.12);
  add(_C(.04,.20,5),st,1.60,.16,.19,-.12);
  add(_B(.16,.06,.02),gd,1.22,.12,.16,-.12);
  add(new THREE.TorusGeometry(.13,.018,8,18),wd,.80,-.02,.25);
 }
};
let bk=1,shopUnlockAt=performance.now()+2200;
function deploy(){if(onlineMode)return;let n=0;for(const t of['K','A','S'])for(let i=SV.res[t]||0;i>0&&n<5;i--){if(!spawn(0,t,1))return;n++;const g=units[units.length-1];g.res=1;g.done=g.moved=false;shade(g)}}
const T0=(q,r)=>tiles.get(K(q,r)),hgt=(q,r)=>H[T0(q,r).ty];
const unitAt=(q,r)=>units.find(u=>u.q==q&&u.r==r),castleAt=(q,r)=>castles.find(c=>c.q==q&&c.r==r);
const free=(q,r,u=null)=>{const t=T0(q,r);return t&&t.ty!='m'&&(!t.mine||u&&u.t==='K')&&!unitAt(q,r)&&!castleAt(q,r)};
const PLAYER_SIDE=0,TEAM_COLORS=[0x256fe8,0xb83a32],TC=TEAM_COLORS.map(c=>new THREE.Color(c));
function tint(t){if(!t.im)return;const c=t.base.clone();if(t.own!=null)c.lerp(TC[t.own],.5);t.im.setColorAt(t.ii,c);t.im.instanceColor.needsUpdate=true}
function pct(s){let n=0,a=0;for(const t of tiles.values())if(t.ty!='m'){a++;if(t.own===s)n++}return Math.round(n/a*100)}
function claim(s,q,r,k,captureMine=false){for(const t of tiles.values()){const onThisMine=captureMine&&t.mine&&t.q===q&&t.r===r;if(t.ty!='m'&&(!t.mine||onThisMine)&&dist(t,{q,r})<=k&&t.own!==s){t.own=s;if(t.mine)t.mineOwner=s;tint(t);if(t.mine)paint(t)}}
 if(!over&&units.length&&pct(s)>=70){over=true;finish(s==0)}}
const inc=s=>{let m=0,n=0;for(const t of tiles.values()){if(t.own===s)n++;if(t.mineOwner===s)m++}return 3+8*m+(n/6|0)};
const dmg=(a,f,v=a.trav||0)=>Math.max(1,a.atk+(a.ch&&v>=2?a.ch:0)-(T0(f.q,f.r).ty=='f'?2:0));
const foes=s=>[...units.filter(x=>x.s!=s),...castles.filter(c=>c.s!=s)];
const tg=(u,q,r)=>foes(u.s).filter(f=>dist({q,r},f)<=u.rg);
const msg=t=>$('msg').textContent=t;
function showMinePreview(tile){const panel=$('minePreview');if(!panel)return;const owner=tile.mineOwner==null?'محايد':tile.mineOwner===0?'تحت سيطرتك':'تحت سيطرة العدو';$('minePreviewOwner').textContent=owner;$('minePreviewIncome').textContent=tile.mineOwner===0?'+8 ذهب كل دور':tile.mineOwner===1?'+8 ذهب للعدو كل دور':'+45 ذهب عند احتلاله · +8 كل دور';$('minePreviewTitle').textContent='منجم الذهب';panel.hidden=false}
$('minePreviewClose').onclick=()=>$('minePreview').hidden=true;
const tw=(ms,f)=>new Promise(res=>{const t0=performance.now();(function s(n){const k=Math.min(1,(n-t0)/ms),ease=k*k*(3-2*k);sh=2;f(ease);k<1?requestAnimationFrame(s):res()})(t0)});

function gen(){
 if(onlineBoardOverride){const remote=new Map();for(const cell of onlineBoardOverride)remote.set(K(cell.q,cell.r),{q:cell.q,r:cell.r,ty:cell.type,mine:!!cell.mine,own:cell.owner==null?null:cell.owner,mineOwner:cell.mineOwner==null?null:cell.mineOwner});return remote}
 for(;;){const t=new Map();
 for(let q=-R;q<=R;q++)for(let r=-R;r<=R;r++){if(Math.abs(q+r)>R||t.has(K(q,r)))continue;const x=Math.random(),ty=x<.09?'m':x<.27?'f':'g';
  t.set(K(q,r),{q,r,ty});t.set(K(-q,-r),{q:-q,r:-r,ty})}
 for(const v of t.values()){const a={q:1-R,r:R-2},b={q:R-1,r:2-R};if(dist(v,a)<=1||dist(v,b)<=1)v.ty='g'}
 for(const[q,r]of[[0,0],[-2,1],[2,-1],[-1,3],[1,-3],...(R>5?[[-4,2],[4,-2],[-2,4],[2,-4],[-3,-1],[3,1]]:[]),...(R>7?[[-5,3],[5,-3],[-3,6],[3,-6],[-4,-2],[4,2],[-1,-5],[1,5]]:[])]){const v=t.get(K(q,r));v.ty='g';v.mine=true}
 const seen=new Set([K(1-R,R-2)]),qu=[[1-R,R-2]];
 while(qu.length){const[a,b]=qu.shift();for(const[x,y]of D){const k=K(a+x,b+y),v=t.get(k);if(v&&v.ty!='m'&&!seen.has(k)){seen.add(k);qu.push([a+x,b+y])}}}
 if(seen.has(K(R-1,2-R)))return t}}

const paint=t=>{const color=t.mineOwner==null?0xffc83d:t.mineOwner===0?0x5fb0ff:0xff6a50;if(t.cry){t.cry.material.color.setHex(color);t.cry.material.emissive.setHex(t.mineOwner==null?0x4a2b00:0x172b43)}if(t.mineRing){t.mineRing.material.color.setHex(color);t.mineRing.material.emissive.setHex(color)}if(t.mineFlag)t.mineFlag.material.color.setHex(color)};
function makeMine(t){
 const group=new THREE.Group(),stone=new THREE.MeshStandardMaterial({color:0x737b80,roughness:.94}),stoneLight=new THREE.MeshStandardMaterial({color:0xaeb5b4,roughness:.9}),wood=new THREE.MeshStandardMaterial({color:0x62452b,roughness:.95}),dark=new THREE.MeshStandardMaterial({color:0x20262b,roughness:1}),gold=new THREE.MeshStandardMaterial({color:0xf2bd35,metalness:.48,roughness:.27,emissive:0x4b2c00}),bannerMat=new THREE.MeshStandardMaterial({color:0xf2bd35,side:THREE.DoubleSide,roughness:.8});
 const add=(geometry,material,x,y,z,rx=0,ry=0,rz=0)=>{const mesh=new THREE.Mesh(geometry,material);mesh.position.set(x,y,z);mesh.rotation.set(rx,ry,rz);mesh.castShadow=true;mesh.receiveShadow=true;mesh.userData={q:t.q,r:t.r,mine:true};group.add(mesh);return mesh};
 add(new THREE.CylinderGeometry(.43,.48,.075,24),stone,0,.045,0);
 const ring=add(new THREE.TorusGeometry(.46,.035,9,28),new THREE.MeshStandardMaterial({color:0xffc83d,emissive:0x5a3700,roughness:.3}),0,.095,0,Math.PI/2);
 add(new THREE.BoxGeometry(.48,.43,.13),dark,0,.27,.25);
 add(new THREE.BoxGeometry(.13,.47,.19),stoneLight,-.25,.25,.23);add(new THREE.BoxGeometry(.13,.47,.19),stoneLight,.25,.25,.23);
 add(new THREE.BoxGeometry(.58,.12,.20),stone,0,.49,.23);
 add(new THREE.TorusGeometry(.19,.055,10,22,Math.PI),stoneLight,0,.42,.32);
 add(new THREE.BoxGeometry(.055,.54,.055),wood,-.31,.30,.23);add(new THREE.BoxGeometry(.055,.54,.055),wood,.31,.30,.23);add(new THREE.BoxGeometry(.70,.06,.065),wood,0,.58,.23);
 add(new THREE.BoxGeometry(.36,.035,.16),wood,0,.12,.40);
 const crystal=add(new THREE.OctahedronGeometry(.14,1),gold,-.13,.28,-.14);crystal.scale.set(.8,1.35,.8);
 const crystal2=add(new THREE.OctahedronGeometry(.105,1),gold,.12,.20,-.13);crystal2.scale.set(.85,1.25,.85);
 add(new THREE.DodecahedronGeometry(.12,0),stone,-.36,.14,-.12).scale.set(1,.7,.8);add(new THREE.DodecahedronGeometry(.13,0),stoneLight,.35,.13,-.08).scale.set(1,.65,.9);
 add(new THREE.CylinderGeometry(.018,.022,.55,8),wood,.43,.72,-.16);
 const flag=add(new THREE.PlaneGeometry(.27,.18),bannerMat,.56,.88,-.16,0,0,-.04);flag.geometry=flag.geometry; 
 group.position.copy(pos(t.q,t.r,H.g));group.scale.setScalar(.92);group.userData={q:t.q,r:t.r,mine:true};group.traverse(o=>{if(o.isMesh){o.userData.q=t.q;o.userData.r=t.r;o.userData.mine=true}});world.add(group);
 t.mineModel=group;t.mineRing=ring;t.mineFlag=flag;t.cry=crystal;t.mineOwner=null;mines.push(t);paint(t)
}

function mkBar(y){const g=new THREE.Group(),b=new THREE.Mesh(new THREE.PlaneGeometry(.66,.1),new THREE.MeshBasicMaterial({color:0x111111,depthTest:false})),
 f=new THREE.Mesh(new THREE.PlaneGeometry(.6,.06),new THREE.MeshBasicMaterial({color:0x5be37d,depthTest:false}));
 f.position.z=.001;b.renderOrder=10;f.renderOrder=11;g.add(b,f);g.position.y=y;g.userData.f=f;return g}
function setBar(x){const f=x.bar.userData.f,k=Math.max(.001,x.hp/x.mx);f.scale.x=k;f.position.x=-.3*(1-k)}
function shade(u){const h=u.s===0&&!u.done?0x1c3558:0;u.o.traverse(e=>{if(!e.isMesh||!e.material)return;const list=Array.isArray(e.material)?e.material:[e.material];for(const m of list)if(m&&m.emissive)m.emissive.setHex(h)})}

function makeHorseRig(root,side){
 const coat=new THREE.MeshStandardMaterial({color:side===PLAYER_SIDE?0xa78a69:0x75462f,roughness:.82}),hoof=new THREE.MeshStandardMaterial({color:0x282b30,roughness:.8});
 const rig=new THREE.Group(),legs=[];
 [[.28,.13],[.28,-.13],[-.29,.13],[-.29,-.13]].forEach(([x,z],i)=>{
  const pivot=new THREE.Group();pivot.position.set(x,.39,z);
  const upper=new THREE.Mesh(new THREE.CylinderGeometry(.047,.055,.18,14),coat);upper.position.y=-.09;upper.castShadow=true;pivot.add(upper);const upperJoint=new THREE.Mesh(new THREE.SphereGeometry(.052,14,10),coat);upperJoint.position.y=-.18;upperJoint.castShadow=true;pivot.add(upperJoint);
  const knee=new THREE.Group();knee.position.y=-.18;
  const lower=new THREE.Mesh(new THREE.CylinderGeometry(.026,.038,.13,12),coat);lower.position.y=-.065;lower.castShadow=true;knee.add(lower);const kneeJoint=new THREE.Mesh(new THREE.SphereGeometry(.033,12,8),coat);kneeJoint.position.y=-.13;knee.add(kneeJoint);
  const foot=new THREE.Mesh(new THREE.BoxGeometry(.085,.055,.095),hoof);foot.position.set(.02,-.15,0);foot.castShadow=true;knee.add(foot);
  pivot.add(knee);pivot.userData.knee=knee;rig.add(pivot);legs.push(pivot);
 });
 const tail=new THREE.Group();tail.position.set(-.40,.61,0);const tailMesh=new THREE.Mesh(new THREE.ConeGeometry(.055,.34,14),coat);tailMesh.rotation.z=Math.PI/2;tailMesh.position.x=-.14;tail.add(tailMesh);rig.add(tail);
 const mane=new THREE.Mesh(new THREE.ConeGeometry(.075,.25,12),coat);mane.position.set(.14,.85,0);mane.rotation.z=-.55;rig.add(mane);
 const bridle=new THREE.Mesh(new THREE.TorusGeometry(.13,.018,9,20,Math.PI),new THREE.MeshStandardMaterial({color:0x34251d,roughness:.7}));bridle.position.set(.36,.83,0);bridle.rotation.y=Math.PI/2;rig.add(bridle);
 root.add(rig);return{root:rig,legs,tail,walking:false,walkMix:0,phase:Math.random()*6.28};
}
function buildVillage(){
 for(const old of villageGroups){world.remove(old);disposeFallback(old)}
 villageGroups=[];
 const avoid=castles.map(c=>({q:c.q,r:c.r}));
 const candidates=[...tiles.values()].filter(t=>t.ty==='g'&&!t.mine&&dist(t,avoid[0])>2&&dist(t,avoid[1])>2&&dist(t,{q:0,r:0})>1);
 candidates.sort((a,b)=>((a.q*19+a.r*31)%37)-((b.q*19+b.r*31)%37));
 const chosen=[];for(const t of candidates){if(chosen.every(p=>dist(p,t)>1)){chosen.push(t);if(chosen.length>=6)break}}
 chosen.forEach((t,i)=>{
  if(REAL_ASSETS.models.village&&(i===0||i===3)){
   const settlement=makeImportedProp(REAL_ASSETS.models.village,2.05,0xb87942);
   settlement.position.copy(pos(t.q,t.r,H.g+.01));settlement.rotation.y=(i%3)*.65;
   settlement.traverse(e=>{if(e.isMesh)e.raycast=()=>{}});
   world.add(settlement);villageGroups.push(settlement);return;
  }
  const group=new THREE.Group(),wall=new THREE.MeshStandardMaterial({color:[0xd2c3a5,0xc7b99b,0xd9cdb4][i%3],roughness:.98}),roof=new THREE.MeshStandardMaterial({color:[0x795b46,0x885d43,0x6d4938][i%3],roughness:.98}),wood=new THREE.MeshStandardMaterial({color:0x51402f,roughness:1}),stone=new THREE.MeshStandardMaterial({color:0x777468,roughness:1}),dark=new THREE.MeshStandardMaterial({color:0x332e27,roughness:1});
  const add=(g,m,x,y,z,rz=0)=>{const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.rotation.z=rz;o.castShadow=true;o.receiveShadow=true;o.raycast=()=>{};group.add(o)};
  add(new THREE.BoxGeometry(.78,.12,.68),stone,0,.07,0);
  add(new THREE.BoxGeometry(.64,.48,.54),wall,0,.34,0);
  add(new THREE.BoxGeometry(.38,.07,.66),roof,-.16,.64,0,-.64);add(new THREE.BoxGeometry(.38,.07,.66),roof,.16,.64,0,.64);
  add(new THREE.BoxGeometry(.055,.43,.035),wood,-.28,.35,.28);add(new THREE.BoxGeometry(.055,.43,.035),wood,.28,.35,.28);
  add(new THREE.BoxGeometry(.16,.25,.025),dark,0,.23,.285);
  add(new THREE.BoxGeometry(.12,.12,.035),new THREE.MeshStandardMaterial({color:0x7fa8ad,metalness:.05,roughness:.38}),-.20,.42,.282);
  add(new THREE.BoxGeometry(.12,.12,.035),new THREE.MeshStandardMaterial({color:0x7fa8ad,metalness:.05,roughness:.38}),.20,.42,.282);
  add(new THREE.CylinderGeometry(.055,.07,.3,7),stone,.20,.77,-.12);
  group.position.copy(pos(t.q,t.r,H.g+.01));group.scale.setScalar(.68);group.rotation.y=(i%3)*.65;world.add(group);villageGroups.push(group);
 });
}
function mkUnit(s,t,q,r){
 const u=Object.assign({t,s,q,r,mx:T[t].hp,moved:true,done:true,lv:1,trav:0},T[t],s&&diff==2?{atk:T[t].atk+1}:{}),o=u.o=new THREE.Group();
 const visual=new THREE.Group(),m=new THREE.MeshStandardMaterial({color:s===PLAYER_SIDE?TEAM_COLORS[0]:TEAM_COLORS[1],roughness:.46,metalness:.08}),sk=new THREE.MeshStandardMaterial({color:0xf2d6b5,roughness:.7});
 const parts=[],dk=new THREE.MeshStandardMaterial({color:0x292b30,roughness:.72}),gd=new THREE.MeshStandardMaterial({color:0xd8b34f,metalness:.52,roughness:.3});
 const add=(g,mt,y,x=0,z=0,rz=0,sx=1,sy=1,sz=1,ry=0)=>{parts.push([g,mt,new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(0,ry,rz)),new THREE.Vector3(sx,sy,sz))])};
 const st=new THREE.MeshStandardMaterial({color:0xc1cbd1,metalness:.48,roughness:.31}),wd=new THREE.MeshStandardMaterial({color:0x76502f,roughness:.88}),hs=new THREE.MeshStandardMaterial({color:s?0x75452f:0xb99569,roughness:.78});
 add(new THREE.CylinderGeometry(.42,.42,.06,20),m,.03);MODELS[t]({add,m,sk,st,wd,hs,dk,gd});
 merge(parts,visual,u);if(t==='K')u.horseRig=makeHorseRig(visual,s);
 addUnitTouchControls(u,visual);
 u.visualRoot=visual;u.modelParts=[];u.ownedMaterials=[];o.add(visual);
 u.animPhase=Math.random()*6.28;u.bar=mkBar(t==='K'?2.05:1.55);o.add(u.bar);setBar(u);
 o.position.copy(pos(q,r,hgt(q,r)));world.add(o);shade(u);
 if(REAL_ASSETS.ready)applyRealUnitVisual(u);
 return u
}
function markModelResources(gltf){
 gltf.scene.traverse(e=>{
  if(e.geometry){e.geometry.userData.keep=true;REAL_ASSETS.geometries.add(e.geometry)}
  if(e.material){const list=Array.isArray(e.material)?e.material:[e.material];for(const m of list){m.userData.keep=true;REAL_ASSETS.materials.add(m)}}
 });
}
function fitImportedModel(root,targetHeight,offsetY=0,offsetZ=0){
 root.updateMatrixWorld(true);
 const box=new THREE.Box3().setFromObject(root),size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3());
 const scale=targetHeight/Math.max(.001,size.y);
 root.scale.setScalar(scale);root.position.set(-center.x*scale,-box.min.y*scale+offsetY,-center.z*scale+offsetZ);
 root.rotation.y=Math.PI;root.updateMatrixWorld(true);
}
function addImportedPart(unit,gltf,targetHeight,parent,kind,offsetY=0,offsetZ=0){
 const root=window.KM_SkeletonUtils.clone(gltf.scene);fitImportedModel(root,targetHeight,offsetY,offsetZ);
 root.traverse(e=>{
  if(!e.isMesh)return;e.castShadow=true;e.receiveShadow=true;e.userData.u=unit;
  if(e.material){const cloneOne=m=>{const c=m.clone();c.userData.keep=true;if(kind==='cavalry'&&unit.s===PLAYER_SIDE&&c.color){const v=c.color;if(v.r>.65&&v.r>v.g*1.38&&v.g<.65&&v.r>v.b*1.5)c.color.setHex(TEAM_COLORS[PLAYER_SIDE])}unit.ownedMaterials.push(c);return c};e.material=Array.isArray(e.material)?e.material.map(cloneOne):cloneOne(e.material)}
 });
 parent.add(root);const part={root,kind,mixer:null,clips:gltf.animations||[],current:null};
 if(part.clips.length)part.mixer=new THREE.AnimationMixer(root);
 unit.modelParts.push(part);return part;
}
function playPart(part,type){
 if(!part||!part.mixer||!part.clips.length)return;
 const rx=type==='idle'?/idle/i:type==='walk'?/walk|run|gallop/i:type==='attack'?/swordattack|attack|kick|headbutt/i:/death/i;
 let clip=part.clips.find(c=>rx.test(c.name));
 if(!clip&&type==='attack')clip=part.clips.find(c=>/run/i.test(c.name));
 if(!clip)return;const next=part.mixer.clipAction(clip);if(part.current===next)return;
 next.reset();next.enabled=true;next.setEffectiveTimeScale(1);next.setEffectiveWeight(1);
 next.setLoop(type==='death'?THREE.LoopOnce:THREE.LoopRepeat,type==='death'?1:Infinity);next.clampWhenFinished=type==='death';next.fadeIn(.14).play();
 if(part.current)part.current.fadeOut(.12);part.current=next;
}
function unitAnimation(unit,type){if(!unit||!unit.modelParts)return;for(const p of unit.modelParts)playPart(p,p.kind==='horse'&&type==='attack'?'idle':type)}
function addUnitTouchControls(unit,visual){
 const hitPad=new THREE.Mesh(
  new THREE.CylinderGeometry(.58,.58,.15,24),
  new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0,depthWrite:false,colorWrite:false})
 );
 hitPad.position.y=.075;hitPad.userData.u=unit;visual.add(hitPad);
 const ring=new THREE.Mesh(
  new THREE.TorusGeometry(.52,.035,8,32),
  new THREE.MeshBasicMaterial({color:0xffdf83,transparent:true,opacity:.98,depthWrite:false,depthTest:false})
 );
 ring.rotation.x=Math.PI/2;ring.position.y=.16;ring.visible=!!(sel&&sel.u===unit);ring.renderOrder=20;ring.userData.u=unit;visual.add(ring);
 unit.touchTarget=hitPad;unit.selectRing=ring;
}
function disposeFallback(root){
 if(!root)return;root.traverse(e=>{
  if(e.geometry&&!e.geometry.userData.keep)e.geometry.dispose();
  if(e.material){const list=Array.isArray(e.material)?e.material:[e.material];for(const m of list)if(m&&!m.userData.keep)m.dispose()}
 });
}

function makeImportedProp(gltf,targetWidth,tintHex=null){
 const root=window.KM_SkeletonUtils.clone(gltf.scene);
 root.updateMatrixWorld(true);
 const box=new THREE.Box3().setFromObject(root),size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3());
 const scale=targetWidth/Math.max(.001,size.x,size.z);
 root.scale.setScalar(scale);
 root.position.set(-center.x*scale,-box.min.y*scale,-center.z*scale);
 root.rotation.y=Math.PI;
 root.traverse(e=>{
  if(!e.isMesh)return;
  e.castShadow=true;e.receiveShadow=true;
  if(e.material){
   const tintOne=m=>{
    const cloned=m.clone();
    cloned.userData.keep=false;
    if(tintHex!=null&&cloned.color){
     const c=cloned.color;
     if(c.b>c.r*1.25&&c.b>c.g*1.08)c.setHex(tintHex);
    }
    return cloned;
   };
   e.material=Array.isArray(e.material)?e.material.map(tintOne):tintOne(e.material);
  }
 });
 root.updateMatrixWorld(true);
 return root;
}
function applyRealCastleVisual(c){
 if(!c||!c.o||!REAL_ASSETS.models.castle)return false;
 if(c.visualRoot){c.o.remove(c.visualRoot);disposeFallback(c.visualRoot)}
 const root=makeImportedProp(REAL_ASSETS.models.castle,3.35,TEAM_COLORS[c.s]);
 root.traverse(e=>{if(e.isMesh)e.userData.u=c});
 c.visualRoot=root;c.o.add(root);return true;
}
async function loadCompressedModel(url){
 const response=await fetch(url,{cache:'force-cache'});
 if(!response.ok)throw new Error('Model request failed: '+response.status);
 if(typeof DecompressionStream==='undefined')throw new Error('Gzip decompression is not supported here');
 const compressed=await response.arrayBuffer();
 const stream=new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip'));
 const buffer=await new Response(stream).arrayBuffer();
 return window.KM_GLTF.parseAsync(buffer,'');
}

function applyRealUnitVisual(unit){
 if(!REAL_ASSETS.ready||!unit||!unit.o)return false;
 const needed=unit.t==='A'?['archer']:unit.t==='K'?['cavalry']:['knight'];
 if(needed.some(k=>!REAL_ASSETS.models[k]))return false;
 if(unit.visualRoot){unit.o.remove(unit.visualRoot);disposeFallback(unit.visualRoot)}
 unit.modelParts=[];unit.ownedMaterials=[];
 const visual=new THREE.Group(),base=new THREE.Mesh(new THREE.CylinderGeometry(.40,.40,.065,32),new THREE.MeshStandardMaterial({color:0x17212a,roughness:.8}));
 base.position.y=.032;base.userData.u=unit;visual.add(base);
 const rim=new THREE.Mesh(new THREE.TorusGeometry(.365,.024,8,36),new THREE.MeshStandardMaterial({color:TEAM_COLORS[unit.s],roughness:.52,metalness:.08}));
 rim.rotation.x=Math.PI/2;rim.position.y=.07;rim.userData.u=unit;visual.add(rim);
 if(unit.t==='S')addImportedPart(unit,REAL_ASSETS.models.knight,1.24,visual,'knight');
 else if(unit.t==='A')addImportedPart(unit,REAL_ASSETS.models.archer,1.28,visual,'archer');
 else addImportedPart(unit,REAL_ASSETS.models.cavalry,1.42,visual,'cavalry');
 addUnitTouchControls(unit,visual);
 unit.o.add(visual);unit.visualRoot=visual;unit.usesRealModels=true;unit.horseRig=null;
 unitAnimation(unit,'idle');shade(unit);return true
}
async function preloadRealModels(){
 if(!window.KM_GLTF||!window.KM_SkeletonUtils)return;
 const assets=[
  ['knight','assets/models/KnightCharacter.glb',false],
  ['archer','assets/models/Archer.glb',false],
  ['cavalry','assets/models/CavalryLight.glb.gz',true],
  ['castle','assets/models/RoyalFortress.glb.gz',true],
  ['village','assets/models/DesertVillage.glb.gz',true]
 ];
 const loaded=await Promise.allSettled(assets.map(([,url,gzip])=>gzip?loadCompressedModel(url):window.KM_GLTF.loadAsync(url)));
 for(let i=0;i<assets.length;i++){
  const key=assets[i][0],result=loaded[i];
  if(result.status==='fulfilled'){REAL_ASSETS.models[key]=result.value;markModelResources(result.value)}
  else console.warn('Could not load model',key,result.reason);
 }
 REAL_ASSETS.ready=Object.keys(REAL_ASSETS.models).length>0;
 let applied=0;for(const unit of units||[])if(applyRealUnitVisual(unit))applied++;
 for(const castle of castles||[])if(applyRealCastleVisual(castle))applied++;
 if(REAL_ASSETS.models.village&&world)buildVillage();
 if(applied)msg('تم تحميل مجسمات الجيش والقلعة والقرية');
 else if(!REAL_ASSETS.ready)msg('تعذر تحميل النماذج؛ تعمل النسخة البديلة');
}

function mkCastle(s,q,r){
 const c={isC:true,n:'Keep',s,q,r,hp:24,mx:24,atk:0,rg:0},o=c.o=new THREE.Group();
 const visual=new THREE.Group();
 const m=new THREE.MeshStandardMaterial({color:s===PLAYER_SIDE?TEAM_COLORS[0]:TEAM_COLORS[1],roughness:.5,metalness:.06}),st=new THREE.MeshStandardMaterial({color:0xb8b4aa,roughness:.8}),gd=new THREE.MeshStandardMaterial({color:0xd4af37,metalness:.5,roughness:.32});
 const add=(g,mt,x,y,z)=>{const e=new THREE.Mesh(g,mt);e.position.set(x,y,z);e.castShadow=true;e.userData.u=c;visual.add(e)};
 add(new THREE.BoxGeometry(.95,.5,.95),st,0,.25,0);for(let i=0;i<8;i++){const a=i*Math.PI/4;add(new THREE.BoxGeometry(.13,.1,.13),st,Math.cos(a)*.45,.55,Math.sin(a)*.45)}
 for(const[x,z]of[[-.38,-.38],[.38,-.38],[-.38,.38],[.38,.38]]){add(new THREE.CylinderGeometry(.16,.16,.9,8),st,x,.45,z);add(new THREE.ConeGeometry(.2,.3,8),m,x,1.05,z)}
 add(new THREE.BoxGeometry(.5,.8,.5),st,0,.6,0);add(new THREE.ConeGeometry(.42,.45,4),m,0,1.22,0);add(new THREE.BoxGeometry(.03,.5,.03),st,0,1.7,0);add(new THREE.BoxGeometry(.32,.18,.02),m,.17,1.82,0);add(new THREE.BoxGeometry(.26,.32,.05),new THREE.MeshStandardMaterial({color:0x2b2b30}),0,.16,.49);
 for(let i=0;i<8;i++){const a=i*Math.PI/4,x=Math.cos(a)*.53,z=Math.sin(a)*.53;add(new THREE.BoxGeometry(.12,.16,.15),st,x,.62,z)}
 for(const[x,z]of[[-.38,-.38],[.38,-.38],[-.38,.38],[.38,.38]]){add(new THREE.BoxGeometry(.035,.34,.035),new THREE.MeshStandardMaterial({color:0x777f8b,metalness:.45}),x,.5,z);add(new THREE.BoxGeometry(.20,.035,.20),gd,x,.91,z)}
 add(new THREE.BoxGeometry(.34,.045,.04),gd,0,.54,.49);add(new THREE.BoxGeometry(.035,.29,.035),gd,0,.38,.51);
 const banner=new THREE.Mesh(new THREE.PlaneGeometry(.48,.32),new THREE.MeshStandardMaterial({color:s?0x9f352d:0x285ca3,side:THREE.DoubleSide,roughness:.85}));banner.position.set(.22,1.48,.02);banner.rotation.y=-.12;banner.castShadow=true;visual.add(banner);
 add(new THREE.BoxGeometry(.05,.05,.05),gd,.22,1.68,.02);
 add(new THREE.BoxGeometry(.40,.08,.12),gd,0,.80,.47);add(new THREE.BoxGeometry(.11,.44,.08),st,0,.31,.49);
 add(new THREE.BoxGeometry(.18,.08,.10),new THREE.MeshStandardMaterial({color:0x332b28}),0,.20,.51);
 for(let i=0;i<3;i++){const b=new THREE.Mesh(new THREE.BoxGeometry(.10,.16,.10),st);b.position.set(-.22+i*.22,.77,.38);b.castShadow=true;b.userData.u=c;visual.add(b)}
 if(REAL_ASSETS.models.castle){c.visualRoot=makeImportedProp(REAL_ASSETS.models.castle,3.35,TEAM_COLORS[s]);disposeFallback(visual);c.visualRoot.traverse(e=>{if(e.isMesh)e.userData.u=c})}
 else c.visualRoot=visual;
 o.add(c.visualRoot);
 c.bar=mkBar(2.1);o.add(c.bar);setBar(c);o.position.copy(pos(q,r,.3));world.add(o);castles.push(c)
}
function reach(u){const d=new Map([[K(u.q,u.r),0]]),qu=[[u.q,u.r]];
 while(qu.length){const[a,b]=qu.shift(),c=d.get(K(a,b));
  for(const[x,y]of D){const q=a+x,r=b+y;if(!free(q,r,u))continue;const n=c+(T0(q,r).ty=='f'?2:1);
   if(n<=u.mv&&n<(d.get(K(q,r))??99)){d.set(K(q,r),n);qu.push([q,r])}}}return d}

async function go(u,q,r){const a=pos(u.q,u.r,hgt(u.q,u.r)),b=pos(q,r,hgt(q,r));u.trav=dist(u,{q,r});u.q=q;u.r=r;
 const dx=b.x-a.x,dz=b.z-a.z;u.o.rotation.y=Math.atan2(dx,dz);
 if(u.horseRig){u.horseRig.walking=true;u.animMoving=true}else u.animMoving=true;unitAnimation(u,'walk');
 await tw(470,k=>{u.o.position.lerpVectors(a,b,k);u.o.position.y+=Math.sin(k*Math.PI)*.20});
 if(u.horseRig)u.horseRig.walking=false;u.animMoving=false;unitAnimation(u,'idle');
 const tile=T0(q,r);
 if(tile.mine&&u.t==='K'){
  const previous=tile.mineOwner??null;
  if(previous!==u.s){claim(u.s,q,r,1,true);const reward=previous===null?45:60;G[u.s]+=reward;msg(`احتل الفارس منجم الذهب! +${reward} ذهب · +8 كل دور`)}
  else{claim(u.s,q,r,1,false);msg('المنجم تحت سيطرتك · +8 ذهب كل دور')}
 }else{claim(u.s,q,r,1,false);if(tile.mine)msg('هذا المنجم يحتاج فارسًا لاحتلاله')}
 if(tile.mine)showMinePreview(tile);ui()}
function flash(f){sh=3;const set=h=>f.o.traverse(e=>{if(!e.isMesh||!e.material)return;const list=Array.isArray(e.material)?e.material:[e.material];for(const m of list)if(m&&m.emissive)m.emissive.setHex(h)});set(0xffffff);setTimeout(()=>f.isC?set(0):shade(f),150)}
async function kill(x){unitAnimation(x,'death');await tw(300,k=>x.o.scale.setScalar(Math.max(.01,1-k)));world.remove(x.o);
 if(x.isC){over=true;finish(x.s==1)}else{units.splice(units.indexOf(x),1);if(x.res){SV.res[x.t]=Math.max(0,(SV.res[x.t]||0)-1);save()}const deadMaterials=new Set();x.o.traverse(e=>{if(e.geometry&&!e.geometry.userData.keep)e.geometry.dispose();const ms=Array.isArray(e.material)?e.material:[e.material];for(const m of ms)if(m&&!m.userData.keep)deadMaterials.add(m)});deadMaterials.forEach(m=>m.dispose())}}
async function hit(a,f){const p=a.o.position.clone(),d=pos(f.q,f.r).sub(pos(a.q,a.r)).setY(0).normalize().multiplyScalar(.35);unitAnimation(a,'attack');
 await tw(200,k=>a.o.position.copy(p).addScaledVector(d,Math.sin(k*Math.PI)));
 const ch=a.ch&&a.trav>=2,n=dmg(a,f);f.hp-=n;setBar(f);flash(f);msg(`${a.t==='K'?'الفارس':a.t==='A'?'الرامي':'المبارز'} ${ch?'يهجم بقوة':'يضرب'} · ${n}`);
 if(f.hp<=0)await kill(f);else if(!f.isC&&dist(a,f)<=f.rg){a.hp-=Math.ceil(f.atk*(ch?1:.5));setBar(a);if(a.hp<=0)await kill(a)}
 a.done=a.moved=true;unitAnimation(a,'idle');shade(a)}

let lastRecruitPayment='gold';
function spawn(s,t,fr){
 const c=castles[s],o=castles[1-s];let f=null;
 for(const radius of [2,3,4]){
  const candidates=[...tiles.values()].filter(p=>dist(p,c)===radius&&p.ty==='g'&&!p.mine&&free(p.q,p.r));
  candidates.sort((a,b)=>dist(a,o)-dist(b,o));
  if(candidates.length){f=candidates[0];break}
 }
 if(!f||units.filter(u=>u.s==s).length>=(R+6))return false;
 if(!fr){if(G[s]>=T[t].cost){G[s]-=T[t].cost;lastRecruitPayment='gold'}else if(s===0&&(SV.res[t]||0)>0){SV.res[t]--;lastRecruitPayment='reserve';save()}else if(s===0&&SV.coins>=RECRUIT_COIN_COST[t]){SV.coins-=RECRUIT_COIN_COST[t];lastRecruitPayment='coins';save()}else return false}
 units.push(mkUnit(s,t,f.q,f.r));return true}

async function act(u){const d=reach(u),goals=[...units.filter(x=>!x.s),castles[0],...[...tiles.values()].filter(t=>t.mine&&t.own!==1)];let best=null;
 for(const k of d.keys()){const[q,r]=k.split(',').map(Number);let bt=null,bs=-1;
  for(const f of tg(u,q,r)){const dd=dmg(u,f,dist(u,{q,r})),s=dd*2+(dd>=f.hp?8:0)+(f.isC?4:0);if(s>bs){bs=s;bt=f}}
  const t=T0(q,r),sc=(bt?bs*3+20:0)-Math.min(...goals.map(x=>dist({q,r},x)))*1.5+(t.ty=='f'?1:0)+(t.mine&&t.own!==1?4:0)+(t.own!==1?1.5:0);
  if(!best||sc>best.sc)best={sc,q,r,bt}}
 if(best.q!=u.q||best.r!=u.r)await go(u,best.q,best.r);
 if(best.bt&&!over)await hit(u,best.bt);u.done=true;await sleep(120)}
async function ai(){units.forEach(u=>{if(u.s){u.moved=u.done=false;u.trav=0}});G[1]+=inc(1)+[-3,0,5][diff]+(lvl/8|0);msg('العدو يتقدم…');
 for(let i=0;i<3;i++){const t=G[1]>=18&&Math.random()<.4?'K':G[1]>=12&&Math.random()<.5?'A':'S';if(!spawn(1,t))break}
 await sleep(350);
 for(const u of units.filter(x=>x.s).sort((a,b)=>dist(a,castles[0])-dist(b,castles[0]))){if(over)return;if(units.includes(u)&&!u.done)await act(u)}
 if(over)return;units.forEach(u=>{if(!u.s){u.moved=u.done=false;u.trav=0;shade(u)}});G[0]+=inc(0);turn=0;busy=false;msg('دورك الآن');ui()}

function show(){ui();for(const t of tiles.values())t.ov.visible=false;for(const u of units)if(u.selectRing)u.selectRing.visible=!!sel&&sel.u===u;if(!sel)return;
 const on=(q,r,m)=>{const o=T0(q,r).ov;o.material=m;o.visible=true};
 for(const k of sel.mv.keys())on(...k.split(',').map(Number),mats.mv);sel.tg.forEach(f=>on(f.q,f.r,mats.at));on(sel.u.q,sel.u.r,mats.se)}
function select(u){if(!T0(u.q,u.r)?.mine)$('minePreview').hidden=true;const mv=u.moved?new Map():reach(u);mv.delete(K(u.q,u.r));const t=tg(u,u.q,u.r);
 if(u.moved&&!t.length){u.done=true;shade(u);sel=null;show();return}
 sel={u,mv,tg:t};msg(`${u.n} · ${u.hp}/${u.mx} صحة`);show()}
function click(q,r){if(busy||over||turn||onlineActionPending)return;const u=unitAt(q,r),tile=T0(q,r);
 if(sel){const f=sel.tg.find(x=>x.q==q&&x.r==r),a=sel.u;
  if(f){if(onlineMode){submitOnlineAction({type:'attack',unitId:a.id,targetId:f.id});return}busy=true;sel=null;show();hit(a,f).then(()=>{busy=false;ui()});return}
  if(sel.mv.has(K(q,r))){if(onlineMode){submitOnlineAction({type:'move',unitId:a.id,q,r});return}busy=true;sel=null;show();go(a,q,r).then(()=>{busy=false;a.moved=true;select(a)});return}}
 if(tile&&tile.mine&&(!u||u.t!=='K')){showMinePreview(tile);return}
 if(u&&(onlineMode?u.s===onlineSide:!u.s)&&!u.done){select(u);if(tile&&tile.mine)showMinePreview(tile)}else if(tile&&tile.mine)showMinePreview(tile);else{sel=null;show()}}
const upc=u=>u.lv<2?14:28,upCoinCost=u=>upc(u)*4,upp=u=>(u.lv<2?85:60)+(SV.perks.smith?15:0),canUp=u=>u&&(onlineMode?u.s===onlineSide:!u.s)&&!u.done&&u.lv<3&&dist(u,castles[onlineMode?onlineSide:0])<=1&&(G[onlineMode?onlineSide:0]>=upc(u)||SV.coins>=upCoinCost(u));
function ui(){
 const side=onlineMode?onlineSide:0;$('battleGold').textContent=`${G?G[side]:0}`;$('walletCoins').textContent=Number(SV.coins||0).toLocaleString('en-US');$('landPct').textContent=`${pct(side)}%`;
 $('gold').title=`ذهب المعركة ${G?G[side]:0} · رصيد العملات ${SV.coins||0} · دخل الجولة ${G?inc(side):0}`;
 $('rb').querySelectorAll('button').forEach(b=>{const k=b.dataset.t,goldOk=!!G&&G[side]>=T[k].cost,coinOk=SV.coins>=RECRUIT_COIN_COST[k],stockOk=!onlineMode&&Number(SV.res[k]||0)>0;b.disabled=busy||over||turn||onlineActionPending||(!goldOk&&!coinOk&&!stockOk);const stockLabel=b.querySelector('.unit-stock');if(stockLabel)stockLabel.textContent=`المخزون ${SV.res[k]||0}`;b.title=`${T[k].n} · ${T[k].cost} ذهب معركة أو ${RECRUIT_COIN_COST[k]} عملة متجر · مخزونك ${SV.res[k]||0}`;b.setAttribute('aria-label',b.title)});$('et').disabled=busy||over||turn;const su=sel&&sel.u,up=$('up');up.disabled=busy||over||turn||!canUp(su);up.innerHTML=`${icon('hammer')}<span>${su&&su.lv<3?`ترقية ${upc(su)}`:'تطوير'}</span>`;up.title=su&&su.lv<3?`التكلفة: ${upc(su)} ذهب معركة أو ${upCoinCost(su)} عملة متجر · نجاح ${upp(su)}%`:'اختر جنديًا قريبًا من القلعة';
 }
function finish(win){const L=LV[lvl];let p='سقطت قلعتك. أعد تنظيم جيشك وحاول من جديد.';
 if(win){const first=lvl>=SV.cl,rw=first?20+3*lvl:8+(lvl/5|0),total=rw+(SV.perks.vip?5:0);SV.coins+=total;if(first)SV.cl=Math.min(LV.length,lvl+1);save();p=`انتصار! +${total} عملة${lvl===LV.length-1?' · أكملت غزو الممالك':''}`}
 $('ot').textContent=win?'انتصار':'هزيمة';$('op').textContent=p;pg=Math.min(9,SV.cl/10|0);menu();$('ov').hidden=false;ui()}
function newGame(){if(world){scene.remove(world);const sharedMaterials=new Set([TM,FM,SM,RM,...Object.values(terrainMaterials),...Object.values(mats),...REAL_ASSETS.materials]),battleMaterials=new Set();world.traverse(e=>{if(e.geometry&&!e.geometry.userData.keep&&!REAL_ASSETS.geometries.has(e.geometry))e.geometry.dispose();const ms=Array.isArray(e.material)?e.material:[e.material];for(const m of ms)if(m&&!m.userData.keep&&!sharedMaterials.has(m))battleMaterials.add(m)});battleMaterials.forEach(m=>m.dispose())}world=new THREE.Group();world.scale.setScalar(1.0);scene.add(world);
 const wt=new THREE.Mesh(new THREE.CircleGeometry(140,48),new THREE.MeshStandardMaterial({color:0x68725d,roughness:.96,metalness:0}));wt.rotation.x=-Math.PI/2;wt.position.y=-.08;wt.receiveShadow=true;wt.matrixAutoUpdate=false;wt.updateMatrix();world.add(wt);sh=3;{const b=R*2.45;Object.assign(sun.shadow.camera,{left:-b,right:b,top:b,bottom:-b});sun.shadow.camera.updateProjectionMatrix()}
 Object.assign(C,LV[lvl].c||{},{g:0x9ed36c,f:0x7eaf5b,m:0xc0b9a9});tiles=gen();units=[];castles=[];G=[LV[lvl].g+(SV.perks.gold?15:0)+(SV.perks.vip?12:0),LV[lvl].e];turn=0;sel=null;busy=false;over=false;
 buildMap();mkCastle(0,1-R,R-2);mkCastle(1,R-1,2-R);buildVillage();rad=18.5+(R-11)*1.8;cam(true);if(!onlineMode){claim(0,castles[0].q,castles[0].r,2);claim(1,castles[1].q,castles[1].r,2);deploy();if(SV.perks.guard&&spawn(0,'S',1)){const g=units[units.length-1];g.done=g.moved=false;shade(g);G[0]+=10}}msg(`${LV[lvl].n} · ${LV[lvl].o}`);ui()}

const RECRUIT_ICONS={
 S:`<svg viewBox="0 0 128 128" role="img" aria-label="الجنود"><use href="#i-unit-soldier"/></svg>`,
 A:`<svg viewBox="0 0 128 128" role="img" aria-label="النبال"><use href="#i-unit-archer"/></svg>`,
 K:`<svg viewBox="0 0 128 128" role="img" aria-label="الفرسان"><use href="#i-unit-cavalry"/></svg>`,
};
for(const k of['S','A','K']){const b=document.createElement('button');b.dataset.t=k;b.className='recruit-btn';b.title=`${T[k].n} · ${T[k].cost} ذهب معركة أو ${RECRUIT_COIN_COST[k]} عملة متجر`;b.setAttribute('aria-label',b.title);const roles={S:'مشاة · قتال قريب',A:'رماية · هجوم بعيد',K:'فرسان · اندفاع سريع'};
 b.innerHTML=`<span class="unit-heading"><b class="unit-name">${k==='S'?'الجنود':k==='A'?'النبال':'الفرسان'}</b><small class="unit-role">${roles[k]}</small></span><span class="unit-mark">${RECRUIT_ICONS[k]}</span><span class="unit-info"><span class="unit-cost-row"><span class="unit-cost">${icon('gold')}${T[k].cost} ذهب</span><span class="unit-wallet-cost">${icon('coin')}${RECRUIT_COIN_COST[k]}</span></span><span class="unit-stat">${icon('heart')}${T[k].hp} صحة <i></i> ${icon('target')}${T[k].atk} هجوم</span><span class="unit-stock">المخزون ${SV.res[k]||0}</span></span>`;
 b.onclick=()=>{if(busy||over||turn||onlineActionPending)return;if(onlineMode){submitOnlineAction({type:'recruit',unitType:k});return}if(spawn(0,k)){msg(lastRecruitPayment==='coins'?'تم التجنيد باستخدام عملات المتجر':lastRecruitPayment==='reserve'?'تم التجنيد من مخزونك الملكي':'تم التجنيد باستخدام ذهب المعركة');ui()}else msg('لا توجد مساحة أو رصيد كافٍ للتجنيد')};$('rb').appendChild(b)}
$('et').onclick=async()=>{if(busy||over||turn||onlineActionPending)return;if(onlineMode){submitOnlineAction({type:'endTurn'});return}sel=null;show();turn=1;busy=true;ui();await ai()};
function onlineStatus(message,error=false){const el=$('onlineStatus');if(el){el.textContent=message;el.style.color=error?'#f1a1a1':''}}
function applyOnlineSnapshot(s){
 if(!onlineMode||!s)return;const side=Array.isArray(s.players)?s.players.indexOf(window.KMOnline.uid):-1;if(side<0){onlineStatus('هذا الحساب ليس لاعبًا في الغرفة.',true);return}onlineSide=side;
 const key=String(s.matchId)+':'+String(s.radius)+':'+String(s.level);
 if(key!==onlineRenderKey){onlineBoardOverride=s.board||[];lvl=Number(s.level)||0;diff=0;R=Number(s.radius)||13;newGame();onlineBoardOverride=null;onlineRenderKey=key}
 for(const rt of s.board||[]){const t=T0(rt.q,rt.r);if(!t)continue;t.own=rt.owner==null?null:rt.owner;t.mineOwner=rt.mineOwner==null?null:rt.mineOwner;if(t.mine)paint(t);tint(t)}
 for(const rc of s.castles||[]){const c=castles.find(x=>x.s===rc.side);if(c){c.id=rc.id;c.hp=rc.hp;c.mx=rc.maxHp||24;setBar(c)}}
 const remote=new Map((s.units||[]).map(u=>[u.id,u]));
 for(const u of [...units])if(!remote.has(u.id)){world.remove(u.o);units.splice(units.indexOf(u),1)}
 for(const r of remote.values()){let u=units.find(x=>x.id===r.id);if(!u){u=mkUnit(r.side,r.type,r.q,r.r);u.id=r.id;units.push(u)}u.s=r.side;u.t=r.type;u.q=r.q;u.r=r.r;u.hp=r.hp;u.mx=r.maxHp;u.atk=r.atk;u.mv=r.mv;u.rg=r.range;u.ch=r.charge||0;u.trav=r.travel||0;u.lv=r.level||1;u.moved=!!r.moved;u.done=!!r.done;u.o.position.copy(pos(u.q,u.r,hgt(u.q,u.r)));u.o.scale.setScalar(1+.14*Math.max(0,u.lv-1));setBar(u);shade(u)}
 if(Array.isArray(s.gold))G=s.gold.slice();turn=s.status==='active'&&s.currentSide===onlineSide?0:1;over=s.status==='finished';busy=false;onlineActionPending=false;sel=null;
 if(s.status==='waiting'){$('onlinePanel').hidden=false;$('ov').hidden=true;$('onlineCodeBox').hidden=false;$('onlineCode').textContent=s.code||onlineRoomCode||'-------';onlineStatus('أرسل كود الغرفة لصديقك حتى ينضم.');msg('في انتظار اللاعب الثاني…')}
 else if(s.status==='active'){$('onlinePanel').hidden=true;$('ov').hidden=true;$('onlineCodeBox').hidden=true;msg(turn===0?'دورك الآن':'دور الخصم الآن')}
 else if(s.status==='finished'){$('onlinePanel').hidden=true;$('ov').hidden=true;msg(s.winnerSide===onlineSide?'انتصرت في المعركة!':'انتهت المباراة لصالح الخصم.');onlineStatus(s.winnerSide===onlineSide?'انتصار!':'انتهت المباراة.')}
 ui();
}
async function submitOnlineAction(action){if(!onlineMode||!onlineMatchId||!window.KMOnline||onlineActionPending)return;onlineActionPending=true;busy=true;ui();msg('جارٍ إرسال الحركة إلى السيرفر…');try{await window.KMOnline.submitAction(onlineMatchId,action)}catch(e){console.error(e);msg(e.message||'رفض الخادم الحركة.');onlineStatus(e.message||'رفض الخادم الحركة.',true)}finally{onlineActionPending=false;busy=false;ui()}}

let worldKingdom=null,worldNearby=[],worldUnsubscribers=[];
const worldBuildingLabels={
 castle:"القلعة الرئيسية",farm:"المزرعة",lumberMill:"منشرة الأخشاب",
 ironMine:"منجم الحديد",crystalMine:"منجم الكريستال",goldMine:"منجم الذهب",
 barracks:"ثكنة الجيش",wall:"السور الدفاعي",watchTower:"برج المراقبة"
};
const worldResourceLabels={wood:"خشب",iron:"حديد",wheat:"قمح",crystal:"كريستال",gold:"ذهب"};
const worldResourceIcons={wood:"🪵",iron:"⛓️",wheat:"🌾",crystal:"💎",gold:"🪙"};
const safeText=value=>String(value??"").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
function worldStatus(message,error=false){const node=$('onlineStatus');node.textContent=message;node.classList.toggle('error',!!error)}
function renderWorldState(){
 if(!worldKingdom){$('kingdomCreateForm').hidden=false;$('kingdomDashboard').hidden=true;return}
 $('kingdomCreateForm').hidden=true;$('kingdomDashboard').hidden=false;
 $('worldKingdomName').textContent=worldKingdom.name||'مملكتي';
 $('worldKingdomMeta').textContent='المستوى '+worldKingdom.castleLevel+' · الموقع '+worldKingdom.x+','+worldKingdom.y+' · القوة '+Number(worldKingdom.power||0).toLocaleString('en-US');
 const shieldUntil=Number(worldKingdom.shieldUntil)||0;
 $('worldShield').hidden=shieldUntil<Date.now();
 $('worldResources').innerHTML=Object.entries(worldResourceLabels).map(([key,label])=>
  '<div class="world-resource"><span>'+worldResourceIcons[key]+'</span><small>'+label+'</small><b>'+Math.floor(Number(worldKingdom.resources?.[key]||0)).toLocaleString('en-US')+'</b></div>'
 ).join('');
 $('worldArmy').innerHTML='<b>قواتك:</b> '+[
  'مشاة '+Number(worldKingdom.army?.infantry||0),
  'رماة '+Number(worldKingdom.army?.archers||0),
  'فرسان '+Number(worldKingdom.army?.cavalry||0)
 ].join(' · ');
 $('worldBuildings').innerHTML=Object.entries(worldBuildingLabels).map(([key,label])=>{
  const level=Number(worldKingdom.buildings?.[key]||0);
  const disabled=level>=30|| (key!=='castle'&&level>=Number(worldKingdom.castleLevel||1)*2);
  return '<div class="world-building-card"><span class="world-building-icon">🏰</span><span class="world-building-copy"><b>'+label+'</b><small>المستوى '+level+'</small></span><button type="button" data-world-upgrade="'+key+'" '+(disabled?'disabled':'')+'>تطوير</button></div>';
 }).join('');
 const markers=[{...worldKingdom,own:true},...worldNearby];
 $('worldMap').innerHTML=markers.map((item,index)=>{
  const x=7+(Math.max(0,Math.min(999,Number(item.x)||0))/999)*86;
  const y=8+(Math.max(0,Math.min(999,Number(item.y)||0))/999)*82;
  return '<div class="world-marker '+(item.own?'world-marker--own':'')+'" style="left:'+x+'%;top:'+y+'%" title="'+safeText(item.name)+' · مستوى '+Number(item.castleLevel||1)+'"><span>'+(item.own?'♛':'♜')+'</span></div>';
 }).join('');
 $('worldPlayers').innerHTML=worldNearby.length?worldNearby.map(item=>{
  const shield=Number(item.shieldUntil)>Date.now();
  return '<div class="world-player-card"><span class="world-player-emblem">🏰</span><span class="world-player-copy"><b>'+safeText(item.name||'مملكة مجهولة')+'</b><small>المستوى '+Number(item.castleLevel||1)+' · على بعد '+Number(item.distance||0)+' وحدة · القوة '+Number(item.power||0)+'</small></span><button type="button" data-world-attack="'+safeText(item.uid)+'" '+(shield?'disabled':'')+'>'+(shield?'محمي':'هجوم')+'</button></div>';
 }).join(''):'<p class="world-empty">أنت أول مملكة في هذه المنطقة. ستظهر الممالك الأخرى هنا عند انضمام اللاعبين.';
}
function stopWorldWatchers(){for(const unsub of worldUnsubscribers)try{unsub()}catch(e){}worldUnsubscribers=[]}
function startWorldWatchers(){
 stopWorldWatchers();
 if(!window.KMOnline)return;
 worldUnsubscribers.push(window.KMOnline.watchKingdom(k=>{
  if(k){worldKingdom=k;renderWorldState()}
 },e=>worldStatus('تعذّر تحديث قلعتك: '+(e.message||'خطأ اتصال'),true)));
 worldUnsubscribers.push(window.KMOnline.watchWorld(list=>{
  worldNearby=list.filter(k=>k.uid!==window.KMOnline.uid)
    .map(k=>({...k,distance:Math.round(Math.hypot(k.x-worldKingdom.x,k.y-worldKingdom.y))}))
    .sort((a,b)=>a.distance-b.distance).slice(0,30);
  renderWorldState();
 },e=>console.warn('World map listener:',e)));
}
async function openWorld(){
 $('onlinePanel').hidden=false;$('ov').hidden=true;
 $('kingdomCreateForm').hidden=true;$('kingdomDashboard').hidden=true;
 if(!window.KMOnline){worldStatus('خدمة Firebase غير جاهزة. تحقق من إعدادات المشروع.',true);$('kingdomCreateForm').hidden=false;return}
 worldStatus('جارٍ تحميل مملكتك والعالم المشترك…');
 try{
  const state=await window.KMOnline.getWorldState();
  if(!state.hasKingdom){
   worldKingdom=null;$('kingdomCreateForm').hidden=false;$('kingdomDashboard').hidden=true;
   $('kingdomNameInput').value=(window.KMOnline.currentUser?.displayName||'').slice(0,24);
   worldStatus('لم تُنشأ لك قلعة بعد. اختر اسم مملكتك لتحجز موقعًا دائمًا.');
   return;
  }
  worldKingdom=state.kingdom;worldNearby=state.nearby||[];
  renderWorldState();startWorldWatchers();
  worldStatus('أنت داخل العالم الرئيسي. مملكتك محفوظة على الخادم.');
 }catch(error){console.error('World load failed:',error);worldStatus(error.message||'تعذّر تحميل العالم. تأكد من نشر Cloud Functions وقواعد Firestore.',true)}
}
$('onlineOpen').onclick=openWorld;
$('onlineClose').onclick=()=>{$('onlinePanel').hidden=true;$('ov').hidden=false;stopWorldWatchers()};
$('createKingdomButton').onclick=async()=>{
 if(!window.KMOnline){worldStatus('سجّل الدخول أولًا.',true);return}
 const name=$('kingdomNameInput').value.trim();
 if(name.length<2){worldStatus('اسم المملكة يجب أن يتكون من حرفين على الأقل.',true);return}
 const button=$('createKingdomButton');button.disabled=true;worldStatus('جارٍ حجز موقع دائم لقلعتك…');
 try{
  const result=await window.KMOnline.createKingdom(name);
  worldKingdom=result.kingdom;worldNearby=[];renderWorldState();startWorldWatchers();
  worldStatus(result.created?'تم إنشاء مملكتك وحجز موقعها في العالم!':'وجدنا مملكتك السابقة وأعدنا تحميلها.');
 }catch(error){console.error(error);worldStatus(error.message||'تعذّر إنشاء المملكة. تأكد من نشر Cloud Functions.',true)}
 finally{button.disabled=false}
};
$('worldBuildings').addEventListener('click',async event=>{
 const button=event.target.closest('[data-world-upgrade]');if(!button)return;
 const building=button.dataset.worldUpgrade;button.disabled=true;worldStatus('جارٍ تطوير المبنى…');
 try{await window.KMOnline.upgradeBuilding(building);worldStatus('تم إرسال التطوير وحفظه على الخادم.')}
 catch(error){worldStatus(error.message||'تعذّر تطوير المبنى.',true)}
 finally{button.disabled=false}
});
$('worldTraining').addEventListener('click',async event=>{
 const button=event.target.closest('[data-world-train]');if(!button)return;
 button.disabled=true;worldStatus('جارٍ تدريب الجنود…');
 try{await window.KMOnline.trainWorldTroops(button.dataset.worldTrain,5);worldStatus('تم تدريب 5 جنود وحفظ الجيش.')}
 catch(error){worldStatus(error.message||'الموارد غير كافية للتدريب.',true)}
 finally{button.disabled=false}
});
$('worldPlayers').addEventListener('click',async event=>{
 const button=event.target.closest('[data-world-attack]');if(!button)return;
 button.disabled=true;worldStatus('جارٍ تجهيز الحملة وإرسالها…');
 try{
  const result=await window.KMOnline.launchWorldAttack(button.dataset.worldAttack);
  const eta=new Date(result.arrivesAt);
  worldStatus('انطلقت الحملة العسكرية! موعد الوصول التقريبي: '+eta.toLocaleTimeString('ar-EG'));
 }catch(error){worldStatus(error.message||'تعذّر إرسال الحملة.',true)}
 finally{button.disabled=false}
});
$('worldRefresh').onclick=async()=>{
 const button=$('worldRefresh');button.disabled=true;
 try{
  const result=await window.KMOnline.refreshWorld();
  const state=await window.KMOnline.getWorldState();
  if(state.hasKingdom){worldKingdom=state.kingdom;worldNearby=state.nearby||[];renderWorldState()}
  worldStatus(result.processed?'تم تحديث العالم وحسم '+result.processed+' حملة.':'العالم محدث. لا توجد حملات وصلت بعد.');
 }catch(error){worldStatus(error.message||'تعذّر تحديث العالم.',true)}
 finally{button.disabled=false}
};

function attachPlayerProfile(){
 if(onlineProfileUnsubscribe){onlineProfileUnsubscribe();onlineProfileUnsubscribe=null}
 if(window.KMOnline&&window.KMOnline.watchProfile)onlineProfileUnsubscribe=window.KMOnline.watchProfile(p=>{SV.coins=Number(p.coins)||0;if(p.reserve&&typeof p.reserve==='object')SV.res=p.reserve;SV.daily=p.dailyClaimDate||SV.daily;save();ui();menu();if(!$('st').hidden)store()},e=>console.warn('Firebase profile:',e));
}
function enterKingdom(user,mode){
 $('welcome').hidden=true;$('accountForm').hidden=true;$('welcomeChoices').hidden=false;$('ov').hidden=false;bk=1;menu();attachPlayerProfile();
 const playerName=user&&user.displayName?user.displayName:(mode==='guest'?'ضيف':'لاعب');
 $('msg').textContent='مرحبًا '+playerName+'، اختر «العالم المفتوح» لإنشاء مملكتك الدائمة.';
}
function authErrorText(error){
 const code=error&&error.code||'',known={'auth/invalid-email':'صيغة البريد الإلكتروني غير صحيحة.','auth/user-not-found':'لا يوجد حساب بهذا البريد الإلكتروني.','auth/wrong-password':'كلمة المرور غير صحيحة.','auth/invalid-credential':'البريد الإلكتروني أو كلمة المرور غير صحيحة.','auth/email-already-in-use':'هذا البريد مسجل بالفعل. جرّب تسجيل الدخول.','auth/weak-password':'كلمة المرور قصيرة؛ استخدم 6 أحرف على الأقل.','auth/network-request-failed':'تعذّر الاتصال بالإنترنت. حاول مرة أخرى.','auth/too-many-requests':'محاولات كثيرة. انتظر قليلًا ثم حاول مجددًا.','auth/operation-not-allowed':'فعّل تسجيل الدخول بالبريد الإلكتروني من Firebase Authentication.'};
 return known[code]||'تعذّر إكمال العملية. تحقق من الإعدادات والبيانات ثم حاول مرة أخرى.';
}
let accountMode='login';
function openAccountForm(mode){
 accountMode=mode;
 if(!window.KMOnline){$('authMessage').textContent='تسجيل الحسابات يحتاج إعداد Firebase وتفعيل تسجيل الدخول بالبريد الإلكتروني.';$('welcomeChoices').hidden=false;$('accountForm').hidden=true;$('welcomeFooter').textContent='يمكنك اللعب كضيف الآن. الحسابات تحتاج إكمال إعداد Firebase.';return}
 $('welcomeChoices').hidden=true;$('accountForm').hidden=false;$('accountFormTitle').textContent=mode==='signup'?'إنشاء حساب جديد':'تسجيل الدخول';
 $('accountFormSubtitle').textContent=mode==='signup'?'أنشئ حسابًا لحفظ تقدمك':'اكتب بيانات حسابك للعودة إلى مملكتك';$('accountNameRow').hidden=mode!=='signup';$('accountName').required=mode==='signup';$('accountPassword').autocomplete=mode==='signup'?'new-password':'current-password';$('submitAccount').textContent=mode==='signup'?'إنشاء الحساب':'تسجيل الدخول';$('authMessage').textContent='';
}
$('guestEntry').onclick=async()=>{const button=$('guestEntry');button.disabled=true;$('welcomeFooter').textContent='جارٍ تجهيز دخول الضيف…';try{const user=window.KMOnline?await window.KMOnline.signInGuest():null;enterKingdom(user,'guest')}catch(error){console.error(error);$('welcomeFooter').textContent=authErrorText(error)}finally{button.disabled=false}};
$('loginEntry').onclick=()=>openAccountForm('login');$('signupEntry').onclick=()=>openAccountForm('signup');
$('backToChoices').onclick=()=>{$('accountForm').hidden=true;$('welcomeChoices').hidden=false;$('authMessage').textContent=''};
$('accountForm').addEventListener('submit',async event=>{event.preventDefault();if(!window.KMOnline){$('authMessage').textContent='إعداد Firebase غير مكتمل.';return}
 const email=$('accountEmail').value.trim(),password=$('accountPassword').value,displayName=$('accountName').value.trim();if(!email||!password){$('authMessage').textContent='أدخل البريد الإلكتروني وكلمة المرور.';return}
 if(accountMode==='signup'&&displayName.length<2){$('authMessage').textContent='اكتب اسمًا من حرفين على الأقل.';return}if(accountMode==='signup'&&password.length<6){$('authMessage').textContent='كلمة المرور يجب أن تكون 6 أحرف على الأقل.';return}
 const submit=$('submitAccount');submit.disabled=true;$('authMessage').textContent='جارٍ التحقق من البيانات…';
 try{const user=accountMode==='signup'?await window.KMOnline.createAccount(email,password,displayName):await window.KMOnline.signInWithEmail(email,password);enterKingdom(user,accountMode)}catch(error){console.error(error);$('authMessage').textContent=authErrorText(error)}finally{submit.disabled=false}
});
if(!window.KMOnline){$('welcomeFooter').textContent='دخول الضيف متاح للعب الفردي. الحساب والحفظ السحابي يحتاجان إعداد Firebase.'}else{$('welcomeFooter').textContent='اختر دخول الضيف للبدء، أو سجّل حسابًا لحفظ تقدمك.'}

const recruitToggle=$('recruitToggle'),botPanel=$('bot');
const setRecruitOpen=open=>{
 botPanel.classList.toggle('recruiter-collapsed',!open);
 recruitToggle.setAttribute('aria-expanded',String(open));
 recruitToggle.querySelector('span').textContent=open?'إخفاء التجنيد':'إظهار التجنيد';
 recruitToggle.querySelector('b').textContent=open?'−':'＋';
};
recruitToggle.addEventListener('click',()=>setRecruitOpen(botPanel.classList.contains('recruiter-collapsed')));

$('ob')?.remove();const closeStore=()=>{$('st').hidden=true;if(bk){$('ov').hidden=false;menu()}else{$('ov').hidden=true}};$('cs').onclick=e=>{if(performance.now()<shopUnlockAt||!e.isTrusted||!$('st').hidden)return;bk=0;$('ov').hidden=true;$('st').hidden=false;store()};$('storeClose').onclick=closeStore;$('sb').onclick=closeStore;
function menu(){
 const el=$('lv');el.innerHTML='';
 $('coins').innerHTML='<svg><use href="#i-coin"/></svg><b>'+SV.coins.toLocaleString('en-US')+'</b>'+(SV.perks.vip?icon('crown'):'');
 LV.slice(pg*10,pg*10+10).forEach((L,j)=>{
  const i=pg*10+j,open=i<SV.cl,current=i===SV.cl,b=document.createElement('button');
  b.disabled=i>SV.cl;b.className='stage-card '+(open?'stage-card--open':current?'stage-card--current':'stage-card--locked');
  b.innerHTML='<span class="stage-number"><b>'+String(i+1).padStart(2,'0')+'</b><small>مرحلة</small></span>'+'<span class="stage-copy"><strong>'+L.n+'</strong><small>'+L.o+'</small></span>'+'<span class="stage-state">'+(open?'مفتوحة':current?'ابدأ':'مقفلة')+'</span>';
  b.onclick=()=>{lvl=i;diff=L.d;R=L.R;$('ov').hidden=true;newGame()};el.appendChild(b);
 });
 const nav=document.createElement('div');nav.className='stage-pagination';
 const prev=document.createElement('button');prev.type='button';prev.textContent='السابق';prev.disabled=pg===0;prev.onclick=()=>{pg--;menu()};
 const label=document.createElement('span');label.textContent='صفحة '+(pg+1)+' من 10';
 const next=document.createElement('button');next.type='button';next.textContent='التالي';next.disabled=pg>=9;next.onclick=()=>{pg++;menu()};
 nav.append(prev,label,next);el.appendChild(nav);
}
const PK=[[100,'صندوق البداية'],[550,'صندوق الحرب'],[1500,'خزانة الملك']],PR=[['gold','ذهب إضافي','+15 ذهبًا في بداية المعركة',150],['smith','حداد ماهر','فرصة ترقية أعلى',250],['guard','حارس مخضرم','مبارز مجاني في كل معركة',200]];
const VIP_COST=650,dayStamp=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
const card=(ico,title,detail,right)=>`<span class="card-icon">${icon(ico)}</span><span>${title}<small>${detail}</small></span><b>${right}</b>`;
function store(){
 $('sc').innerHTML=`<span class="store-balance-label">رصيدك</span><strong class="store-balance-number">${SV.coins.toLocaleString('en-US')}</strong><span class="store-balance-unit">${icon('coin')}عملة معدنية</span>`;
 const a=$('packs'),sd=$('sold'),daily=$('daily');
 a.innerHTML=sd.innerHTML=daily.innerHTML='';
 const day=dayStamp(),claimed=SV.daily===day,db=document.createElement('button');
 db.className='daily-gift-card';db.disabled=claimed;
 db.innerHTML=`<span class="card-icon">${icon('chest')}</span><span class="daily-copy"><strong>${claimed?'تم استلام هدية اليوم':'هدية مجانية لمملكتك!'}</strong><small>${claimed?'عد غدًا للحصول على هدية جديدة':'احصل على مكافأتك اليومية'}</small></span><b class="daily-claim">${claimed?'تم الاستلام':'+35'} ${icon('coin')}</b>`;
 db.onclick=async()=>{if(onlineMode&&window.KMOnline){db.disabled=true;try{await window.KMOnline.claimDailyReward();$('sn').textContent='تم إرسال طلب الهدية إلى الخادم.'}catch(e){$('sn').textContent=e.message||'تعذّر استلام الهدية الآن.'}finally{store()}return}if(SV.daily===dayStamp())return;SV.daily=dayStamp();SV.coins+=35;save();store();ui();$('sn').textContent='تمت إضافة 35 عملة إلى رصيدك.'};daily.appendChild(db);
 PK.forEach(([amount,name],i)=>{
  const x=document.createElement('button'),art=['money-jar','small-treasure','overflow-treasure'][i];
  const productIds=['kingsmoor_coins_100','kingsmoor_coins_550','kingsmoor_coins_1500'];const details=['100 عملة · شراء من Google Play','550 عملة · شراء من Google Play','1500 عملة · شراء من Google Play'][i];const displayedPrice=window.KMPlayBilling&&window.KMPlayBilling.prices?window.KMPlayBilling.prices[productIds[i]]:'Google Play';
  x.className=`coin-pack coin-pack--${i+1}`;x.dataset.playProduct=productIds[i];x.setAttribute('aria-label',`${amount} قطعة نقدية · ${name} · Google Play`);
  x.innerHTML=`<span class="card-icon">${icon(art)}</span><span class="pack-copy"><strong>${amount.toLocaleString('en-US')} قطعة نقدية</strong><small>${details}</small></span><b class="pack-demo">${displayedPrice||'Google Play'}</b>`;
  x.onclick=()=>{if(window.KMPlayBilling)window.KMPlayBilling.purchase(productIds[i]);else $('sn').textContent='الشراء الحقيقي يحتاج APK أندرويد مدمجًا مع Google Play Billing.'};a.appendChild(x);
 });
 const unitRoles={S:'مشاة · قتال قريب',A:'رماية · هجوم بعيد',K:'فرسان · اندفاع سريع'};
 const unitArts={S:'unit-soldier',A:'unit-archer',K:'unit-cavalry'};
 SO.forEach(([k,c])=>{
  const x=document.createElement('button');x.className=`unit-store-card unit-store-card--${k}`;
  x.disabled=onlineMode||SV.coins<c;x.setAttribute('aria-label',`شراء ${T[k].n} مقابل ${c} عملة متجر`);
  x.innerHTML=`<span class="unit-store-art">${icon(unitArts[k])}</span><span class="unit-store-copy"><strong>${k==='S'?'الجنود':k==='A'?'النبال':'الفرسان'}</strong><small>${unitRoles[k]}</small><span class="unit-store-stats"><i>${icon('heart')}${T[k].hp} صحة</i><i>${icon('target')}${T[k].atk} هجوم</i></span></span><b class="unit-store-price">${c}<small>عملة معدنية</small><small>المخزون: ${SV.res[k]||0}</small></b>`;
  x.onclick=()=>{if(onlineMode){$('sn').textContent='في الأونلاين استخدم زر التجنيد؛ سيخصم الخادم الرصيد بعد التحقق.';return}if(SV.coins<c)return;SV.coins-=c;SV.res[k]=(SV.res[k]||0)+1;save();store();ui();$('sn').textContent=`تمت إضافة ${T[k].n} إلى مخزونك الملكي.`};sd.appendChild(x);
 });
 ui();
}
menu();
$('up').onclick=()=>{const u=sel&&sel.u;if(busy||over||turn||onlineActionPending||!canUp(u))return;if(onlineMode){submitOnlineAction({type:'upgrade',unitId:u.id});return}const c=upc(u),walletCost=upCoinCost(u),ok=Math.random()<upp(u)/100;let paid='gold';if(G[0]>=c)G[0]-=c;else{SV.coins-=walletCost;paid='coins';save()}
 if(ok){u.lv++;u.mx+=3;u.hp=Math.min(u.mx,u.hp+4);u.atk++;if(u.lv==3)u.mv++;u.o.scale.setScalar(1+.14*(u.lv-1));setBar(u);flash(u);msg(`تم تطوير ${u.n} إلى المستوى ${u.lv}`)}
 else msg(`فشلت الترقية · خُصم ${paid==='gold'?c+' ذهب معركة':walletCost+' عملة متجر'}`);
 u.done=u.moved=true;shade(u);sel=null;show()};

let th=-.55,ph=.78,rad=20;const cam=(snap=false)=>{const target=new THREE.Vector3(rad*Math.sin(ph)*Math.sin(th),rad*Math.cos(ph),rad*Math.sin(ph)*Math.cos(th));if(snap||camera.position.lengthSq()<.001)camera.position.copy(target);else camera.position.lerp(target,.16);camera.lookAt(0,0,0)};
const cv=$('c'),ptr=new Map(),ray=new THREE.Raycaster();let moved=0,pd=0;
cv.addEventListener('webglcontextlost',e=>{e.preventDefault();msg('توقفت الرسوم مؤقتًا… جارٍ استعادتها')});
cv.addEventListener('webglcontextrestored',()=>{msg('عادت ساحة المعركة للعمل')});
cv.addEventListener('pointerdown',e=>{cv.setPointerCapture(e.pointerId);ptr.set(e.pointerId,{x:e.clientX,y:e.clientY});if(ptr.size==1)moved=0;pd=0});
cv.addEventListener('pointermove',e=>{const p=ptr.get(e.pointerId);if(!p)return;const dx=e.clientX-p.x,dy=e.clientY-p.y;
 if(ptr.size==1){moved+=Math.abs(dx)+Math.abs(dy);th-=dx*.006;ph=Math.min(1.55,Math.max(.06,ph-dy*.007))}
 else if(ptr.size==2){moved+=99;const o=[...ptr.entries()].find(([i])=>i!=e.pointerId)[1],d=Math.hypot(e.clientX-o.x,e.clientY-o.y);if(pd)rad=Math.min(90,Math.max(6,rad*pd/d));pd=d}
 p.x=e.clientX;p.y=e.clientY;cam()});
cv.addEventListener('pointerup',e=>{ptr.delete(e.pointerId);if(moved<8&&!ptr.size){const r=cv.getBoundingClientRect();
 ray.setFromCamera({x:(e.clientX-r.left)/r.width*2-1,y:-((e.clientY-r.top)/r.height)*2+1},camera);
 const h=world&&ray.intersectObjects(world.children,true).find(i=>i.instanceId!==undefined||i.object.userData.u||i.object.userData.q!==undefined);
 if(h){const d=h.instanceId!==undefined?h.object.userData.tl[h.instanceId]:h.object.userData.u||h.object.userData;click(d.q,d.r)}}});
cv.addEventListener('pointercancel',e=>ptr.delete(e.pointerId));
cv.addEventListener('wheel',e=>{e.preventDefault();rad=Math.min(90,Math.max(6,rad+e.deltaY*.018));cam()},{passive:false});
const fit=()=>{const w=Math.max(1,document.body.clientWidth),h=Math.max(1,document.body.clientHeight);renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()};
if(window.ResizeObserver)new ResizeObserver(fit).observe(document.body);else window.addEventListener('resize',fit,{passive:true});fit();cam(true);
newGame();
preloadRealModels().catch(error=>{console.warn('3D model preload failed:',error);msg('تعذر تحميل النماذج المتقدمة؛ جرّب إعادة التحميل')});
// Start with a dedicated welcome screen; the stage selector opens after entry.
bk=1;$('st').hidden=true;$('ov').hidden=true;$('welcome').hidden=false;$('accountForm').hidden=true;$('welcomeChoices').hidden=false;$('minePreview').hidden=true;menu();
window.addEventListener('pageshow',e=>{if(e.persisted){$('st').hidden=true;$('welcome').hidden=true;$('ov').hidden=false;$('minePreview').hidden=true;menu()}});
const gameClock=new THREE.Clock();
(function loop(){requestAnimationFrame(loop);if(document.hidden)return;const t=performance.now()/1000,delta=Math.min(gameClock.getDelta(),.05);cam();
 for(const v of mines){v.cry.rotation.y=t*.55;v.cry.position.y=.28+Math.sin(t*1.7+v.q)*.025;if(v.mineFlag)v.mineFlag.opacity=1}
 for(const x of units){
  x.bar.quaternion.copy(camera.quaternion);
  if(x.modelParts)for(const part of x.modelParts)if(part.mixer)part.mixer.update(delta);
  if(!x.animMoving)x.o.position.y=hgt(x.q,x.r)+Math.sin(t*2.1+(x.animPhase||0))*.012;
  if(x.horseRig){const rig=x.horseRig,phase=t*10+rig.phase,target=rig.walking?1:0;rig.walkMix+=(target-rig.walkMix)*.16;
   rig.legs.forEach((leg,i)=>{const swing=Math.sin(phase+((i===0||i===3)?0:Math.PI));leg.rotation.z=swing*.68*rig.walkMix+Math.sin(t*1.7+rig.phase+i)*.012*(1-rig.walkMix);if(leg.userData.knee)leg.userData.knee.rotation.z=Math.max(0,swing)*.48*rig.walkMix});
   rig.tail.rotation.z=Math.sin(t*2.2+rig.phase)*.15;rig.root.position.y=Math.sin(t*2+rig.phase)*.012;
  }
 }
 for(const x of castles)x.bar.quaternion.copy(camera.quaternion);if(sh>0){renderer.shadowMap.needsUpdate=true;sh--}
 renderer.render(scene,camera)})();
