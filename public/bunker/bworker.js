// İnternetsiz botlu oyun: sunucunun oyun kodu (bserver.js) telefonda, ekrandan ayrı bir iş parçacığında çalışır.
// Sayfayla mesajlaşma: sayfa → { ev, d, ack } · buraya → { ev, d } (olay) / { ack, r } (cevap) / { stats } (istatistik)
importScripts('bshared.js' + location.search, 'bserver.js' + location.search);

const listeners = new Map();
const send = (ev, d) => postMessage({ ev, d });
const sock = {
  id: 'ben', data: {},
  on(ev, fn) { if (!listeners.has(ev)) listeners.set(ev, []); listeners.get(ev).push(fn); },
  emit: send, join() {}, leave() {}, disconnect() {},
  to() { return { emit() {} }; },
};
const room = { emit: send, volatile: { emit: send } };
let onConn = null;
const nsp = { sockets: new Map([[sock.id, sock]]), on(ev, fn) { if (ev === 'connection') onConn = fn; }, to: () => room };

// Kimlik sayfadan gelir (sayfa yönetici şifresini kendisi denetler; buraya sadece görünen isim ve yönetici bilgisi gelir)
let boss = false;
const pend = { ms: 0, k: 0, d: 0, m: 0 };
const flush = () => { if (pend.ms || pend.k || pend.d || pend.m) { postMessage({ stats: Object.assign({}, pend) }); pend.ms = pend.k = pend.d = pend.m = 0; } };
const stats = {
  keyOf: () => 'ben', seen() {},
  time(p, ms) { pend.ms += ms; },
  kill() { pend.k++; flush(); }, death() { pend.d++; flush(); }, match() { pend.m++; flush(); },
};
setInterval(flush, 3000);

self.BunkerServer({ of: () => nsp }, {
  isAdminNick: () => boss, publicNick: (n) => String(n || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 12) || 'Bedevi',
  ADMIN_NAME: 'Keserci', CLOSED: false, stats, VER: '',
});
onConn(sock);

onmessage = (e) => {
  const m = e.data || {};
  if (m.init) { boss = !!m.boss; return; }
  const fns = listeners.get(m.ev); if (!fns) return;
  const cb = m.ack != null ? (r) => postMessage({ ack: m.ack, r }) : undefined;
  for (const fn of fns) fn(m.d, cb);
};
