// Basit servis çalışanı: her şeyi her zaman sunucudan alır (güncellemeler hemen gelir), internet yoksa uyarı gösterir
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  if (e.request.mode !== 'navigate') return;
  e.respondWith(fetch(e.request).catch(() => new Response(
    '<meta name="viewport" content="width=device-width"><body style="background:#1a120c;color:#f6e7c8;font-family:sans-serif;text-align:center;padding-top:35vh"><h2>İnternet bağlantısı yok</h2><p>Bağlanınca tekrar aç.</p></body>',
    { headers: { 'Content-Type': 'text/html; charset=utf-8' } })));
});
