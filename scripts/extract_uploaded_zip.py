#!/usr/bin/env python3
"""Unpack and prepare the Kingsmoor source archive when its ZIP changes."""
from __future__ import annotations

import hashlib
import re
import shutil
import tempfile
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ARCHIVE = ROOT / "Kingsmoor-Kood-Updated.zip"
MARKER = ROOT / ".kingsmoor-zip-sha256"


def replace_once(source: str, old: str, new: str, label: str) -> str:
    count = source.count(old)
    if count != 1:
        raise RuntimeError(f"Expected one {label} block, found {count}")
    return source.replace(old, new, 1)


def patch_index(source: str) -> str:
    source = re.sub(r"\s*<symbol id=\"i-sound\".*?</symbol>", "", source, flags=re.S)
    source = re.sub(r"\s*<symbol id=\"i-mute\".*?</symbol>", "", source, flags=re.S)
    source = source.replace(
        '    <button id="soundToggle" class="p icon-button" type="button" title="إيقاف الصوت" aria-label="إيقاف الصوت"><svg><use href="#i-sound"/></svg></button>\n',
        "",
    )
    return source


def patch_loader(source: str) -> str:
    start = source.index("  const loadGame = async function () {")
    end = source.index("  const loadThree = function (index) {")
    new = '''  const loadGame = async function () {
    try {
      const response = await fetch('js/game.js', { cache: 'no-store' });
      if (!response.ok) throw new Error('readable source is missing');
      const source = await response.text();
      inject(source);
    } catch (error) {
      showError('تعذر تحميل ملفات اللعبة. تأكد من وجود js/game.js ثم أعد المحاولة.');
    }
  };
'''
    return source[:start] + new + source[end:]


