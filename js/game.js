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
const H={g:.3,f:.3,m:.62},C={g:0x91a477,f:0x687957,m:0x999184};
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(35,1,.5,220);
let renderer;
try { renderer=new THREE.WebGLRenderer({canvas:$('c'),antialias:true,powerPreference:'high-performance'}); }
catch(error) { const panel=$('bootError'), text=$('bootErrorText'); if(text) text.textContent='هذا الجهاز لم يتمكن من تشغيل الرسوم ثلاثية الأبعاد. جرّب متصفحًا أحدث.'; if(panel) panel.hidden=false; throw error; }
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.04;renderer.outputEncoding=THREE.sRGBEncoding;renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.7));
renderer.setSize(window.innerWidth,window.innerHeight,false);
scene.add(new THREE.HemisphereLight(0xe9eadc,0x514b3c,.72));
scene.add(new THREE.AmbientLight(0x77775f,.22));
const fillLight=new THREE.DirectionalLight(0xc9d8ed,.24);fillLight.position.set(-7,8,-5);scene.add(fillLight);
const sun=new THREE.DirectionalLight(0xfff0d7,1.1);sun.position.set(6,12,5);sun.castShadow=true;
sun.shadow.radius=4;sun.shadow.bias=-0.00018;sun.shadow.mapSize.set(1536,1536);Object.assign(sun.shadow.camera,{left:-15,right:15,top:15,bottom:-15});scene.add(sun);
const setBg=()=>{const c=new THREE.Color(getComputedStyle(document.body).getPropertyValue('--bg').trim());scene.background=c;scene.fog=new THREE.Fog(c,60,120)};
setBg();const colorScheme=matchMedia('(prefers-color-scheme: dark)');if(colorScheme.addEventListener)colorScheme.addEventListener('change',setBg);else if(colorScheme.addListener)colorScheme.addListener(setBg);
const mk3=(o)=>new THREE.MeshBasicMaterial(Object.assign({transparent:true,opacity:.5,depthWrite:false},o));
const mats={mv:mk3({color:0x35c8ff}),at:mk3({color:0xff3b30,opacity:.7}),se:mk3({color:0xffffff,opacity:.55})};
let world,tiles,units,castles,G,turn,sel,busy,over,diff=1,R=5,lvl=0,SV={coins:0,cl:0,perks:{},res:{},daily:''},mines=[],sh=3;
try{const old=JSON.parse(localStorage.getItem('km')||'{}');if(old&&typeof old==='object'){SV.coins=Math.max(0,Math.min(999999,Number(old.coins)||0));SV.cl=Math.max(0,Math.min(100,Number(old.cl)||0));SV.perks=old.perks&&typeof old.perks==='object'?old.perks:{};SV.res=old.res&&typeof old.res==='object'?old.res:{};SV.daily=typeof old.daily==='string'?old.daily:''}}catch(e){try{localStorage.removeItem('km')}catch(_){}}
SV.perks=SV.perks&&typeof SV.perks==='object'?SV.perks:{};SV.res=SV.res&&typeof SV.res==='object'?SV.res:{};for(const k of ['gold','smith','guard','vip'])SV.perks[k]=SV.perks[k]?1:0;for(const k of Object.keys(T))SV.res[k]=Math.max(0,Math.min(99,Math.floor(Number(SV.res[k])||0)));
const save=()=>{try{localStorage.setItem('km',JSON.stringify({v:2,coins:SV.coins,cl:SV.cl,perks:SV.perks,res:SV.res,daily:SV.daily}))}catch(e){msg('تعذر حفظ التقدم على هذا الجهاز.')}};
let pg=Math.min(9,SV.cl/10|0);
const BI=['المروج الخضراء','السهل العظيم','شتاء الحديد','رمال الحصون','الغابة العميقة','الأرض الرمادية','ساحل العواصف','المرتفعات','الوادي الغارق','كينجسمور'],
TH=[{},{g:0x8aa05a},{g:0xdce7ee,f:0x6f9a8c,m:0x8d99a6},{g:0xcaa862,f:0x8a8f4a,m:0xa08060},{g:0x5f8a4a,f:0x2f5a3a,m:0x6a6e78},{g:0x58555c,f:0x5a3a2a,m:0x3a3a42},{g:0x6f9aa0,f:0x3f6f6a,m:0x7a8a96},{g:0x9a9a8a,f:0x6a7a52,m:0x8a8478},{g:0x4f8a6a,f:0x2a6a4a,m:0x607a80},{g:0x6a9a4f}];
const LV=Array.from({length:100},(_,i)=>{const b=i/10|0;return{n:`${BI[b]} ${i%10+1}`,R:i<15?11:i<40?12:i<70?13:14,d:i<20?0:i<55?1:2,g:30,e:12+Math.round(i*1.3),c:TH[b],o:i%10==9?'معركة الزعيم':'اهزم القلعة الحمراء'}});
const SO=[['S',40],['A',55],['K',90]],RECRUIT_COIN_COST={S:40,A:55,K:90};
function makeTerrainTexture(kind){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=512;
 const ctx=canvas.getContext('2d');
 const base=kind==='g'?'#d9dfc5':kind==='f'?'#c5d0b4':'#c9c4b8';
 ctx.fillStyle=base;ctx.fillRect(0,0,256,256);
 let seed=kind==='g'?1717:kind==='f'?4141:7979;
 const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
 const palette=kind==='g'?['#a8b984','#b8c48e','#dce2c4','#788f5a','#c9d1a5']:
   kind==='f'?['#71835f','#86956d','#a0aa7d','#596e4e','#bcc29a']:
   ['#a29d91','#b8b2a5','#8c887f','#d3cfc3','#77766f'];
 for(let i=0;i<2600;i++){
  const x=rand()*512,y=rand()*512,r=.8+rand()*5.5;
  ctx.globalAlpha=.10+rand()*.16;ctx.fillStyle=palette[(rand()*palette.length)|0];
  ctx.beginPath();ctx.ellipse(x,y,r,r*(.35+rand()*.6),rand()*Math.PI,0,Math.PI*2);ctx.fill();
 }
 if(kind!=='m'){
  for(let i=0;i<780;i++){
   const x=rand()*512,y=rand()*512;
   ctx.globalAlpha=.18+rand()*.2;ctx.strokeStyle=palette[(rand()*palette.length)|0];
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
 const tex=new THREE.CanvasTexture(canvas);tex.encoding=THREE.sRGBEncoding;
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
 const palette=[0x535d62,0x667176,0x788184,0x8c9290,0xa6aaa2,0x6b655d,0x97958b];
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
 peak(-.03,.02,.53,1.18,8,.18);
 peak(-.34,.22,.34,.76,7,.62);
 peak(.34,-.23,.31,.68,7,.32);
 peak(.20,.38,.22,.43,6,.12);
 for(let i=0;i<7;i++){
  const a=i*Math.PI*2/7,r=.55+rnd()*.08;
  peak(Math.cos(a)*r,Math.sin(a)*r,.105+rnd()*.06,.16+rnd()*.20,5,rnd()*2);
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
 inst(new THREE.CylinderGeometry(.055,.078,.42,16),new THREE.MeshStandardMaterial({color:0x513b28,roughness:1}),tr,-.10);inst(new THREE.ConeGeometry(.29,.64,16),new THREE.MeshStandardMaterial({color:0x2f5133,roughness:.98}),tr,.22);inst(new THREE.ConeGeometry(.245,.56,16),new THREE.MeshStandardMaterial({color:0x41633a,roughness:.97}),tr,.48);inst(new THREE.ConeGeometry(.19,.46,16),new THREE.MeshStandardMaterial({color:0x58754a,roughness:.96}),tr,.70);inst(new THREE.ConeGeometry(.12,.33,14),new THREE.MeshStandardMaterial({color:0x748b58,roughness:.95}),tr,.90);const rockMaterial=new THREE.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:.98,metalness:0});
 inst(makeMountainGeometry(),rockMaterial,mt);
 const isl=new THREE.Mesh(new THREE.CylinderGeometry(1.732*R+1.4,1.732*R+1.7,.5,6),new THREE.MeshStandardMaterial({color:0xcdb98a,roughness:1}));isl.rotation.y=Math.PI/6;isl.position.y=-.2;isl.receiveShadow=true;isl.matrixAutoUpdate=false;isl.updateMatrix();world.add(isl)}
function merge(parts,o,u){const by=new Map();for(const[g,m,x]of parts){const c=g.clone().applyMatrix4(x);g.dispose();if(!by.has(m))by.set(m,[]);by.get(m).push(c)}
 for(const[m,gs]of by){const P=[],N=[],I=[];let off=0;for(const g of gs){P.push(...g.attributes.position.array);N.push(...g.attributes.normal.array);const ix=g.index.array;for(let i=0;i<ix.length;i++)I.push(ix[i]+off);off+=g.attributes.position.count;g.dispose()}
  const B=new THREE.BufferGeometry();B.setAttribute('position',new THREE.Float32BufferAttribute(P,3));B.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));B.setIndex(I);const e=new THREE.Mesh(B,m);e.castShadow=true;e.userData.u=u;o.add(e)}sh=3}
