(function () {
  'use strict';
  const threeUrls = [
    'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js',
    'https://cdn.jsdelivr.net/npm/three@0.128.0/build/three.min.js'
  ];
  const showError = function (message) {
    const panel = document.getElementById('bootError');
    const text = document.getElementById('bootErrorText');
    if (text) text.textContent = message || 'تعذر تحميل اللعبة. تحقق من الاتصال ثم أعد المحاولة.';
    if (panel) panel.hidden = false;
  };
  const inject = function (source) {
    const script = document.createElement('script');
    script.textContent = source;
    document.body.appendChild(script);
  };
  const loadGame = async function () {
    try {
      const response = await fetch('js/game.js', { cache: 'no-store' });
      if (!response.ok) throw new Error('readable source is missing');
      const source = await response.text();
      inject(source);
    } catch (error) {
      showError('تعذر تحميل ملفات اللعبة. تأكد من وجود js/game.js ثم أعد المحاولة.');
    }
  };
  const loadThree = function (index) {
    if (index >= threeUrls.length) {
      showError('تعذر تحميل محرك الرسوم ثلاثية الأبعاد. تحقق من اتصال الإنترنت.');
      return;
    }
    const script = document.createElement('script');
    script.src = threeUrls[index];
    script.onload = loadGame;
    script.onerror = function () { loadThree(index + 1); };
    document.head.appendChild(script);
  };
  loadThree(0);
})();
