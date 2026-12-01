import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

const showError = message => {
  const panel = document.getElementById('bootError');
  const text = document.getElementById('bootErrorText');
  if (text) text.textContent = message || 'تعذر تحميل اللعبة. تحقق من الاتصال ثم أعد المحاولة.';
  if (panel) panel.hidden = false;
};

async function boot() {
  try {
    window.THREE = THREE;
    window.KM_SkeletonUtils = SkeletonUtils;
    window.KM_GLTF = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    try {
      const onlineModule = await import('./firebase-online.js?v=online-20261203-auth');
      window.KMOnline = await onlineModule.initializeKingsmoorOnline(window.KM_FIREBASE_CONFIG || null);
      if (window.KMOnline && window.KingsmoorAndroid && typeof window.KingsmoorAndroid.onFirebaseReady === 'function') {
        window.KingsmoorAndroid.onFirebaseReady();
      }
    } catch (onlineError) {
      console.warn('KINGSMOOR online services are not ready:', onlineError);
      window.KMOnline = null;
    }
    const response = await fetch('js/game.js', { cache: 'no-store' });
    if (!response.ok) throw new Error('game source returned ' + response.status);
    const source = await response.text();
    const script = document.createElement('script');
    script.textContent = source;
    script.onerror = () => showError('تعذر تشغيل منطق اللعبة. أعد تحميل الصفحة.');
    document.body.appendChild(script);
  } catch (error) {
    console.error('Kingsmoor boot failed:', error);
    showError('تعذر تحميل محرك اللعبة. افحص اتصال الإنترنت ثم أعد المحاولة.');
  }
}
boot();