const _B=(w,h,d)=>new THREE.BoxGeometry(w,h,d),_Y=(a,b,h,n=18)=>new THREE.CylinderGeometry(a,b,h,n),_S=(r,pc)=>new THREE.SphereGeometry(r,24,16,0,6.283,0,pc||3.1416),_C=(r,h,n=16)=>new THREE.ConeGeometry(r,h,n);
const MODELS={
S:({add,m,sk,st,wd,dk,gd})=>{
 [-1,1].forEach(z=>{add(_Y(.06,.07,.1),dk,.05,0,z*.08);add(_Y(.055,.065,.2),st,.2,0,z*.08);add(_S(.08),st,.28,.02,z*.08,0,1,.8,1);add(_S(.075),st,.7,0,z*.2,0,1,.75,1);add(_Y(.04,.035,.22),st,.54,0,z*.21)});
 add(_Y(.14,.17,.34),st,.5);add(_B(.04,.3,.22),m,.48,.15);add(_B(.04,.3,.22),m,.48,-.15);add(_C(.2,.2,12),m,.3);add(_Y(.175,.175,.04),gd,.36);
 add(_S(.1),sk,.84);add(_Y(.17,.17,.02),st,.9);add(_S(.115,1.5708),st,.9);add(_B(.015,.08,.02),st,.84,.11);
 add(_Y(.2,.2,.04,18),m,.52,.12,-.22,1.5708);add(_S(.055),gd,.52,.15,-.22);
 add(_B(.02,.46,.05),st,.8,.1,.22);add(_B(.04,.03,.16),gd,.56,.1,.22);add(_Y(.015,.015,.1,6),wd,.5,.1,.22);add(_S(.025),gd,.43,.1,.22)},
A:({add,m,sk,st,wd,dk})=>{
 [-1,1].forEach(z=>{add(_Y(.05,.055,.28),dk,.17,0,z*.06);add(_Y(.06,.06,.08),wd,.04,0,z*.06);add(_Y(.035,.03,.22),m,.5,0,z*.17)});
 add(_Y(.12,.16,.34),m,.46);add(_C(.18,.18,12),m,.28);add(_Y(.165,.165,.035),dk,.38);add(_Y(.15,.2,.1),m,.64);
 add(_S(.1),sk,.78);add(_C(.14,.22),m,.94,-.02);
 add(new THREE.TorusGeometry(.38,.022,6,18,Math.PI),wd,.55,.26,0,-1.5708);add(_Y(.006,.006,.76,4),dk,.55,.26);add(_B(.5,.014,.014),wd,.55,.12);add(_C(.022,.07,6),st,.55,.4,0,-1.5708);
 add(_Y(.05,.045,.34),wd,.56,-.15,.08,.3);[0,1].forEach(i=>add(_C(.03,.08,6),m,.78,-.2+i*.03,.08+i*.02,.3))},
K:({add,m,sk,st,wd,hs,dk,gd})=>{
 add(_S(.3),hs,.52,0,0,0,1.3,.8,.72);add(_S(.2),hs,.56,.32,0,0,1,1.1,1.05);add(_S(.2),hs,.56,-.3);
 // The horse legs are attached as separate pivots below, so they can animate smoothly.

 add(_Y(.1,.14,.4),hs,.82,.44,0,-.6);add(_B(.3,.14,.13),hs,.97,.64,0,-.5);add(_B(.1,.09,.1),dk,.9,.78,0,-.5);add(_B(.16,.07,.12),st,1.02,.66,0,-.5);
 add(_C(.03,.1,6),hs,1.1,.55,.05);add(_C(.03,.1,6),hs,1.1,.55,-.05);add(_B(.03,.34,.05),dk,.95,.4,0,-.6);add(_C(.07,.36,7),dk,.4,-.5,0,2.4);
 [-1,1].forEach(z=>{add(_B(.52,.3,.02),m,.45,-.02,z*.215);add(_B(.54,.03,.03),gd,.31,-.02,z*.22)});
 add(_B(.3,.06,.28),dk,.78,-.02);add(_B(.3,.12,.24),m,.82,-.15);
 [-1,1].forEach(z=>{add(_Y(.06,.05,.3),st,.7,0,z*.17);add(_Y(.06,.06,.1),dk,.52,.03,z*.17);add(_S(.09),st,1.16,0,z*.2,0,1,.7,1);add(_Y(.045,.04,.26),st,1,0,z*.2)});
 add(_Y(.15,.18,.38,12),st,1,-.02);add(_B(.04,.34,.26),m,.98,.14);add(_B(.04,.34,.26),m,.98,-.18);add(_Y(.185,.185,.04,12),gd,.84,-.02);
 add(_Y(.11,.12,.2,12),st,1.36,-.02);add(_S(.115,1.5708),st,1.46,-.02);add(_B(.02,.025,.12),dk,1.37,.1);add(_B(.02,.12,.02),dk,1.34,.11);
 add(_B(.12,.05,.04),m,1.55,-.02);add(_C(.05,.26,6),m,1.65,-.03,0,.25);add(_B(.03,.42,.34),m,.98,-.22,0,.12);
 add(_B(.26,.36,.04),m,.96,.02,-.31);add(_B(.04,.28,.05),gd,.96,.02,-.34);add(_B(.18,.04,.05),gd,1.02,.02,-.34);add(_C(.13,.12,4),m,.74,.02,-.31,3.1416,1,1,.3);
 add(_B(1.15,.035,.035),wd,1.1,.5,.24,-.04);add(_C(.035,.16,6),st,1.05,1.12,.24,-1.62);add(_Y(.07,.04,.08),st,1.08,-.05,.24,1.5708);add(_B(.22,.12,.015),m,1.14,.88,.24);add(_B(.22,.02,.02),gd,1.2,.88,.24);add(_B(.03,.4,.03),st,.7,-.2,.17,-1.2)}
};
let bk=1,shopUnlockAt=performance.now()+2200;
function deploy(){let n=0;for(const t of['K','A','S'])for(let i=SV.res[t]||0;i>0&&n<5;i--){if(!spawn(0,t,1))return;n++;const g=units[units.length-1];g.res=1;g.done=g.moved=false;shade(g)}}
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

