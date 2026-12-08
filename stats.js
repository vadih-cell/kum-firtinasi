// Bedouin Bunker oyuncu istatistikleri: oynama süresi, öldürme, ölüm, maç.
// Oyuncu telefon kimliğiyle (yoksa isimle) tanınır. Kalıcı kayıt: Render'da UPSTASH_REDIS_REST_URL ve UPSTASH_REDIS_REST_TOKEN
// tanımlıysa Upstash Redis'e yazılır (ücretsiz). Tanımlı değilse yerel dosyaya yazılır; ücretsiz Render'da sunucu yeniden
// başlayınca (deploy ya da 15 dk boşta uyku) bu dosya silinir, sayılar sıfırlanır.
const fs = require('fs');
const path = require('path');

module.exports = function makeStats() {
  const UP_URL = (process.env.UPSTASH_REDIS_REST_URL || '').trim().replace(/\/+$/, '');
  const UP_TOK = (process.env.UPSTASH_REDIS_REST_TOKEN || '').trim();
  const persistent = !!(UP_URL && UP_TOK);
  const FILE = path.join(__dirname, 'data', 'bunker-stats.json');
  const KEY = 'bunker:stats';
  const S = new Map();
  let dirty = false, saving = false, lastErr = '';
  const startedAt = Date.now();

  const up = async (cmd) => {
    const r = await fetch(UP_URL, { method: 'POST', headers: { Authorization: 'Bearer ' + UP_TOK, 'Content-Type': 'application/json' }, body: JSON.stringify(cmd) });
    const j = await r.json();
    if (!r.ok || j.error) throw new Error(j.error || 'HTTP ' + r.status);
    return j.result;
  };
  const NUMS = ['ms', 'msOn', 'kills', 'deaths', 'matches'];
  function merge(obj) {   // yüklenen kayıtları açılıştan beri birikenlerle topla
    for (const [k, v] of Object.entries(obj || {})) {
      if (!v || typeof v !== 'object') continue;
      const cur = S.get(k);
      if (!cur) { S.set(k, { nick: String(v.nick || '?'), names: Array.isArray(v.names) ? v.names.slice(0, 6) : [], ms: +v.ms || 0, msOn: +v.msOn || 0, kills: +v.kills || 0, deaths: +v.deaths || 0, matches: +v.matches || 0, first: +v.first || Date.now(), last: +v.last || 0 }); continue; }
      for (const n of NUMS) cur[n] += +v[n] || 0;
      cur.first = Math.min(cur.first, +v.first || cur.first); cur.last = Math.max(cur.last, +v.last || 0);
      for (const nm of v.names || []) if (!cur.names.includes(nm) && cur.names.length < 6) cur.names.push(nm);
    }
  }
  const ready = (async () => {
    try {
      if (persistent) { const raw = await up(['GET', KEY]); if (raw) merge(JSON.parse(raw)); }
      else if (fs.existsSync(FILE)) merge(JSON.parse(fs.readFileSync(FILE, 'utf8')));
    } catch (e) { lastErr = 'Yükleme: ' + e.message; console.log('istatistik yüklenemedi:', e.message); }
  })();
  async function save() {
    if (saving) return; saving = true; dirty = false;
    try {
      const json = JSON.stringify(Object.fromEntries(S));
      if (persistent) await up(['SET', KEY, json]);
      else { fs.mkdirSync(path.dirname(FILE), { recursive: true }); fs.writeFileSync(FILE, json); }
      lastErr = '';
    } catch (e) { dirty = true; lastErr = 'Kayıt: ' + e.message; console.log('istatistik kaydedilemedi:', e.message); }
    saving = false;
  }
  setInterval(() => { if (dirty) save(); }, 60000);
  for (const sig of ['SIGTERM', 'SIGINT']) process.once(sig, () => { const t = setTimeout(() => process.exit(0), 3000); save().finally(() => { clearTimeout(t); process.exit(0); }); });

  const keyOf = (p) => (p.dev ? 'd:' + p.dev : 'n:' + String(p.nick || '?').toLocaleLowerCase('tr'));
  function rec(p) {
    if (!p || p.bot) return null;
    const k = keyOf(p); let r = S.get(k);
    if (!r) { r = { nick: p.nick, names: [p.nick], ms: 0, msOn: 0, kills: 0, deaths: 0, matches: 0, first: Date.now(), last: Date.now() }; S.set(k, r); }
    else if (r.nick !== p.nick) { r.nick = p.nick; if (!r.names.includes(p.nick)) { r.names.push(p.nick); if (r.names.length > 6) r.names.shift(); } }
    dirty = true; return r;
  }
  return {
    persistent, ready, keyOf,
    seen(p) { const r = rec(p); if (r) r.last = Date.now(); },
    time(p, ms, online) { const r = rec(p); if (r) { r.ms += ms; if (online) r.msOn += ms; r.last = Date.now(); } },
    kill(p) { const r = rec(p); if (r) r.kills++; },
    death(p) { const r = rec(p); if (r) r.deaths++; },
    match(p) { const r = rec(p); if (r) r.matches++; },
    publicView(dev) {   // herkes için: kendi süren/öldürmen/ölümün + tüm oyuncuların aynı üç sayısı (cihaz kimliği gönderilmez)
      const me = /^[a-z0-9]{8,32}$/.test(String(dev || '')) ? S.get('d:' + dev) : null;
      return {
        persistent, me: me ? { nick: me.nick, ms: me.ms, kills: me.kills, deaths: me.deaths } : null,
        players: [...S.values()].map((r) => ({ nick: r.nick, ms: r.ms, kills: r.kills, deaths: r.deaths, mine: r === me })).sort((a, b) => b.ms - a.ms).slice(0, 60),
      };
    },
    view(live) {   // live: anahtar → şu anki durum ('online', 'bot', 'lobi')
      return {
        persistent, startedAt, now: Date.now(), err: lastErr,
        players: [...S.entries()].map(([k, r]) => ({ nick: r.nick, names: r.names.filter((n) => n !== r.nick), ms: r.ms, msOn: r.msOn, kills: r.kills, deaths: r.deaths, matches: r.matches, first: r.first, last: r.last, live: live.get(k) || '' })),
      };
    },
  };
};
