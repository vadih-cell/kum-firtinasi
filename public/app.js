// Telefona uygulama olarak kurulabilmesi (PWA): Android'de "Uygulamayı Yükle", iPhone'da "Ana Ekrana Ekle"
(() => {
  if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
  const btn = document.getElementById('btnInstall'), hint = document.getElementById('iosHint');
  const installed = matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches || navigator.standalone === true;
  let deferred = null;
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; if (btn && !installed) btn.hidden = false; });
  if (btn) btn.onclick = async () => { if (!deferred) return; deferred.prompt(); try { await deferred.userChoice; } catch (e) {} deferred = null; btn.hidden = true; };
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (hint && ios && !installed) hint.hidden = false;
  addEventListener('appinstalled', () => { if (btn) btn.hidden = true; });
})();