function gen(){for(;;){const t=new Map();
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
function shade(u){const h=u.s==0&&!u.done?0x1c3558:0;u.o.children.forEach(e=>e.material&&e.material.emissive.setHex(h))}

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
 const avoid=castles.map(c=>({q:c.q,r:c.r}));
 const candidates=[...tiles.values()].filter(t=>t.ty==='g'&&!t.mine&&dist(t,avoid[0])>2&&dist(t,avoid[1])>2&&dist(t,{q:0,r:0})>1);
 candidates.sort((a,b)=>((a.q*19+a.r*31)%37)-((b.q*19+b.r*31)%37));
 const chosen=[];for(const t of candidates){if(chosen.every(p=>dist(p,t)>1)){chosen.push(t);if(chosen.length>=6)break}}
 chosen.forEach((t,i)=>{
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
  group.position.copy(pos(t.q,t.r,H.g+.01));group.scale.setScalar(.68);group.rotation.y=(i%3)*.65;world.add(group);
 });
}
function mkUnit(s,t,q,r){const u=Object.assign({t,s,q,r,mx:T[t].hp,moved:true,done:true,lv:1,trav:0},T[t],s&&diff==2?{atk:T[t].atk+1}:{}),o=u.o=new THREE.Group();
 const m=new THREE.MeshStandardMaterial({color:s===PLAYER_SIDE?TEAM_COLORS[0]:TEAM_COLORS[1],roughness:.46,metalness:.08}),sk=new THREE.MeshStandardMaterial({color:0xf2d6b5,roughness:.7});
 const parts=[],dk=new THREE.MeshStandardMaterial({color:0x2b2b30,roughness:.7}),gd=new THREE.MeshStandardMaterial({color:0xd4af37,metalness:.5,roughness:.3}),add=(g,mt,y,x=0,z=0,rz=0,sx=1,sy=1,sz=1,ry=0)=>{parts.push([g,mt,new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(0,ry,rz)),new THREE.Vector3(sx,sy,sz))])};
 const st=new THREE.MeshStandardMaterial({color:0xb9c1cc,metalness:.45,roughness:.3}),wd=new THREE.MeshStandardMaterial({color:0x6b4a2b}),hs=new THREE.MeshStandardMaterial({color:s?0x4a2f23:0xe9e4da,roughness:.6}),bs=()=>add(new THREE.CylinderGeometry(.42,.42,.06,20),m,.03);
 bs();MODELS[t]({add,m,sk,st,wd,hs,dk,gd});
 // Extra forged details: layered armor, trim, insignia and class-specific gear.
 add(_S(.115),gd,.61,.155,0,0,1,.42,1);add(_B(.055,.25,.025),gd,.55,-.02,.205);
 add(_B(.19,.045,.18),dk,.34,0,0);add(_S(.045),gd,.38,.17,.02);
 if(t==='S'){
  add(_B(.30,.36,.075),wd,.48,.20,.24,-.08);add(_B(.34,.035,.09),gd,.66,.20,.24,-.08);add(_B(.34,.035,.09),gd,.30,.20,.24,-.08);
  add(_B(.035,.31,.025),gd,.48,.20,.285);add(_B(.18,.035,.025),gd,.48,.20,.285);
  add(_B(.045,.48,.045),st,.82,.25,.19,-.12);add(_B(.21,.045,.055),gd,.60,.25,.19,-.12);add(_S(.045),gd,1.05,.28,.19);
  add(_C(.07,.20,6),gd,1.02,0,0);add(_B(.15,.06,.13),gd,.92,0,0);
 }else if(t==='A'){
  add(_Y(.035,.035,.36,7),wd,.50,-.27,.02,.15);add(_C(.025,.16,5),st,.72,-.27,.02,.15);
  add(_B(.12,.22,.10),wd,.42,-.18,-.19);add(_B(.10,.025,.10),gd,.55,-.18,-.19);
  for(let i=0;i<3;i++)add(_B(.018,.30,.018),st,.66+i*.035,-.20+i*.035,-.19,.12);
  add(_S(.045),gd,.84,.08,-.12);
 }else{
  add(_B(.38,.42,.08),st,.83,.10,.18,-.06);add(_B(.40,.045,.10),gd,1.02,.10,.18,-.06);add(_B(.40,.045,.10),gd,.64,.10,.18,-.06);
  add(_B(.08,.27,.06),gd,.78,.10,.23);add(_C(.08,.20,7),m,1.26,.02,0);
  add(_B(.16,.32,.055),st,.77,-.22,-.20,-.1);add(_B(.20,.035,.06),gd,.60,-.22,-.20);
  add(_B(.035,.5,.035),st,1.04,.38,.02,-.18);add(_C(.035,.17,6),gd,1.31,.40,.02,-.18);
 }
 merge(parts,o,u);if(t==='K')u.horseRig=makeHorseRig(o,s);u.animPhase=Math.random()*6.28;u.bar=mkBar(t=='K'?2.05:1.4);o.add(u.bar);setBar(u);o.position.copy(pos(q,r,hgt(q,r)));world.add(o);shade(u);return u}