def patch_game(source: str) -> str:
    start = source.index("let soundEnabled=true,audioContext=null,lastVoiceAt=0;")
    end = source.index("const tw=(ms,f)=>", start)
    source = source[:start] + source[end:]
    source = source.replace("if(u.horseRig){u.horseRig.walking=true;if(!u.s)horseNeigh()}", "if(u.horseRig){u.horseRig.walking=true;u.animMoving=true}else u.animMoving=true;")
    source = source.replace("if(u.horseRig)u.horseRig.walking=false;", "if(u.horseRig)u.horseRig.walking=false;u.animMoving=false;")
    source = re.sub(r"sel=\{u,mv,tg:t\};answerUnit\(u\);", "sel={u,mv,tg:t};", source)
    source = source.replace("if(spawn(0,k)){if(k==='K')horseNeigh();msg('تم تجنيد الجندي');ui()}", "if(spawn(0,k)){msg('تم تجنيد الجندي');ui()}")
    source = source.replace("renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.4));", "renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.55));\nrenderer.setSize(window.innerWidth,window.innerHeight,false);")
    source = source.replace("renderer.toneMappingExposure=1.18", "renderer.toneMappingExposure=1.08")
    source = source.replace("scene.add(new THREE.HemisphereLight(0xe8f1ff,0x344050,.92));", "scene.add(new THREE.HemisphereLight(0xe8f1ff,0x344050,.84));")
    source = source.replace("scene.add(new THREE.AmbientLight(0x8ca2bd,.22));", "scene.add(new THREE.AmbientLight(0x8ca2bd,.18));")
    source = source.replace("new THREE.DirectionalLight(0xffedcf,1.12)", "new THREE.DirectionalLight(0xffedcf,1.05)")
    source = source.replace("sun.shadow.mapSize.set(1024,1024);", "sun.shadow.radius=4;sun.shadow.bias=-0.00025;sun.shadow.mapSize.set(1024,1024);")
    old_hex = "function hexG(ty){if(!HX[ty]){const h=H[ty],g=new THREE.CylinderGeometry(.94,.96,h,6),n=g.attributes.normal,col=[];for(let i=0;i<n.count;i++){const y=n.getY(i),c=y>.5?1:y<-.5?.35:.6;col.push(c,c*.92,c*.85)}g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.translate(0,h/2,0);g.userData.keep=1;HX[ty]=g}return HX[ty]}"
    new_hex = '''function hexG(ty){if(!HX[ty]){
 const h=H[ty],shape=new THREE.Shape(),radius=.94,bevel=.025;
 for(let i=0;i<6;i++){const a=i*Math.PI/3+Math.PI/6,x=Math.cos(a)*radius,z=Math.sin(a)*radius;if(i===0)shape.moveTo(x,z);else shape.lineTo(x,z)}shape.closePath();
 const g=new THREE.ExtrudeGeometry(shape,{depth:Math.max(.08,h-2*bevel),bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:.025,bevelThickness:bevel,curveSegments:1});
 g.rotateX(-Math.PI/2);g.translate(0,bevel,0);
 const n=g.attributes.normal,col=[];for(let i=0;i<n.count;i++){const y=n.getY(i),c=y>.55?1:y<-.55?.42:.72;col.push(c,c*.94,c*.88)}
 g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.userData.keep=1;HX[ty]=g
 }return HX[ty]}'''
    source = replace_once(source, old_hex, new_hex, "hex tile geometry")
    source = source.replace("await tw(360,k=>", "await tw(470,k=>")
    old_horse = '''function makeHorseRig(root,side){
 const coat=new THREE.MeshStandardMaterial({color:side?0x75462f:0x9a7651,roughness:.88}),hoof=new THREE.MeshStandardMaterial({color:0x282b30,roughness:.8});
 const rig=new THREE.Group(),legs=[];
 [[.28,.13],[.28,-.13],[-.29,.13],[-.29,-.13]].forEach(([x,z],i)=>{
  const pivot=new THREE.Group();pivot.position.set(x,.38,z);
  const upper=new THREE.Mesh(new THREE.CylinderGeometry(.045,.055,.20,7),coat);upper.position.y=-.10;upper.castShadow=true;pivot.add(upper);
  const lower=new THREE.Mesh(new THREE.CylinderGeometry(.025,.04,.14,7),coat);lower.position.set(.012,-.27,0);lower.castShadow=true;pivot.add(lower);
  const foot=new THREE.Mesh(new THREE.BoxGeometry(.085,.055,.095),hoof);foot.position.set(.02,-.36,0);foot.castShadow=true;pivot.add(foot);
  rig.add(pivot);legs.push(pivot);
 });
 const tail=new THREE.Group();tail.position.set(-.40,.61,0);const tailMesh=new THREE.Mesh(new THREE.ConeGeometry(.055,.34,7),coat);tailMesh.rotation.z=Math.PI/2;tailMesh.position.x=-.14;tail.add(tailMesh);rig.add(tail);
 const mane=new THREE.Mesh(new THREE.ConeGeometry(.075,.25,6),coat);mane.position.set(.14,.85,0);mane.rotation.z=-.55;rig.add(mane);
 root.add(rig);return{legs,tail,walking:false,phase:Math.random()*6.28};
}'''
    new_horse = '''function makeHorseRig(root,side){
 const coat=new THREE.MeshStandardMaterial({color:side?0x75462f:0x9a7651,roughness:.82}),hoof=new THREE.MeshStandardMaterial({color:0x282b30,roughness:.8});
 const rig=new THREE.Group(),legs=[];
 [[.28,.13],[.28,-.13],[-.29,.13],[-.29,-.13]].forEach(([x,z],i)=>{
  const pivot=new THREE.Group();pivot.position.set(x,.39,z);
  const upper=new THREE.Mesh(new THREE.CylinderGeometry(.047,.055,.18,8),coat);upper.position.y=-.09;upper.castShadow=true;pivot.add(upper);const upperJoint=new THREE.Mesh(new THREE.SphereGeometry(.052,8,6),coat);upperJoint.position.y=-.18;upperJoint.castShadow=true;pivot.add(upperJoint);
  const knee=new THREE.Group();knee.position.y=-.18;
  const lower=new THREE.Mesh(new THREE.CylinderGeometry(.026,.038,.13,7),coat);lower.position.y=-.065;lower.castShadow=true;knee.add(lower);const kneeJoint=new THREE.Mesh(new THREE.SphereGeometry(.033,7,5),coat);kneeJoint.position.y=-.13;knee.add(kneeJoint);
  const foot=new THREE.Mesh(new THREE.BoxGeometry(.085,.055,.095),hoof);foot.position.set(.02,-.15,0);foot.castShadow=true;knee.add(foot);
  pivot.add(knee);pivot.userData.knee=knee;rig.add(pivot);legs.push(pivot);
 });
 const tail=new THREE.Group();tail.position.set(-.40,.61,0);const tailMesh=new THREE.Mesh(new THREE.ConeGeometry(.055,.34,8),coat);tailMesh.rotation.z=Math.PI/2;tailMesh.position.x=-.14;tail.add(tailMesh);rig.add(tail);
 const mane=new THREE.Mesh(new THREE.ConeGeometry(.075,.25,7),coat);mane.position.set(.14,.85,0);mane.rotation.z=-.55;rig.add(mane);
 const bridle=new THREE.Mesh(new THREE.TorusGeometry(.13,.018,5,12,Math.PI),new THREE.MeshStandardMaterial({color:0x34251d,roughness:.7}));bridle.position.set(.36,.83,0);bridle.rotation.y=Math.PI/2;rig.add(bridle);
 root.add(rig);return{root:rig,legs,tail,walking:false,walkMix:0,phase:Math.random()*6.28};
}'''
    source = replace_once(source, old_horse, new_horse, "horse rig")
    old_camera = "let th=-.55,ph=.95,rad=15;const cam=()=>{camera.position.set(rad*Math.sin(ph)*Math.sin(th),rad*Math.cos(ph),rad*Math.sin(ph)*Math.cos(th));camera.lookAt(0,0,0)};"
    new_camera = "let th=-.55,ph=.95,rad=15;const cam=(snap=false)=>{const target=new THREE.Vector3(rad*Math.sin(ph)*Math.sin(th),rad*Math.cos(ph),rad*Math.sin(ph)*Math.cos(th));if(snap||camera.position.lengthSq()<.001)camera.position.copy(target);else camera.position.lerp(target,.16);camera.lookAt(0,0,0)};"
    source = replace_once(source, old_camera, new_camera, "camera easing")
    source = source.replace("fit();cam();\nnewGame();", "fit();cam(true);\nnewGame();")
    old_loop = '''(function loop(){requestAnimationFrame(loop);if(document.hidden)return;const t=performance.now()/1000;
 for(const v of mines){v.cry.rotation.y=t;v.cry.position.y=hgt(v.q,v.r)+.35+Math.sin(t*2+v.q)*.04}
 for(const x of units){x.bar.quaternion.copy(camera.quaternion);if(x.horseRig){const rig=x.horseRig,phase=t*9+rig.phase,amp=rig.walking?.62:.035;rig.legs.forEach((leg,i)=>{leg.rotation.z=Math.sin(phase+((i===0||i===3)?0:Math.PI))*amp});rig.tail.rotation.z=Math.sin(t*2.4+rig.phase)*.13}}
 for(const x of castles)x.bar.quaternion.copy(camera.quaternion);if(sh>0){renderer.shadowMap.needsUpdate=true;sh--}
 renderer.render(scene,camera)})();'''
    new_loop = '''(function loop(){requestAnimationFrame(loop);if(document.hidden)return;const t=performance.now()/1000;cam();
 for(const v of mines){v.cry.rotation.y=t;v.cry.position.y=hgt(v.q,v.r)+.35+Math.sin(t*1.7+v.q)*.035}
 for(const x of units){
  x.bar.quaternion.copy(camera.quaternion);
  if(!x.animMoving)x.o.position.y=hgt(x.q,x.r)+Math.sin(t*2.1+(x.animPhase||0))*.012;
  if(x.horseRig){const rig=x.horseRig,phase=t*10+rig.phase,target=rig.walking?1:0;rig.walkMix+=(target-rig.walkMix)*.16;
   rig.legs.forEach((leg,i)=>{const swing=Math.sin(phase+((i===0||i===3)?0:Math.PI));leg.rotation.z=swing*.68*rig.walkMix+Math.sin(t*1.7+rig.phase+i)*.012*(1-rig.walkMix);if(leg.userData.knee)leg.userData.knee.rotation.z=Math.max(0,swing)*.48*rig.walkMix});
   rig.tail.rotation.z=Math.sin(t*2.2+rig.phase)*.15;rig.root.position.y=Math.sin(t*2+rig.phase)*.012;
  }
 }
 for(const x of castles)x.bar.quaternion.copy(camera.quaternion);if(sh>0){renderer.shadowMap.needsUpdate=true;sh--}
 renderer.render(scene,camera)})();'''
    source = replace_once(source, old_loop, new_loop, "render loop")
    return source


