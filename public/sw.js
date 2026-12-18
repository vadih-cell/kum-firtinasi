// Servis çalışanı: internet varken her şeyi sunucudan alır (güncellemeler hemen gelir) ve telefona kaydeder;
// internet yokken kayıtlı kopyayı açar (botlu oyun internetsiz oynanır).
const CACHE = 'bb-oyun';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

const OFFLINE = '<meta name="viewport" content="width=device-width"><body style="background:#1a120c;color:#f6e7c8;font-family:sans-serif;text-align:center;padding-top:35vh"><h2>İnternet bağlantısı yok</h2><p>Oyunu bir kez internetle açınca sonra internetsiz de açılır.</p></body>';

async function save(req, res) {
  try {
    const c = await caches.open(CACHE), u = new URL(req.url);
    if (u.origin === location.origin && u.search) {   // eski sürüm dosyalarını sil (aynı dosyanın başka ?v= kopyaları)
      for (const k of await c.keys()) { const o = new URL(k.url); if (o.pathname === u.pathname && o.search !== u.search) c.delete(k); }
    }
    await c.put(req, res);
  } catch (e) {}
}

async function netFirst(e) {
  const req = e.request, nav = req.mode === 'navigate';
  const net = fetch(req);
  e.waitUntil(net.then((res) => (res && (res.ok || res.type === 'opaque') ? save(req, res.clone()) : null)).catch(() => {}));
  // yavaş bağlantıda (sunucu uyanırken) beklemeden kayıtlı kopyayı aç; ağdan gelen yine kaydedilir
  const slow = new Promise((r) => setTimeout(r, nav ? 6000 : 10000));
  try {
    const res = await Promise.race([net, slow.then(async () => (await caches.match(req, { ignoreSearch: nav })) || net)]);
    if (res) return res;
  } catch (err) {}
  const hit = await caches.match(req, { ignoreSearch: nav });
  if (hit) return hit;
  if (nav) return new Response(OFFLINE, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
  return Response.error();
}

self.addEventListener('fetch', (e) => {
  const req = e.request; if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (u.origin === location.origin) {
    if (u.pathname.startsWith('/api/') || (u.pathname.startsWith('/socket.io/') && u.pathname !== '/socket.io/socket.io.js')) return;
  } else if (!/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) return;
  e.respondWith(netFirst(e));
});