function mkCastle(s,q,r){const c={isC:true,n:'Keep',s,q,r,hp:24,mx:24,atk:0,rg:0},o=c.o=new THREE.Group();
 const m=new THREE.MeshStandardMaterial({color:s===PLAYER_SIDE?TEAM_COLORS[0]:TEAM_COLORS[1],roughness:.5,metalness:.06}),st=new THREE.MeshStandardMaterial({color:0xb8b4aa,roughness:.8}),gd=new THREE.MeshStandardMaterial({color:0xd4af37,metalness:.5,roughness:.32});
 const add=(g,mt,x,y,z)=>{const e=new THREE.Mesh(g,mt);e.position.set(x,y,z);e.castShadow=true;e.userData.u=c;o.add(e)};
 add(new THREE.BoxGeometry(.95,.5,.95),st,0,.25,0);for(let i=0;i<8;i++){const a=i*Math.PI/4;add(new THREE.BoxGeometry(.13,.1,.13),st,Math.cos(a)*.45,.55,Math.sin(a)*.45)}
 for(const[x,z]of[[-.38,-.38],[.38,-.38],[-.38,.38],[.38,.38]]){add(new THREE.CylinderGeometry(.16,.16,.9,8),st,x,.45,z);add(new THREE.ConeGeometry(.2,.3,8),m,x,1.05,z)}
  add(new THREE.BoxGeometry(.5,.8,.5),st,0,.6,0);add(new THREE.ConeGeometry(.42,.45,4),m,0,1.22,0);add(new THREE.BoxGeometry(.03,.5,.03),st,0,1.7,0);add(new THREE.BoxGeometry(.32,.18,.02),m,.17,1.82,0);add(new THREE.BoxGeometry(.26,.32,.05),new THREE.MeshStandardMaterial({color:0x2b2b30}),0,.16,.49);
  // Crenellated walls, arched gate trim, slit windows and a royal banner.
  for(let i=0;i<8;i++){const a=i*Math.PI/4,x=Math.cos(a)*.53,z=Math.sin(a)*.53;add(new THREE.BoxGeometry(.12,.16,.15),st,x,.62,z)}
  for(const[x,z]of[[-.38,-.38],[.38,-.38],[-.38,.38],[.38,.38]]){add(new THREE.BoxGeometry(.035,.34,.035),new THREE.MeshStandardMaterial({color:0x777f8b,metalness:.45}),x,.5,z);add(new THREE.BoxGeometry(.20,.035,.20),gd,x,.91,z)}
  add(new THREE.BoxGeometry(.34,.045,.04),gd,0,.54,.49);add(new THREE.BoxGeometry(.035,.29,.035),gd,0,.38,.51);
  const banner=new THREE.Mesh(new THREE.PlaneGeometry(.48,.32),new THREE.MeshStandardMaterial({color:s?0x9f352d:0x285ca3,side:THREE.DoubleSide,roughness:.85}));banner.position.set(.22,1.48,.02);banner.rotation.y=-.12;banner.castShadow=true;o.add(banner);
  add(new THREE.BoxGeometry(.05,.05,.05),gd,.22,1.68,.02);
  // Sculpted entrance, corner stonework and a raised roofline make the keep read as a castle at mobile scale.
  add(new THREE.BoxGeometry(.40,.08,.12),gd,0,.80,.47);add(new THREE.BoxGeometry(.11,.44,.08),st,0,.31,.49);
  add(new THREE.BoxGeometry(.18,.08,.10),new THREE.MeshStandardMaterial({color:0x332b28}),0,.20,.51);
  for(let i=0;i<3;i++){const b=new THREE.Mesh(new THREE.BoxGeometry(.10,.16,.10),st);b.position.set(-.22+i*.22,.77,.38);b.castShadow=true;b.userData.u=c;o.add(b)}
 c.bar=mkBar(2.1);o.add(c.bar);setBar(c);o.position.copy(pos(q,r,.3));world.add(o);castles.push(c)}

function reach(u){const d=new Map([[K(u.q,u.r),0]]),qu=[[u.q,u.r]];
 while(qu.length){const[a,b]=qu.shift(),c=d.get(K(a,b));
  for(const[x,y]of D){const q=a+x,r=b+y;if(!free(q,r,u))continue;const n=c+(T0(q,r).ty=='f'?2:1);
   if(n<=u.mv&&n<(d.get(K(q,r))??99)){d.set(K(q,r),n);qu.push([q,r])}}}return d}

async function go(u,q,r){const a=pos(u.q,u.r,hgt(u.q,u.r)),b=pos(q,r,hgt(q,r));u.trav=dist(u,{q,r});u.q=q;u.r=r;
 const dx=b.x-a.x,dz=b.z-a.z;u.o.rotation.y=Math.atan2(dx,dz);
 if(u.horseRig){u.horseRig.walking=true;u.animMoving=true}else u.animMoving=true;
 await tw(470,k=>{u.o.position.lerpVectors(a,b,k);u.o.position.y+=Math.sin(k*Math.PI)*.20});
 if(u.horseRig)u.horseRig.walking=false;u.animMoving=false;
 const tile=T0(q,r);
 if(tile.mine&&u.t==='K'){
  const previous=tile.mineOwner??null;
  if(previous!==u.s){claim(u.s,q,r,1,true);const reward=previous===null?45:60;G[u.s]+=reward;msg(`احتل الفارس منجم الذهب! +${reward} ذهب · +8 كل دور`)}
  else{claim(u.s,q,r,1,false);msg('المنجم تحت سيطرتك · +8 ذهب كل دور')}
 }else{claim(u.s,q,r,1,false);if(tile.mine)msg('هذا المنجم يحتاج فارسًا لاحتلاله')}
 if(tile.mine)showMinePreview(tile);ui()}