def main() -> None:
    if not ARCHIVE.is_file():
        raise SystemExit(f"Archive not found: {ARCHIVE}")
    digest = hashlib.sha256(ARCHIVE.read_bytes()).hexdigest()
    if MARKER.exists() and MARKER.read_text().strip() == digest:
        print("Kingsmoor ZIP has already been extracted; nothing to do.")
        return

    with tempfile.TemporaryDirectory(prefix="kingsmoor-") as temp:
        temp_root = Path(temp)
        with zipfile.ZipFile(ARCHIVE) as archive:
            archive.extractall(temp_root)
        project = temp_root / "Kingsmoor-Strategy"
        required = [project / "index.html", project / "js" / "game.js", project / "css" / "style.css"]
        if not all(path.is_file() for path in required):
            raise RuntimeError("ZIP layout is not the expected Kingsmoor-Strategy project")

        index = (project / "index.html").read_text(encoding="utf-8")
        (project / "index.html").write_text(patch_index(index), encoding="utf-8")
        loader = (project / "js" / "loader.js").read_text(encoding="utf-8")
        (project / "js" / "loader.js").write_text(patch_loader(loader), encoding="utf-8")
        game = (project / "js" / "game.js").read_text(encoding="utf-8")
        (project / "js" / "game.js").write_text(patch_game(game), encoding="utf-8")

        css = project / "css" / "style.css"
        css.write_text(css.read_text(encoding="utf-8") + "\n/* Smooth touch input and premium map rendering */\n#c{image-rendering:auto;touch-action:none;will-change:transform}button{-webkit-tap-highlight-color:transparent}.p{backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px)}\n", encoding="utf-8")
        readme = '''# كينجسمور | Kingsmoor — غزو الممالك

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
افتح index.html في متصفح حديث. يلزم الإنترنت لتحميل مكتبة Three.js من CDN. لفحص الصياغة:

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
'''
        (project / "README.md").write_text(readme, encoding="utf-8")
        controls = '''# التحكم في كينجسمور

| الإجراء | طريقة التحكم |
|---|---|
| اختيار جندي | الضغط على الجندي الأزرق |
| التحرك | اختيار الجندي ثم الضغط على مربع سماوي |
| الهجوم | اختيار الجندي ثم الضغط على مربع أحمر |
| إنهاء الدور | زر «نهاية الدور» |
| تدوير الخريطة | السحب بإصبع واحد |
| التكبير والتصغير | ضم إصبعين أو إبعادهما |
| فتح المتجر | زر أيقونة المتجر أعلى الشاشة |

## العملات
- رمز العملة يعرض رصيد العملات الدائم.
- رمز السبيكة يعرض ذهب المعركة الحالي.
- رمز الخريطة يعرض نسبة الأراضي التي تسيطر عليها.

## السلاسة ثلاثية الأبعاد
- تدوير الكاميرا والانتقالات بتدرّج ناعم.
- حواف سداسية مشطوفة وظلال محسّنة.
- حركة مفاصل أرجل الخيل والذيل عند المشي والوقوف.
- لا يوجد نظام صوت في هذه النسخة.
'''
        (project / "CONTROLS.md").write_text(controls, encoding="utf-8")
        gz = project / "js" / "game.js.gz"
        if gz.exists():
            gz.unlink()

        for source_path in project.rglob("*"):
            if not source_path.is_file():
                continue
            relative = source_path.relative_to(project)
            if relative.as_posix() == '.github/workflows/pages.yml':
                continue
            target = ROOT / relative
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(source_path, target)

    MARKER.write_text(digest + "\n", encoding="ascii")
    print("Extracted Kingsmoor source files into repository root and applied smooth 3D/no-audio updates.")


if __name__ == "__main__":
    main()