function flash(f){sh=3;const set=h=>f.o.children.forEach(e=>e.material&&e.material.emissive.setHex(h));set(0xffffff);setTimeout(()=>f.isC?set(0):shade(f),150)}
async function kill(x){await tw(300,k=>x.o.scale.setScalar(Math.max(.01,1-k)));world.remove(x.o);
 if(x.isC){over=true;finish(x.s==1)}else{units.splice(units.indexOf(x),1);if(x.res){SV.res[x.t]=Math.max(0,(SV.res[x.t]||0)-1);save()}const deadMaterials=new Set();x.o.traverse(e=>{if(e.geometry)e.geometry.dispose();const ms=Array.isArray(e.material)?e.material:[e.material];for(const m of ms)if(m)deadMaterials.add(m)});deadMaterials.forEach(m=>m.dispose())}}
async function hit(a,f){const p=a.o.position.clone(),d=pos(f.q,f.r).sub(pos(a.q,a.r)).setY(0).normalize().multiplyScalar(.35);
 await tw(200,k=>a.o.position.copy(p).addScaledVector(d,Math.sin(k*Math.PI)));
 const ch=a.ch&&a.trav>=2,n=dmg(a,f);f.hp-=n;setBar(f);flash(f);msg(`${a.t==='K'?'الفارس':a.t==='A'?'الرامي':'المبارز'} ${ch?'يهجم بقوة':'يضرب'} · ${n}`);
 if(f.hp<=0)await kill(f);else if(!f.isC&&dist(a,f)<=f.rg){a.hp-=Math.ceil(f.atk*(ch?1:.5));setBar(a);if(a.hp<=0)await kill(a)}
 a.done=a.moved=true;shade(a)}

let lastRecruitPayment='gold';
function spawn(s,t,fr){const c=castles[s],o=castles[1-s],f=D.map(([x,y])=>({q:c.q+x,r:c.r+y})).filter(p=>free(p.q,p.r)).sort((a,b)=>dist(a,o)-dist(b,o))[0];
 if(!f||units.filter(u=>u.s==s).length>=(R+6))return false;
 if(!fr){if(G[s]>=T[t].cost){G[s]-=T[t].cost;lastRecruitPayment='gold'}else if(s===0&&SV.coins>=RECRUIT_COIN_COST[t]){SV.coins-=RECRUIT_COIN_COST[t];lastRecruitPayment='coins';save()}else return false}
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

function show(){ui();for(const t of tiles.values())t.ov.visible=false;if(!sel)return;
 const on=(q,r,m)=>{const o=T0(q,r).ov;o.material=m;o.visible=true};
 for(const k of sel.mv.keys())on(...k.split(',').map(Number),mats.mv);sel.tg.forEach(f=>on(f.q,f.r,mats.at));on(sel.u.q,sel.u.r,mats.se)}
function select(u){if(!T0(u.q,u.r)?.mine)$('minePreview').hidden=true;const mv=u.moved?new Map():reach(u);mv.delete(K(u.q,u.r));const t=tg(u,u.q,u.r);
 if(u.moved&&!t.length){u.done=true;shade(u);sel=null;show();return}
 sel={u,mv,tg:t};msg(`${u.n} · ${u.hp}/${u.mx} صحة`);show()}
function click(q,r){if(busy||over||turn)return;const u=unitAt(q,r),tile=T0(q,r);
 if(sel){const f=sel.tg.find(x=>x.q==q&&x.r==r),a=sel.u;
  if(f){busy=true;sel=null;show();hit(a,f).then(()=>{busy=false;ui()});return}
  if(sel.mv.has(K(q,r))){busy=true;sel=null;show();go(a,q,r).then(()=>{busy=false;a.moved=true;select(a)});return}}
 if(tile&&tile.mine){showMinePreview(tile);return}
 if(u&&!u.s&&!u.done){select(u);if(tile&&tile.mine)showMinePreview(tile)}else if(tile&&tile.mine)showMinePreview(tile);else{sel=null;show()}}
const upc=u=>u.lv<2?14:28,upCoinCost=u=>upc(u)*4,upp=u=>(u.lv<2?85:60)+(SV.perks.smith?15:0),canUp=u=>u&&!u.s&&!u.done&&u.lv<3&&dist(u,castles[0])<=1&&(G[0]>=upc(u)||SV.coins>=upCoinCost(u));
function ui(){
 $('battleGold').textContent=`${G?G[0]:0}`;$('walletCoins').textContent=Number(SV.coins||0).toLocaleString('en-US');$('landPct').textContent=`${pct(0)}%`;
 $('gold').title=`ذهب المعركة ${G?G[0]:0} · رصيد العملات ${SV.coins||0} · دخل الجولة ${G?inc(0):0}`;
 $('rb').querySelectorAll('button').forEach(b=>{const k=b.dataset.t,goldOk=!!G&&G[0]>=T[k].cost,coinOk=SV.coins>=RECRUIT_COIN_COST[k];b.disabled=busy||over||turn||(!goldOk&&!coinOk);b.title=`${T[k].n} · ${T[k].cost} ذهب معركة أو ${RECRUIT_COIN_COST[k]} عملة متجر`;b.setAttribute('aria-label',b.title)});$('et').disabled=busy||over||turn;const su=sel&&sel.u,up=$('up');up.disabled=busy||over||turn||!canUp(su);up.innerHTML=`${icon('hammer')}<span>${su&&su.lv<3?`ترقية ${upc(su)}`:'تطوير'}</span>`;up.title=su&&su.lv<3?`التكلفة: ${upc(su)} ذهب معركة أو ${upCoinCost(su)} عملة متجر · نجاح ${upp(su)}%`:'اختر جنديًا قريبًا من القلعة';
 }
function finish(win){const L=LV[lvl];let p='سقطت قلعتك. أعد تنظيم جيشك وحاول من جديد.';
 if(win){const first=lvl>=SV.cl,rw=first?20+3*lvl:8+(lvl/5|0),total=rw+(SV.perks.vip?5:0);SV.coins+=total;if(first)SV.cl=Math.min(LV.length,lvl+1);save();p=`انتصار! +${total} عملة${lvl===LV.length-1?' · أكملت غزو الممالك':''}`}
 $('ot').textContent=win?'انتصار':'هزيمة';$('op').textContent=p;pg=Math.min(9,SV.cl/10|0);menu();$('ov').hidden=false;ui()}
function newGame(){if(world){scene.remove(world);const sharedMaterials=new Set([TM,FM,SM,RM,...Object.values(terrainMaterials),...Object.values(mats)]),battleMaterials=new Set();world.traverse(e=>{if(e.geometry&&!e.geometry.userData.keep)e.geometry.dispose();const ms=Array.isArray(e.material)?e.material:[e.material];for(const m of ms)if(m&&!sharedMaterials.has(m))battleMaterials.add(m)});battleMaterials.forEach(m=>m.dispose())}world=new THREE.Group();world.scale.setScalar(1.0);scene.add(world);
 const wt=new THREE.Mesh(new THREE.CircleGeometry(140,48),new THREE.MeshStandardMaterial({color:0x68725d,roughness:.96,metalness:0}));wt.rotation.x=-Math.PI/2;wt.position.y=-.08;wt.receiveShadow=true;wt.matrixAutoUpdate=false;wt.updateMatrix();world.add(wt);sh=3;{const b=R*2.45;Object.assign(sun.shadow.camera,{left:-b,right:b,top:b,bottom:-b});sun.shadow.camera.updateProjectionMatrix()}
 Object.assign(C,LV[lvl].c||{},{g:0x91a477,f:0x687957,m:0x999184});tiles=gen();units=[];castles=[];G=[LV[lvl].g+(SV.perks.gold?15:0)+(SV.perks.vip?12:0),LV[lvl].e];turn=0;sel=null;busy=false;over=false;
 buildMap();mkCastle(0,1-R,R-2);mkCastle(1,R-1,2-R);buildVillage();rad=18.5+(R-11)*1.8;cam(true);claim(0,castles[0].q,castles[0].r,2);claim(1,castles[1].q,castles[1].r,2);deploy();if(SV.perks.guard&&spawn(0,'S',1)){const g=units[units.length-1];g.done=g.moved=false;shade(g);G[0]+=10}msg(`${LV[lvl].n} · ${LV[lvl].o}`);ui()}

const RECRUIT_ICONS={
 S:'<svg viewBox="0 0 128 128" role="img" aria-label="المبارز"><defs><linearGradient id="s-bg" x2="0" y2="1"><stop stop-color="#52708c"/><stop offset=".54" stop-color="#243e58"/><stop offset="1" stop-color="#101d2b"/></linearGradient><linearGradient id="s-helm" x2=".25" y2="1"><stop stop-color="#fff9e8"/><stop offset=".28" stop-color="#cbd7da"/><stop offset=".72" stop-color="#8297a4"/><stop offset="1" stop-color="#425565"/></linearGradient><linearGradient id="s-gold2" x2="0" y2="1"><stop stop-color="#fff4bd"/><stop offset=".5" stop-color="#ddb45e"/><stop offset="1" stop-color="#8e5b28"/></linearGradient><linearGradient id="s-cloak" x2="0" y2="1"><stop stop-color="#3974a9"/><stop offset="1" stop-color="#142d4d"/></linearGradient></defs><circle cx="64" cy="64" r="62" fill="#0a111b" stroke="url(#s-gold2)" stroke-width="3"/><circle cx="64" cy="64" r="55" fill="url(#s-bg)" stroke="#a9bdc6" stroke-width="1.5"/><path d="M17 116q3-34 30-43l17-5 17 5q27 9 30 43" fill="url(#s-cloak)" stroke="#d6b879" stroke-width="2.5"/><path d="m31 113 12-31 21-8 21 8 12 31-15 9H46Z" fill="url(#s-helm)" stroke="#f3ddb0" stroke-width="2.5"/><path d="m40 63 2-31 22-19 22 19 2 31-10 20H50Z" fill="url(#s-helm)" stroke="#f8e8c1" stroke-width="2.8"/><path d="m36 38 13-25 15-7 15 7 13 25-15-10-13-9-14 10Z" fill="url(#s-gold2)" stroke="#70502e" stroke-width="2"/><path d="M42 58h44l-7 13H49Z" fill="#1b2c3a" stroke="#e6d09e" stroke-width="1.6"/><path d="M52 61h8m10 0h8" stroke="#fff0c4" stroke-width="3" stroke-linecap="round"/><path d="m30 87 34 13 34-13M64 83v34" fill="none" stroke="#e5c47c" stroke-width="2.5"/><path d="M92 37 108 18l5 4-15 22M91 47l12 8" fill="none" stroke="#fff0bd" stroke-width="3" stroke-linecap="round"/><path d="m103 18 8-8 1 13" fill="#d7b56d" stroke="#fff0bd" stroke-width="1.2"/><path d="M17 64h10m74 0h10" stroke="#e7c77f" stroke-width="2"/><circle cx="64" cy="8" r="3" fill="#fff2bc"/></svg>',
 A:'<svg viewBox="0 0 128 128" role="img" aria-label="رامي السهام"><defs><linearGradient id="a-bg" x2="0" y2="1"><stop stop-color="#6b8665"/><stop offset=".6" stop-color="#304c3c"/><stop offset="1" stop-color="#15271f"/></linearGradient><linearGradient id="a-hood" x2=".3" y2="1"><stop stop-color="#a8bd8a"/><stop offset=".4" stop-color="#5d805f"/><stop offset="1" stop-color="#263d31"/></linearGradient><linearGradient id="a-leather2" x2="0" y2="1"><stop stop-color="#e0c18a"/><stop offset="1" stop-color="#704b2e"/></linearGradient><linearGradient id="a-face" x2="0" y2="1"><stop stop-color="#f3d6a6"/><stop offset="1" stop-color="#a97651"/></linearGradient></defs><circle cx="64" cy="64" r="62" fill="#0c1712" stroke="#d6c18e" stroke-width="3"/><circle cx="64" cy="64" r="55" fill="url(#a-bg)" stroke="#b4c39b" stroke-width="1.5"/><path d="M15 116q4-34 34-45h30q30 11 34 45" fill="url(#a-hood)" stroke="#d5bd82" stroke-width="2.5"/><path d="M30 74q-9-35 8-53 11-13 27-13 27 0 35 27l-5 47-20 21-35-9Z" fill="#263d2c" stroke="#d5c18e" stroke-width="2.5"/><path d="M43 61q-4-25 5-34 8-8 18-7 17 2 20 20l-4 25-13 14H54Z" fill="url(#a-face)" stroke="#f3d6a6" stroke-width="1.6"/><path d="M32 47q4-37 35-39 24 4 34 31-17-14-35-14-18 0-34 22Z" fill="url(#a-hood)" stroke="#d9c28f" stroke-width="2.5"/><path d="M42 60h12m13 0h12" stroke="#3f3026" stroke-width="3" stroke-linecap="round"/><path d="M56 72q8 5 15 0" fill="none" stroke="#75452f" stroke-width="2.4" stroke-linecap="round"/><path d="m28 87 36 12 36-12-9 32H37Z" fill="url(#a-hood)" stroke="#d0b87f" stroke-width="2"/><path d="M103 12Q126 62 103 111" fill="none" stroke="url(#a-leather2)" stroke-width="5" stroke-linecap="round"/><path d="M103 12v99M28 50l88-4" stroke="#f3e3bd" stroke-width="2"/><path d="m112 42 12 4-12 5Z" fill="#f5dda1"/><path d="m30 88-13 25m67-25 15 25" stroke="#6c4b31" stroke-width="4" stroke-linecap="round"/><path d="M20 27 12 19m96 9 8-8" stroke="#e8d7ad" stroke-width="2.4" stroke-linecap="round"/></svg>',
 K:'<svg viewBox="0 0 128 128" role="img" aria-label="الفارس"><defs><linearGradient id="k-bg" x2="0" y2="1"><stop stop-color="#816746"/><stop offset=".6" stop-color="#403b32"/><stop offset="1" stop-color="#171c1c"/></linearGradient><linearGradient id="k-horse2" x2="0" y2="1"><stop stop-color="#e4bf88"/><stop offset=".48" stop-color="#a8794d"/><stop offset="1" stop-color="#5b3928"/></linearGradient><linearGradient id="k-armor2" x2="0" y2="1"><stop stop-color="#fff8e8"/><stop offset=".45" stop-color="#c5d0d5"/><stop offset="1" stop-color="#687b8c"/></linearGradient><linearGradient id="k-blue" x2="0" y2="1"><stop stop-color="#4b91cf"/><stop offset="1" stop-color="#173d70"/></linearGradient></defs><circle cx="64" cy="64" r="62" fill="#141a1a" stroke="#e1c27e" stroke-width="3"/><circle cx="64" cy="64" r="55" fill="url(#k-bg)" stroke="#b29a6d" stroke-width="1.5"/><path d="M10 88q8-29 42-29l18 9 20-10 22 14-7 22-20 2-7 23h-9l-4-20-22 5-9 17h-9l5-24-16 4Z" fill="url(#k-horse2)" stroke="#ecd09b" stroke-width="2.5"/><path d="m72 67 5-38 16-16 19 9-5 28-21 24Z" fill="url(#k-horse2)" stroke="#e2c08c" stroke-width="2.2"/><path d="m91 19 1-12 11 7m-17 20 13 2" fill="none" stroke="#4d3122" stroke-width="3" stroke-linecap="round"/><path d="M17 78q15-17 36-17l19 7-6 22-26 10-18-7Z" fill="url(#k-blue)" stroke="#e4c887" stroke-width="2.5"/><path d="m40 62 6-29 18-14 20 14 2 25-14 15-23-2Z" fill="url(#k-armor2)" stroke="#f6e6c2" stroke-width="2.5"/><path d="m43 37 20-22 21 22-12-4-9-11-12 13Z" fill="#e2c078" stroke="#73532e" stroke-width="1.7"/><path d="M49 48h29l-5 11H55Z" fill="#33475a"/><path d="M56 50h7m8 0h6" stroke="#fff0c7" stroke-width="2.5" stroke-linecap="round"/><path d="m82 31 27-25 5 5-27 27" fill="none" stroke="#e7ce8f" stroke-width="4" stroke-linecap="round"/><path d="m109 7 13-5-5 14" fill="#f5e4b7"/><path d="M20 99 13 119m61-18 8 19" stroke="#543a2a" stroke-width="5" stroke-linecap="round"/><path d="m11 80 15-6m68 2 17 8" stroke="#f1d49c" stroke-width="2" opacity=".8"/></svg>'
}
for(const k of['S','A','K']){const b=document.createElement('button');b.dataset.t=k;b.className='recruit-btn';b.title=`${T[k].n} · ${T[k].cost} ذهب معركة أو ${RECRUIT_COIN_COST[k]} عملة متجر`;b.setAttribute('aria-label',b.title);b.innerHTML=`<span class="unit-mark">${RECRUIT_ICONS[k]}</span><span class="unit-info"><span class="unit-cost">${icon('gold')}${T[k].cost}</span><span class="unit-wallet-cost">${icon('coin')}${RECRUIT_COIN_COST[k]}</span><span class="unit-stat">${icon('heart')}${T[k].hp}${icon('target')}${T[k].atk}</span></span>`;
 b.onclick=()=>{if(busy||over||turn)return;if(spawn(0,k)){msg(lastRecruitPayment==='coins'?'تم التجنيد باستخدام عملات المتجر':'تم التجنيد باستخدام ذهب المعركة');ui()}else msg('لا توجد مساحة أو رصيد كافٍ للتجنيد')};$('rb').appendChild(b)}
$('et').onclick=async()=>{if(busy||over||turn)return;sel=null;show();turn=1;busy=true;ui();await ai()};
$('ob')?.remove();$('cs').onclick=e=>{if(performance.now()<shopUnlockAt||!e.isTrusted||!$('st').hidden)return;bk=0;$('ov').hidden=true;$('st').hidden=false;store()};$('sb').onclick=()=>{$('st').hidden=true;if(bk){$('ov').hidden=false;menu()}else{$('ov').hidden=true}};
function menu(){const el=$('lv');el.innerHTML='';$('coins').innerHTML=`${icon('coin')}<b>${SV.coins.toLocaleString('en-US')}</b>${SV.perks.vip?icon('crown'):''}`;
 LV.slice(pg*10,pg*10+10).forEach((L,j)=>{const i=pg*10+j,b=document.createElement('button'),w=i<SV.cl;b.disabled=i>SV.cl;b.className=w?'on':'';
  b.innerHTML=`<span><strong>${String(i+1).padStart(2,'0')} · ${L.n}</strong><small>${L.o}</small></span><b>${w?'مفتوح':['سهل','متوسط','صعب'][L.d]}</b>`;
  b.onclick=()=>{lvl=i;diff=L.d;R=L.R;$('ov').hidden=true;newGame()};el.appendChild(b)});
 const nv=document.createElement('div');nv.className='row';[['السابق',-1],['التالي',1]].forEach(([t,d])=>{const b=document.createElement('button');b.textContent=`${t} (${pg+1}/10)`;b.disabled=pg+d<0||pg+d>9;b.onclick=()=>{pg+=d;menu()};nv.appendChild(b)});el.appendChild(nv)}
const PK=[[100,'صندوق البداية'],[550,'صندوق الحرب'],[1500,'خزانة الملك']],PR=[['gold','ذهب إضافي','+15 ذهبًا في بداية المعركة',150],['smith','حداد ماهر','فرصة ترقية أعلى',250],['guard','حارس مخضرم','مبارز مجاني في كل معركة',200]];
const VIP_COST=650,dayStamp=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
const card=(ico,title,detail,right)=>`<span class="card-icon">${icon(ico)}</span><span>${title}<small>${detail}</small></span><b>${right}</b>`;
function store(){$('sc').innerHTML=`${icon('coin')}<b>${SV.coins.toLocaleString('en-US')}</b>`;const a=$('packs'),b=$('perks'),sd=$('sold'),vip=$('vip'),daily=$('daily'),exchange=$('exchange');a.innerHTML=b.innerHTML=sd.innerHTML=vip.innerHTML=daily.innerHTML=exchange.innerHTML='';
 [[100,100],[500,500],[1000,1000]].forEach(([cost,amount])=>{const x=document.createElement('button');x.disabled=!G||over||SV.coins<cost;x.innerHTML=card('gold',`${cost} عملة متجر`,`${amount} ذهب معركة إضافي`,`${amount} ذهب`);x.onclick=()=>{if(!G||over||SV.coins<cost)return;SV.coins-=cost;G[0]+=amount;save();store();ui();$('sn').textContent=`تم تحويل ${cost} عملة إلى ${amount} ذهب معركة.`};exchange.appendChild(x)});
 const day=dayStamp(),claimed=SV.daily===day,db=document.createElement('button');db.disabled=claimed;db.innerHTML=card('gift',claimed?'تم استلام الهدية':'هدية مجانية',claimed?'ارجع غدًا':'هدية يومية للمملكة',claimed?'تم':'+35');db.onclick=()=>{if(SV.daily===dayStamp())return;SV.daily=dayStamp();SV.coins+=35;save();store();ui();$('sn').textContent='تمت إضافة 35 عملة إلى رصيدك.'};daily.appendChild(db);
 SO.forEach(([k,c])=>{const x=document.createElement('button');const ico=k==='S'?'sword':k==='A'?'bow':'horse';x.disabled=SV.coins<c;x.innerHTML=card(ico,T[k].n,`مملوك: ${SV.res[k]||0} · صحة ${T[k].hp} · هجوم ${T[k].atk}`,`${c} عملة`);x.onclick=()=>{if(SV.coins<c)return;SV.coins-=c;SV.res[k]=(SV.res[k]||0)+1;save();store();ui()};sd.appendChild(x)});
 PK.forEach(([n,p],i)=>{const x=document.createElement('button'),art=['money-jar','small-treasure','overflow-treasure'][i],tier=['الباقة الأولى','الباقة الثانية','الباقة الثالثة'][i];x.className=`coin-pack coin-pack--${i+1}`;x.setAttribute('aria-label',`${tier}: ${n} عملة تجريبية`);x.innerHTML=card(art,`${n.toLocaleString('en-US')} عملة`,p,tier);x.onclick=()=>{SV.coins+=n;save();store();ui();$('sn').textContent='تمت إضافة العملات التجريبية دون دفع أموال.'};a.appendChild(x)});
 const v=document.createElement('button'),hasVip=!!SV.perks.vip;v.disabled=hasVip||SV.coins<VIP_COST;v.innerHTML=card('crown',hasVip?'VIP مفعّل':'التاج الملكي',hasVip?'مزاياك دائمة':'+12 ذهبًا عند البداية · +5 عملات عند الفوز',hasVip?'مملوك':`${VIP_COST} عملة`);v.onclick=()=>{if(SV.coins<VIP_COST||SV.perks.vip)return;SV.coins-=VIP_COST;SV.perks.vip=1;save();store();ui()};vip.appendChild(v);
 PR.forEach(([k,n,d,c])=>{const x=document.createElement('button'),own=SV.perks[k],ic=k==='gold'?'gold':k==='smith'?'hammer':'shield';x.disabled=!!own||SV.coins<c;x.innerHTML=card(ic,n,d,own?'مملوك':`${c} عملة`);x.onclick=()=>{if(SV.coins<c)return;SV.coins-=c;SV.perks[k]=1;save();store();ui()};b.appendChild(x)});
 ui();}
menu();
$('up').onclick=()=>{const u=sel&&sel.u;if(busy||over||turn||!canUp(u))return;const c=upc(u),walletCost=upCoinCost(u),ok=Math.random()<upp(u)/100;let paid='gold';if(G[0]>=c)G[0]-=c;else{SV.coins-=walletCost;paid='coins';save()}
 if(ok){u.lv++;u.mx+=3;u.hp=Math.min(u.mx,u.hp+4);u.atk++;if(u.lv==3)u.mv++;u.o.scale.setScalar(1+.14*(u.lv-1));setBar(u);flash(u);msg(`تم تطوير ${u.n} إلى المستوى ${u.lv}`)}
 else msg(`فشلت الترقية · خُصم ${paid==='gold'?c+' ذهب معركة':walletCost+' عملة متجر'}`);
 u.done=u.moved=true;shade(u);sel=null;show()};

let th=-.55,ph=.95,rad=20;const cam=(snap=false)=>{const target=new THREE.Vector3(rad*Math.sin(ph)*Math.sin(th),rad*Math.cos(ph),rad*Math.sin(ph)*Math.cos(th));if(snap||camera.position.lengthSq()<.001)camera.position.copy(target);else camera.position.lerp(target,.16);camera.lookAt(0,0,0)};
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
// Startup is always the level list. The store is available only after the player enters a battle.
bk=1;$('st').hidden=true;$('ov').hidden=false;$('minePreview').hidden=true;menu();
window.addEventListener('pageshow',e=>{if(e.persisted){bk=1;$('st').hidden=true;$('ov').hidden=false;$('minePreview').hidden=true;menu()}});
(function loop(){requestAnimationFrame(loop);if(document.hidden)return;const t=performance.now()/1000;cam();
 for(const v of mines){v.cry.rotation.y=t*.55;v.cry.position.y=.28+Math.sin(t*1.7+v.q)*.025;if(v.mineFlag)v.mineFlag.opacity=1}
 for(const x of units){
  x.bar.quaternion.copy(camera.quaternion);
  if(!x.animMoving)x.o.position.y=hgt(x.q,x.r)+Math.sin(t*2.1+(x.animPhase||0))*.012;
  if(x.horseRig){const rig=x.horseRig,phase=t*10+rig.phase,target=rig.walking?1:0;rig.walkMix+=(target-rig.walkMix)*.16;
   rig.legs.forEach((leg,i)=>{const swing=Math.sin(phase+((i===0||i===3)?0:Math.PI));leg.rotation.z=swing*.68*rig.walkMix+Math.sin(t*1.7+rig.phase+i)*.012*(1-rig.walkMix);if(leg.userData.knee)leg.userData.knee.rotation.z=Math.max(0,swing)*.48*rig.walkMix});
   rig.tail.rotation.z=Math.sin(t*2.2+rig.phase)*.15;rig.root.position.y=Math.sin(t*2+rig.phase)*.012;
  }
 }
 for(const x of castles)x.bar.quaternion.copy(camera.quaternion);if(sh>0){renderer.shadowMap.needsUpdate=true;sh--}
 renderer.render(scene,camera)})();
