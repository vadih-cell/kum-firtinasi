// Bedouin Bunker sunucusu: /bunker kanalı, 10'a 10 takımlar, turlar, botlar
// Hem sunucuda (Node: online oda) hem telefonda (Web Worker: internetsiz botlu oyun) aynı kod çalışır
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./bshared.js'), () => require('crypto').randomBytes(12).toString('hex'));
  else root.BunkerServer = factory(root.BB, () => { const a = new Uint8Array(12); crypto.getRandomValues(a); return Array.from(a, (b) => b.toString(16).padStart(2, '0')).join(''); });
})(typeof self !== 'undefined' ? self : this, function (B, randTok) {
const GRACE = 90000;   // bağlantısı kopan oyuncunun yeri bu kadar tutulur (uygulama değiştirip dönünce kaldığı yerden devam)

return function bunker(io, { isAdminNick, publicNick, ADMIN_NAME, CLOSED, stats, VER }) {
  const nsp = io.of('/bunker');
  const rooms = new Map();
  const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const BOT_NAMES = { A: ['Hamid', 'Salih', 'Faris', 'Mansur', 'Raşid', 'Abdullah', 'Nasır', 'Yusuf', 'Halid', 'Zeyd'], B: ['Halil', 'Hasan', 'Rıza', 'Kemal', 'Necip', 'Osman', 'Tevfik', 'Nuri', 'Şükrü', 'Ziya'] };
  const num = (v, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
  const cleanNick = (n) => String(n || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 12) || 'Bedevi';
  const rnd = (a, b) => a + Math.random() * (b - a);
  const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };

  function newCode() { let c; do { c = Array.from({ length: 5 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join(''); } while (rooms.has(c)); return c; }
  const list = (room) => [...room.players.values()];
  const teamCount = (room, t) => list(room).filter((p) => p.team === t).length;
  const humans = (room) => list(room).filter((p) => !p.bot);
  // Cephe 30'a 30 (şimdilik sadece yöneticinin botlu odasında): taraf seçilir, rol ve silah maç başında rastgele
  const ext = (room) => !!(room.solo && room.boss && room.world === 'cephe');
  const cap = (room) => (ext(room) ? B.BIG_TEAM : B.TEAM_MAX);
  const ROLE_NAMES = {
    ingiliz: ['Smith', 'Brown', 'Davies', 'Evans', 'Wilson', 'Taylor', 'Hughes', 'Walker', 'Wright', 'Cooper', 'Baker', 'Hill'],
    hintli: ['Gurdit Singh', 'Harnam Singh', 'Bhag Singh', 'Kishan Singh', 'Lal Singh', 'Jiwan Singh', 'Sundar Singh', 'Mangal Singh', 'Hira Singh'],
    seyh: ['Şeyh Auda', 'Şeyh Talal', 'Şeyh Nasır', 'Şeyh Zeyd'],
    bedeviA: ['Hamid', 'Salih', 'Faris', 'Mansur', 'Raşid', 'Abdullah', 'Nasır', 'Yusuf', 'Halid', 'Zeyd', 'Musa', 'Sultan', 'Daud', 'Farraj'],
    osmanli: ['Mehmet', 'Ahmet', 'Ali', 'Hasan', 'Hüseyin', 'Mustafa', 'İbrahim', 'Osman', 'Halil', 'Rıza', 'Kemal', 'Necip', 'Tevfik', 'Nuri', 'Şükrü', 'Ziya', 'Hakkı', 'Sabri', 'Fehmi', 'Cemal'],
    cerkes: ['Aslan', 'Kazbek', 'Temir', 'Şamil', 'Kerim', 'Murat', 'Hapaç', 'Tlostan'],
    bedeviB: ['Halef', 'Cabir', 'Kasım', 'Mahmud', 'Selim', 'Bekir', 'Ömer', 'Sait'],
    lawrence: ['Lawrence'], kuscubasi: ['Kuşçubaşı'],
  };
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  function assignRoles(room) {
    if (!ext(room)) { for (const p of list(room)) if (B.CHARS[p.ch].role) p.ch = 'bedevi'; return; }
    for (const t of ['A', 'B']) {
      const pool = []; for (const [k, n] of B.ROLES[t]) for (let i = 0; i < n; i++) pool.push(k);
      shuffle(pool); const used = new Set();
      shuffle(list(room).filter((p) => p.team === t)).forEach((p, i) => {
        const ch = pool[i] || 'bedevi', C = B.CHARS[ch];
        p.ch = ch; p.w = C.w[Math.floor(Math.random() * C.w.length)];
        if (p.bot) {
          const names = ROLE_NAMES[ch === 'bedevi' ? 'bedevi' + t : ch] || ['Bot'];
          let n = names.find((x) => !used.has(x)); if (!n) { let k = 2; while (used.has(names[0] + ' ' + k)) k++; n = names[0] + ' ' + k; }
          used.add(n); p.nick = n;
        }
      });
    }
  }
  // Cephe: botların mevzileri — önce kendi tarafındaki atış basamakları, sonra cepheye yakın siper kareleri
  const POSTS = new Map();
  function postsOf(room, t) {
    const key = room.world + t; if (POSTS.has(key)) return POSTS.get(key);
    const wd = WD(room), N = wd.N, mid = N / 2, out = [];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const c = wd.cell(x + 0.5, y + 0.5, 0); if (c !== 'F' && c !== 'S') continue;
      if ((t === 'A') !== (y + 0.5 > mid)) continue;
      out.push({ x: x + 0.5, y: y + 0.5, L: 0, f: c === 'F' ? 0 : 1, d: Math.abs(y + 0.5 - mid) });
    }
    out.sort((a, b) => a.f - b.f || a.d - b.d);
    POSTS.set(key, out); return out;
  }
  // Botlu odada dünya değişince botlar baştan dizilir (Cephe 30'a 30, diğerleri 10'a 10)
  function refill(room) {
    for (const b of list(room)) if (b.bot) room.players.delete(b.id);
    for (const t of ['A', 'B']) while (teamCount(room, t) < cap(room)) addBot(room, t);
    if (!ext(room)) for (const p of list(room)) if (B.CHARS[p.ch].role) p.ch = 'bedevi';
  }

  const newRoom = (code) => { const r = { code, players: new Map(), hostId: null, adminId: null, phase: 'lobby', phaseEnd: 0, roundEnd: 0, round: 0, score: { A: 0, B: 0 }, botLevel: 0, world: 'kamp', autoAt: 0, backAt: 0 }; rooms.set(code, r); return r; };
  const WD = (room) => B.WORLDS[room.world] || B.WORLDS.kamp;   // odanın dünyası (harita + yükseklik kuralları)
  const ONLINE = 'ONLINE';
  const onlineRoom = () => rooms.get(ONLINE) || Object.assign(newRoom(ONLINE), { persistent: true });
  onlineRoom();
  const sameName = (a, b) => a.toLocaleLowerCase('tr') === b.toLocaleLowerCase('tr');
  // Her telefonun bir ismi: telefon kimliği (cihazda saklı rastgele kod) ile isim eşleşir; başka telefon o ismi alamaz.
  // Sunucu açık kaldıkça tutulur (ücretsiz Render'da kalıcı disk yok: yeniden başlayınca telefon ismini ilk girişte yine sahiplenir).
  const NICK_DEV = new Map(), DEV_NICK = new Map();
  const devOf = (d) => { const v = String((d && d.dev) || ''); return /^[a-z0-9]{8,32}$/.test(v) ? v : ''; };
  function claimNick(nick, dev) {
    if (!dev) return true;
    const k = nick.toLocaleLowerCase('tr'), o = NICK_DEV.get(k);
    if (o && o !== dev) return false;
    const old = DEV_NICK.get(dev); if (old && old !== k) NICK_DEV.delete(old);   // telefon ismini değiştirdi: eskisi serbest
    NICK_DEV.set(k, dev); DEV_NICK.set(dev, k); return true;
  }
  const NICK_TAKEN = 'Bu isim başka bir telefona ait, başka bir isim seç.';
  function resetToLobby(room) {
    room.phase = 'lobby'; room.round = 0; room.score = { A: 0, B: 0 }; room.autoAt = 0; room.backAt = 0; room.paused = false; room.shells = [];
    for (const p of list(room)) { p.alive = false; p.inRound = false; }
  }
  // Bir takım boşsa diğerinden oyuncu kaydır (Lawrence/Kuşçubaşı karşı tarafa geçerse bedevi olur)
  function balance(room) {
    for (const [t, o] of [['A', 'B'], ['B', 'A']]) {
      while (teamCount(room, t) === 0 && teamCount(room, o) >= 2) {
        const p = list(room).filter((x) => x.team === o).pop();
        p.team = t; if (B.CHARS[p.ch].team && B.CHARS[p.ch].team !== t) p.ch = 'bedevi';
      }
    }
  }
  function info(room) {
    return {
      online: !!room.persistent, autoLeft: room.autoAt ? Math.max(0, room.autoAt - Date.now()) : null, backLeft: room.backAt ? Math.max(0, room.backAt - Date.now()) : null,
      code: room.code, phase: room.phase, hostId: room.hostId, adminId: room.adminId, botLevel: room.botLevel, world: room.world, score: room.score, big: ext(room), cap: cap(room),
      players: list(room).map((p) => ({ id: p.id, nick: p.nick, team: p.team, ch: p.ch, w: p.w, bot: !!p.bot, away: !!p.away })),
    };
  }
  const sendLobby = (room) => nsp.to(room.code).emit('lobby', info(room));
  const fx = (room, d) => nsp.to(room.code).emit('fx', d);

  function newPlayer(id, nick, team) {
    return { id, nick: cleanNick(nick), team, ch: 'bedevi', w: 'tufek', x: 0, y: 0, a: 0, L: 0, hp: B.MAX_HP, alive: false, inRound: false, mv: 0, last: 0 };
  }
  function pickTeam(room) { return teamCount(room, 'A') <= teamCount(room, 'B') ? 'A' : 'B'; }

  function setChoice(room, p, d) {
    if (!d) return;
    if ((d.team === 'A' || d.team === 'B') && d.team !== p.team && !p.inRound && ext(room) && teamCount(room, d.team) >= cap(room)) {
      const b = list(room).find((o) => o.bot && o.team === d.team);   // 30'a 30 dolu: karşı takımdan bir bot senin eski takımına geçer
      if (b) { b.team = p.team; p.team = d.team; }
    } else if ((d.team === 'A' || d.team === 'B') && d.team !== p.team && teamCount(room, d.team) < cap(room) && !p.inRound) {
      p.team = d.team;
      if (B.CHARS[p.ch].team && B.CHARS[p.ch].team !== p.team) p.ch = 'bedevi'; // Lawrence/Kuşçubaşı yanlış takıma geçemez
    }
    if (ext(room)) return;   // Cephe 30'a 30: rol ve silah maç başında rastgele
    if (d.ch && B.CHARS[d.ch] && !B.CHARS[d.ch].role) {
      const C = B.CHARS[d.ch];
      const taken = C.unique && list(room).some((o) => o !== p && o.ch === d.ch);
      if (!taken && (!C.team || C.team === p.team)) p.ch = d.ch;
    }
    if (d.w && B.WEAPONS[d.w]) p.w = d.w;
  }

  function addBot(room, team) {
    if (teamCount(room, team) >= cap(room)) return;
    const used = new Set(list(room).map((p) => p.nick));
    const nick = BOT_NAMES[team].find((n) => !used.has(n)) || 'Bot';
    const p = newPlayer('bot-' + Math.random().toString(36).slice(2, 9), nick, team);
    p.bot = true; p.w = ['tufek', 'tufek', 'tabanca', 'cifte', 'makineli', 'tekatim'][Math.floor(Math.random() * 6)];
    p.ai = {};
    room.players.set(p.id, p);
  }

  function removePlayer(room, id) {
    const p = room.players.get(id); if (!p) return;
    if (p.tank != null && room.tanks && room.tanks[p.tank]) room.tanks[p.tank].driver = null;
    room.players.delete(id);
    fx(room, { t: 'left', id, nick: p.nick });
    if (room.adminId === id) { room.adminId = null; for (const b of list(room)) if (b.bot) room.players.delete(b.id); }
    const hs = humans(room);
    if (!hs.length) {
      if (room.persistent) { for (const b of list(room)) room.players.delete(b.id); resetToLobby(room); room.hostId = null; room.world = 'kamp'; return; }   // online oda boşalınca varsayılan dünyaya (Çöl Kampı) döner
      rooms.delete(room.code); return;
    }
    if (room.hostId === id) room.hostId = hs[0].id;
    if (room.phase !== 'lobby' && (!teamCount(room, 'A') || !teamCount(room, 'B'))) room.phase = 'lobby';
    sendLobby(room);
  }
  function startMatch(room) {
    room.autoAt = 0; room.backAt = 0; room.score = { A: 0, B: 0 }; room.round = 0;
    if (stats) for (const p of list(room)) if (!p.bot && !p.away) stats.match(p);
    assignRoles(room);
    startRound(room);
  }
  function startRound(room) {
    room.round++; room.paused = false; room.shells = [];
    room.tanks = ext(room) ? (WD(room).TANKS || []).map((t) => ({ x: t.x, y: t.y, ta: t.a, hp: B.TANK.hp, driver: null, last: 0, dead: false })) : [];
    const now = Date.now();
    const spawned = {};
    for (const t of ['A', 'B']) {
      const sp = WD(room).SPAWNS[t].slice().sort(() => Math.random() - 0.5);
      const posts = ext(room) ? shuffle(postsOf(room, t).slice(0, 48)) : null; let pi = 0;
      let gi = ext(room) ? (WD(room).GUNS || []).findIndex((g, i) => gunTeam(room, i) === t) : -1; room.empty = {}; room.crewAt = 0;
      list(room).filter((p) => p.team === t).forEach((p, i) => {
        const s = sp[i % sp.length];
        const face = WD(room).FACE ? WD(room).FACE[t] : t === 'A' ? 0 : Math.PI;
        Object.assign(p, { x: s.x + rnd(-0.15, 0.15), y: s.y + rnd(-0.15, 0.15), a: face, L: s.L || 0, hp: B.MAX_HP, alive: true, inRound: true, last: 0, shots: 0, hist: null });
        p.mount = null; p.gun = null; p.gunLast = 0; p.tank = null;
        if (p.bot) {
          p.ai = { path: [], pathT: 0, seen: null, seenAt: 0, next: 0, strafe: rnd(-1, 1) };
          // Cephe: hemen saldırmasınlar — çoğu mevzisinde bekler/savunur, üçte biri ilk dakikadan sonra dalga dalga ilerler
          if (posts && posts.length) { p.ai.post = posts[pi++ % posts.length]; p.ai.pushAt = now + 4000 + (Math.random() < 0.34 ? rnd(55000, 170000) : 1e12); }
          if (gi >= 0) { const g = WD(room).GUNS[gi], q = gunSeat(g); crewGun(p, gi, g, now + 4000); Object.assign(p, { x: q.x, y: q.y, a: g.a, L: q.L, gun: gi }); gi = -1; }   // tarafın topçusu
        }
        spawned[p.id] = { x: p.x, y: p.y, a: p.a, L: p.L };
      });
    }
    room.phase = 'countdown'; room.phaseEnd = now + 4000; room.roundEnd = now + 4000 + (ext(room) ? 240000 : B.ROUND_TIME);   // 30'a 30'da tur 4 dakika
    nsp.to(room.code).emit('round', { round: room.round, spawns: spawned, score: room.score });
    sendLobby(room);
  }
  function endRound(room, winner) {
    const now = Date.now();
    if (winner) room.score[winner]++;
    room.phase = 'roundEnd'; room.phaseEnd = now + 3500;
    nsp.to(room.code).emit('roundEnd', { winner, score: room.score });
  }

  function damage(room, v, dmg, by, w) {
    if (!v.alive || room.phase !== 'playing') return;
    const att = room.players.get(by);
    if (att && att.bot && !v.bot) dmg = Math.round(dmg * (LV[room.botLevel] || LV[1]).dmg); // botlar insanlara daha az vurur
    v.hp -= dmg;
    fx(room, { t: 'hit', id: v.id, by, dmg });
    if (v.hp <= 0) {
      v.alive = false; v.hp = 0; v.mount = null; v.gun = null;
      if (v.tank != null && room.tanks && room.tanks[v.tank]) room.tanks[v.tank].driver = null; v.tank = null;
      fx(room, { t: 'die', id: v.id, by, w });
      if (stats) { if (att && !att.bot && att.team !== v.team) stats.kill(att); if (!v.bot) stats.death(v); }   // admin istatistikleri
    }
  }

  // Sahra topu mermisi düştü: patlama; yakındakilere uzaklığa göre hasar, arada siper kenarı/duvar varsa parçaların çoğu tutulur. Arazi zarar görmez.
  function explode(room, s, G = B.GUN, w = 'sahra') {
    const wd = WD(room), zb = wd.floorAt(s.x, s.y, 0), att = room.players.get(s.by);
    fx(room, { t: 'boom', x: Math.round(s.x * 100) / 100, y: Math.round(s.y * 100) / 100, s: G === B.TANK.he ? 0.6 : 1 });
    (room.tanks || []).forEach((t, i) => {
      if (t.dead || i === s.src) return; const d = Math.hypot(t.x - s.x, t.y - s.y) - 0.6; if (d > G.radius) return;   // tank kendi mermisinden hasar almaz
      const k = d <= G.kill ? 1 : Math.pow(1 - (d - G.kill) / (G.radius - G.kill), 1.4);
      t.hp -= Math.round(G.dmg * k * (G.tankK || 1)); if (t.driver) fx(room, { t: 'hit', id: t.driver, by: s.by, dmg: 0 });
      if (t.hp <= 0) killTank(room, i, s.by, w);
    });
    for (const v of list(room)) {
      if (!v.alive || (v.L || 0) !== 0 || v.tank != null) continue;   // yer altındakilere ve tank içindekilere işlemez
      if (att && v !== att && v.team === att.team) continue;   // kendi tarafına hasar yok
      const d = Math.hypot(v.x - s.x, v.y - s.y); if (d > G.radius) continue;
      let k = d <= G.kill ? 1 : Math.pow(1 - (d - G.kill) / (G.radius - G.kill), 1.4);
      if (d > 1.2 && !wd.los3(s.x, s.y, zb + 0.35, v.x, v.y, wd.floorAt(v.x, v.y, 0) + 0.6, 0)) k *= 0.2;
      const dmg = Math.round(G.dmg * k); if (dmg >= 3) damage(room, v, dmg, s.by, w);
    }
  }
  function launch(room, p, x, y) {   // sahra topu mermisi yola çıktı (düşüş yeri belli, uçuş süresi menzile göre)
    const g = WD(room).GUNS[p.gun], N = WD(room).N, ix = Math.max(1, Math.min(N - 1, x)), iy = Math.max(1, Math.min(N - 1, y));
    const T = Math.round(450 + Math.hypot(ix - g.x, iy - g.y) * 13), q = (v) => Math.round(v * 100) / 100;
    (room.shells || (room.shells = [])).push({ at: Date.now() + T, x: ix, y: iy, by: p.id, G: p.bot ? BOT_SHELL : B.GUN });
    fx(room, { t: 'gun', id: p.id, i: p.gun, x: q(g.x), y: q(g.y), ex: q(ix), ey: q(iy), T });
  }
  // ---------- bot topçular: her tarafın topunda bir bot, ~10-18 sn'de bir karşı siperlere atar ----------
  const BOT_SHELL = Object.assign({}, B.GUN, { kill: 0.9, radius: 5.5, dmg: 90 });   // bot topçu: hava ve sarsıntı için; savaşı tüfekler belirlesin
  const gunTeam = (room, i) => (WD(room).GUNS[i].y > WD(room).N / 2 ? 'A' : 'B');
  const gunSeat = (g) => ({ x: g.x - Math.cos(g.a) * 0.95, y: g.y - Math.sin(g.a) * 0.95, L: g.L || 0 });
  function crewGun(b, i, g, now) { b.ai.gunI = i; b.ai.post = gunSeat(g); b.ai.pushAt = now + 1e12; b.ai.gunAt = now + rnd(9000, 16000); }
  function gunner(room, p, now) {
    const G = B.GUN, g = WD(room).GUNS[p.gun], ai = p.ai; p.mv = 0;
    if (now < ai.gunAt) return;
    ai.gunAt = now + rnd(10000, 18000);
    const en = list(room).filter((v) => v.alive && v.team !== p.team && (v.L || 0) === 0), hum = en.filter((v) => !v.bot);
    for (let k = 0; k < 8 && en.length; k++) {
      const v = hum.length && Math.random() < 0.45 ? hum[0] : en[Math.floor(Math.random() * en.length)], th = rnd(0, 6.28), off = v.bot ? rnd(1.5, 8) : rnd(6.5, 10);
      const x = v.x + Math.cos(th) * off, y = v.y + Math.sin(th) * off, r = Math.hypot(x - g.x, y - g.y), a = Math.atan2(y - g.y, x - g.x);
      if (r < G.minR || r > G.maxR || Math.abs(angDiff(a, g.a)) > G.trav) continue;
      if (hum.some((h) => Math.hypot(h.x - x, h.y - y) < 6)) continue;   // oyuncunun tam tepesine düşmez: yakınına düşer, sarsar
      p.a = a; launch(room, p, x, y); return;
    }
  }
  function crewCheck(room, now) {   // topçusu ölen top: 12 sn sonra mevzideki en yakın bot geçer
    if (now < (room.crewAt || 0)) return; room.crewAt = now + 2000;
    (WD(room).GUNS || []).forEach((g, i) => {
      const ps = list(room).filter((o) => o.alive);
      if (ps.some((o) => o.gun === i || (o.ai && o.ai.gunI === i))) { room.empty[i] = 0; return; }
      if (!room.empty[i]) { room.empty[i] = now; return; }
      if (now - room.empty[i] < 12000) return;
      const t = gunTeam(room, i), near = ps.filter((o) => o.bot && o.team === t && o.ai.post && now < o.ai.pushAt && (o.L || 0) === 0).sort((u, v) => Math.hypot(u.x - g.x, u.y - g.y) - Math.hypot(v.x - g.x, v.y - g.y))[0];
      if (near) crewGun(near, i, g, now);
    });
  }
  function killTank(room, i, by, w) {   // tank vuruldu: yanar, içindeki ölür, enkaz tur sonuna kadar yerinde kalır
    const t = room.tanks[i]; if (!t || t.dead) return;
    t.dead = true; t.hp = 0;
    fx(room, { t: 'tankDie', i, x: Math.round(t.x * 100) / 100, y: Math.round(t.y * 100) / 100 });
    const d = t.driver && room.players.get(t.driver); t.driver = null;
    if (d) { d.tank = null; damage(room, d, 999, by, w); }
  }
  // Konum geçmişi: her snap anında herkesin yeri (son ~0,8 sn). Atış gelince hedefler atanın ekranda gördüğü ana geri sarılır.
  function posAt(v, vt) {
    const h = v.hist; if (!h || !h.length) return v;
    if (vt >= h[h.length - 3]) return v;
    for (let i = h.length - 6; i >= 0; i -= 3) if (h[i] <= vt) {
      const k = (vt - h[i]) / Math.max(1, h[i + 3] - h[i]);
      return { x: h[i + 1] + (h[i + 4] - h[i + 1]) * k, y: h[i + 2] + (h[i + 5] - h[i + 2]) * k };
    }
    return { x: h[1], y: h[2] };
  }
  function attack(room, p, x, y, a, vt) {
    if (!p.alive || room.phase !== 'playing') return;
    const mg = p.mount != null, W = mg ? B.MG : B.WEAPONS[p.w], wn = mg ? 'mitralyoz' : p.w, now = Date.now();
    if (W.mag) {   // şarjörlü (çifte): iki atış, sonra doldurma süresi; bekleyince kendiliğinden dolar
      let shots = now - p.last >= W.reload * 0.7 ? 0 : p.shots || 0;
      if (shots >= W.mag || now - p.last < W.cd * 0.6) return;
      p.shots = shots + 1;
    } else if (now - p.last < W.cd * 0.75) return;
    p.last = now;
    if (mg) { const m = WD(room).MGS[p.mount]; x = p.x; y = p.y; a = m.a + Math.max(-1.3, Math.min(1.3, angDiff(a, m.a))); }
    let pos = null;
    if (vt != null) { vt = Math.max(now - 350, Math.min(now, vt)); pos = new Map(); for (const v of list(room)) if (v.alive && v.team !== p.team) pos.set(v, posAt(v, vt)); }
    if (W.pellets) {   // saçma: her tane ayrı ışın; vurulan başına toplam hasar (yakında tam, menzil sonunda %40)
      const got = new Map(), pel = [];
      for (let i = 0; i < W.pellets; i++) {
        const r = trace(room, p, x, y, a + (Math.random() - 0.5) * W.spread * 2, W.range, pos);
        pel.push([Math.round(r.ex * 100) / 100, Math.round(r.ey * 100) / 100, r.best ? 1 : 0]);
        if (r.best) got.set(r.best, (got.get(r.best) || 0) + W.dmg * (1 - (W.fall || 0.6) * r.bd / W.range));
      }
      fx(room, { t: 'shot', id: p.id, x, y, ex: pel[0][0], ey: pel[0][1], w: wn, hit: null, L: p.L || 0, pel });
      for (const [v, d] of got) damage(room, v, Math.round(d), p.id, wn);
      return;
    }
    a += (Math.random() - 0.5) * W.spread * 2;
    const r = trace(room, p, x, y, a, W.range, pos);
    fx(room, { t: 'shot', id: p.id, x, y, ex: r.ex, ey: r.ey, w: wn, hit: r.best ? r.best.id : null, L: p.L || 0 });
    if (r.best) damage(room, r.best, W.dmg, p.id, wn);
  }
  function trace(room, p, x, y, a, range, pos) {   // tek ışın: duvara/araziye kadar, yoldaki ilk görünen düşman
    const wd = WD(room), L = p.L || 0, wall = wd.castRay(x, y, a, range, L, wd.floorAt(x, y, L) + B.EYE);   // kum tepesi/çuval üstünden atış
    let best = null, bd = wall.d;
    const dx = Math.cos(a), dy = Math.sin(a);
    if (L === 0) for (const t of room.tanks || []) {   // tank zırhı: mermi gövdede durur
      const ox = t.x - x, oy = t.y - y, tt = ox * dx + oy * dy, pp = Math.abs(ox * dy - oy * dx), r = B.TANK.r * 0.85;
      if (pp < r && tt > 0) { const hit = tt - Math.sqrt(r * r - pp * pp); if (hit > 0.2 && hit < bd) bd = hit; }
    }
    for (const v of list(room)) {
      if (!v.alive || v.team === p.team || v === p || (v.L || 0) !== L || v.tank != null) continue;
      const q = (pos && pos.get(v)) || v, ox = q.x - x, oy = q.y - y, t = ox * dx + oy * dy;
      if (t <= 0 || t >= bd) continue;
      const perp = Math.abs(ox * dy - oy * dx);
      if (perp < 0.38) {   // görünen vücut oranı kadar isabet şansı: kum torbası/siper/tepe arkasındakinin bir kısmı saklanır
        const ze = wd.floorAt(x, y, L) + B.EYE, px = x + dx * t, py = y + dy * t, zb = wd.floorAt(q.x, q.y, L);
        let vis = 0; for (const hz of [0.15, 0.35, 0.55, 0.75]) if (wd.los3(x, y, ze, px, py, zb + hz, L)) vis++;
        if (vis === 4 || (vis > 0 && Math.random() < vis / 4)) { bd = t; best = v; }
      }
    }
    return { best, bd, ex: x + dx * bd, ey: y + dy * bd };
  }

  // ---------- botlar ----------
  function bfs(wd, sx, sy, tx, ty) {
    const N = wd.N, start = sy * N + sx, goal = ty * N + tx;
    if (start === goal) return [];
    const prev = new Int32Array(N * N).fill(-1); prev[start] = start;
    const q = [start];
    for (let h = 0; h < q.length; h++) {
      const c = q[h]; if (c === goal) break;
      const cx = c % N, cy = (c / N) | 0;
      for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cx + ax, ny = cy + ay; if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
        const n = ny * N + nx; if (prev[n] !== -1 || !wd.walk(cx, cy, nx, ny)) continue;
        prev[n] = c; q.push(n);
      }
    }
    if (prev[goal] === -1) return [];
    const path = []; for (let c = goal; c !== start; c = prev[c]) path.push({ x: (c % N) + 0.5, y: ((c / N) | 0) + 0.5 });
    return path.reverse();
  }
  // Zorluk: nişan hatası, tepki süresi, ateş yavaşlığı, dönüş hızı, insanlara verdiği hasar çarpanı
  const LV = [
    { err: 0.24, react: [1100, 1700], rate: 2.3, turn: 2.6, dmg: 0.55 },
    { err: 0.13, react: [700, 1100], rate: 1.7, turn: 3.6, dmg: 0.8 },
    { err: 0.06, react: [380, 650], rate: 1.25, turn: 5, dmg: 1 },
  ];
  function botThink(room, p, dt, now) {
    const ai = p.ai, L = LV[room.botLevel] || LV[1], W = B.WEAPONS[p.w], wd = WD(room);
    if (room.phase !== 'playing') return;
    if (p.gun != null) { gunner(room, p, now); return; }
    if (ai.gunI != null && Math.hypot(ai.post.x - p.x, ai.post.y - p.y) < 0.5) { p.gun = ai.gunI; p.x = ai.post.x; p.y = ai.post.y; p.a = wd.GUNS[p.gun].a; return; }
    let foe = null, fd = 1e9, near = null, nd = 1e9;
    if (now >= (ai.scanAt || 0)) {
      ai.scanAt = now + 160 + Math.random() * 100;
      for (const v of list(room)) {
        if (!v.alive || v.team === p.team || v.tank != null) continue;
        const d = Math.hypot(v.x - p.x, v.y - p.y);
        if (d < nd) { nd = d; near = v; }
        if (d < fd && d < 22 && wd.sees(p.x, p.y, v.x, v.y, p.L || 0, v.L || 0)) { fd = d; foe = v; }
      }
      ai.foe = foe; ai.near = near;
    } else {
      foe = ai.foe && ai.foe.alive ? ai.foe : null; near = ai.near && ai.near.alive ? ai.near : null;
      if (foe) fd = Math.hypot(foe.x - p.x, foe.y - p.y);
    }
    const hold = !!(ai.post && now < ai.pushAt) && !(near && nd < 5);   // mevzide: yakına gelen düşman olmadıkça yerini bırakmaz
    let goal = hold ? null : near;
    const melee = false;   // yakın dövüş silahı yok (kılıç yerine çifte geldi)
    if (foe) {
      const want = Math.atan2(foe.y - p.y, foe.x - p.x), da = angDiff(want, p.a);
      p.a += Math.max(-L.turn * dt, Math.min(L.turn * dt, da));
      if (ai.seen !== foe.id) { ai.seen = foe.id; ai.seenAt = now + rnd(L.react[0], L.react[1]); }
      if (!melee && fd < W.range) {
        goal = hold ? null : fd > W.range * 0.5 ? foe : null; // menzildeyse dur ve ateş et
        if (now >= ai.seenAt && now >= ai.next && Math.abs(da) < 0.2) {
          attack(room, p, p.x, p.y, p.a + rnd(-L.err, L.err) * (0.5 + fd / 10));
          ai.next = now + W.cd * L.rate * rnd(1, 1.4);
        }
        if (Math.random() < 0.02) ai.strafe = rnd(-1, 1);
        if (!goal) {   // yan adım sadece yerinde dururken: yaklaşırken de atsa iki hareket toplanıp yürüyüşten hızlı giderdi
          const sx = -Math.sin(p.a) * ai.strafe * B.SPEED.walk * 0.6 * dt, sy = Math.cos(p.a) * ai.strafe * B.SPEED.walk * 0.6 * dt;
          wd.move(p, sx, sy);
        }
      } else if (melee && fd < W.range && now >= ai.seenAt && Math.abs(da) < 0.5) attack(room, p, p.x, p.y, p.a);
    } else ai.seen = null;
    if (hold && !goal && !(foe && fd < W.range)) {   // mevziye git; varınca düşman tarafına bakıp bekle
      if (Math.hypot(ai.post.x - p.x, ai.post.y - p.y) > 0.35) goal = ai.post;
      else if (!foe) p.a += angDiff(p.team === 'A' ? -Math.PI / 2 : Math.PI / 2, p.a) * Math.min(1, dt * 3);
    }
    if (goal) {
      if (now > ai.pathT || !ai.path.length) { ai.path = wd.bfs ? wd.bfs(Math.floor(p.x), Math.floor(p.y), p.L || 0, Math.floor(goal.x), Math.floor(goal.y), goal.L || 0) : bfs(wd, Math.floor(p.x), Math.floor(p.y), Math.floor(goal.x), Math.floor(goal.y)); ai.pathT = now + 500 + Math.random() * 300; }
      const n = ai.path[0];
      if (n) {
        const dx = n.x - p.x, dy = n.y - p.y, d = Math.hypot(dx, dy);
        if (d < 0.2) ai.path.shift();
        else {
          const sp = (melee && foe ? B.SPEED.run : B.SPEED.walk) * W.speed * dt;
          wd.move(p, (dx / d) * sp, (dy / d) * sp);
          if (!foe) p.a = Math.atan2(dy, dx);
          p.mv = 1;
        }
      }
    } else p.mv = 0;
  }

  let lastTick = Date.now();
  const INMATCH = { countdown: 1, playing: 1, roundEnd: 1 };
  setInterval(() => {
    const now = Date.now(), tdt = Math.min(250, now - lastTick); lastTick = now;
    if (stats) for (const room of rooms.values()) if (INMATCH[room.phase] && !room.paused) for (const p of list(room)) if (!p.bot && !p.away) stats.time(p, tdt, !room.solo);   // maçta geçen süre
    for (const room of rooms.values()) {
      for (const p of list(room)) if (p.away && now - p.away > GRACE) removePlayer(room, p.id);
      if (!rooms.has(room.code)) continue;
      if (room.persistent) { // online oda: kendi kendine başlar, maç bitince lobiye döner
        if (room.phase === 'lobby') {
          if (humans(room).length >= 1 && room.players.size >= 2) {
            if (!room.autoAt) { room.autoAt = now + 15000; sendLobby(room); }
            else if (now >= room.autoAt) { balance(room); room.autoAt = 0; if (teamCount(room, 'A') && teamCount(room, 'B')) startMatch(room); else sendLobby(room); }
            else if (now - (room.ping || 0) > 1000) { room.ping = now; sendLobby(room); }
          } else if (room.autoAt) { room.autoAt = 0; sendLobby(room); }
        } else if (room.phase === 'matchEnd') {
          if (!room.backAt) { room.backAt = now + 9000; sendLobby(room); }
          else if (now >= room.backAt) { resetToLobby(room); sendLobby(room); }
        }
      }
      if (room.phase === 'lobby') continue;
      if (room.paused) {   // botlu oda duraklatıldı: botlar, süre, tur akışı bekler (süreler devamda ileri kaydırılır)
        nsp.to(room.code).volatile.emit('snap', {
          st: now, pz: 1, ph: room.phase, pe: Math.max(0, room.phaseEnd - room.pausedAt), rt: Math.max(0, room.roundEnd - room.pausedAt),
          pl: list(room).map((p) => [p.id, Math.round(p.x * 100) / 100, Math.round(p.y * 100) / 100, Math.round(p.a * 100) / 100, p.hp, p.alive ? 1 : 0, p.inRound ? 1 : 0, 0, p.L || 0, p.tank != null ? 1 : 0]),
          tk: room.tanks && room.tanks.length ? room.tanks.map((t) => [Math.round(t.x * 100) / 100, Math.round(t.y * 100) / 100, Math.round(t.ta * 1000) / 1000, t.hp, t.dead ? 1 : 0, t.driver ? 1 : 0]) : undefined,
        });
        continue;
      }
      if (room.phase === 'countdown' && now >= room.phaseEnd) room.phase = 'playing';
      if (room.shells && room.shells.length) for (let i = room.shells.length - 1; i >= 0; i--) if (now >= room.shells[i].at) { const s0 = room.shells[i]; room.shells.splice(i, 1); if (room.phase === 'playing') explode(room, s0, s0.G); }
      if (room.phase === 'playing') {
        for (const p of list(room)) if (p.bot && p.alive) botThink(room, p, 0.05, now);
        if (ext(room) && room.phase === 'playing') crewCheck(room, now);
        const aliveA = list(room).filter((p) => p.inRound && p.alive && p.team === 'A').length;
        const aliveB = list(room).filter((p) => p.inRound && p.alive && p.team === 'B').length;
        if (!aliveA || !aliveB) endRound(room, aliveA ? 'A' : aliveB ? 'B' : null);
        else if (now >= room.roundEnd) endRound(room, aliveA > aliveB ? 'A' : aliveB > aliveA ? 'B' : null);
      } else if (room.phase === 'roundEnd' && now >= room.phaseEnd) {
        const champ = ['A', 'B'].find((t) => room.score[t] >= B.WIN_ROUNDS);
        if (champ) { room.phase = 'matchEnd'; nsp.to(room.code).emit('matchEnd', { winner: champ, score: room.score }); sendLobby(room); }
        else if (teamCount(room, 'A') && teamCount(room, 'B')) startRound(room);
        else { room.phase = 'lobby'; sendLobby(room); }
      }
      for (const p of list(room)) { const h = p.hist || (p.hist = []); h.push(now, p.x, p.y); if (h.length > 48) h.splice(0, h.length - 48); }
      nsp.to(room.code).volatile.emit('snap', {
        st: now, ph: room.phase, pe: Math.max(0, room.phaseEnd - now), rt: Math.max(0, room.roundEnd - now),   // st: sunucu saati (akıcı ara konum için)
        pl: list(room).map((p) => [p.id, Math.round(p.x * 100) / 100, Math.round(p.y * 100) / 100, Math.round(p.a * 100) / 100, p.hp, p.alive ? 1 : 0, p.inRound ? 1 : 0, p.mv ? 1 : 0, p.L || 0, p.tank != null ? 1 : 0]),
        tk: room.tanks && room.tanks.length ? room.tanks.map((t) => [Math.round(t.x * 100) / 100, Math.round(t.y * 100) / 100, Math.round(t.ta * 1000) / 1000, t.hp, t.dead ? 1 : 0, t.driver ? 1 : 0]) : undefined,
      });
    }
  }, 50);

  nsp.on('connection', (socket) => {
    if (VER) socket.emit('ver', VER);   // açık kalmış eski sürüm uygulama kendini yenilesin
    const roomOf = () => rooms.get(socket.data.room);
    const me = () => { const r = roomOf(); return r && r.players.get(socket.id); };
    const join = (room, nick, dev) => {
      const p = newPlayer(socket.id, nick, pickTeam(room)); p.dev = dev || '';
      if (stats) stats.seen(p);
      p.token = randTok();   // yeniden bağlanınca yerini geri almak için
      room.players.set(socket.id, p);
      if (!room.hostId) room.hostId = socket.id;
      socket.join(room.code); socket.data.room = room.code;
      return p;
    };
    socket.on('create', (d, cb) => {
      if (typeof cb !== 'function' || socket.data.room) return;
      const admin = isAdminNick(d && d.nick), nick = admin ? ADMIN_NAME : publicNick(d && d.nick), dev = devOf(d);
      if (!admin && !claimNick(nick, dev)) return cb({ err: NICK_TAKEN, name: true });
      const code = newCode();
      const room = newRoom(code); room.shells = []; room.solo = true; room.boss = !!admin; // botlarla oynamak için özel oda (boss: yöneticinin odası)
      const p = join(room, nick, dev);
      room.adminId = socket.id;
      cb({ ok: true, id: socket.id, code, admin: true, solo: true, boss: admin, token: p.token, nick: p.nick });
      sendLobby(room);
    });
    socket.on('nickCheck', (d, cb) => {   // menüde "Devam": isim bu telefona ait mi, ekranda nasıl görünecek (yönetici şifresi → Keserci)
      if (typeof cb !== 'function') return;
      const admin = isAdminNick(d && d.nick), nick = admin ? ADMIN_NAME : publicNick(d && d.nick);
      if (!admin && !claimNick(nick, devOf(d))) return cb({ err: NICK_TAKEN });
      cb({ ok: true, nick, boss: admin });
    });
    socket.on('join', (d, cb) => {
      if (typeof cb !== 'function' || socket.data.room) return;
      const code = String((d && d.code) || '').toUpperCase().slice(0, 8);
      const room = code === ONLINE ? onlineRoom() : rooms.get(code);
      if (!room || room.solo) return cb({ err: 'Oda bulunamadı.' });
      const admin = isAdminNick(d && d.nick), nick = admin ? ADMIN_NAME : publicNick(d && d.nick), dev = devOf(d);
      if (!admin && !claimNick(nick, dev)) return cb({ err: NICK_TAKEN, name: true });
      const dup = list(room).find((p) => !p.bot && sameName(p.nick, nick));
      if (dup && (dup.away || (dev && dup.dev === dev))) {   // aynı isimli kopuk oyuncunun ya da aynı telefonun eski oturumunun yerini al
        const os = nsp.sockets.get(dup.id); if (os && os.id !== socket.id) { os.leave(room.code); os.data.room = null; }
        removePlayer(room, dup.id);
      }
      else if (dup) return cb({ err: 'Bu isim şu an odada kullanılıyor, başka bir isim seç.', name: true });
      if (room.players.size >= B.TEAM_MAX * 2) {
        const bot = list(room).reverse().find((p) => p.bot);
        if (bot && ['lobby', 'matchEnd'].includes(room.phase)) room.players.delete(bot.id);
        else return cb({ err: 'Oda dolu (10\'a 10).' });
      }
      const p = join(room, nick, dev);
      if (admin) { room.adminId = socket.id; room.hostId = socket.id; }
      cb({ ok: true, id: socket.id, code: room.code, admin, boss: admin, token: p.token, nick: p.nick });
      sendLobby(room);
    });
    let soloAt = 0;
    socket.on('soloStats', (d, cb) => {
      const ok = (v, mx) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.min(mx, Math.floor(v)) : 0);
      const now = Date.now(); if (!stats || !d || now - soloAt < 5000) return typeof cb === 'function' && cb({ err: 1 });
      const admin = isAdminNick(d.nick), nick = admin ? ADMIN_NAME : publicNick(d.nick), dev = devOf(d);
      if (!dev || (!admin && !claimNick(nick, dev))) return typeof cb === 'function' && cb({ err: 1 });
      soloAt = now;
      const p = { nick, dev }, ms = ok(d.ms, 12 * 3600e3), k = ok(d.k, 3000), de = ok(d.d, 3000), m = ok(d.m, 300);
      stats.seen(p); if (ms) stats.time(p, ms, false);
      for (let i = 0; i < k; i++) stats.kill(p); for (let i = 0; i < de; i++) stats.death(p); for (let i = 0; i < m; i++) stats.match(p);
      if (typeof cb === 'function') cb({ ok: true });
    });
    socket.on('choose', (d) => { const room = roomOf(), p = me(); if (room && p) { setChoice(room, p, d); sendLobby(room); } });
    socket.on('toLobby', () => {
      const room = roomOf();
      if (!room || room.adminId !== socket.id || room.phase === 'lobby') return;
      resetToLobby(room);
      sendLobby(room);
    });
    socket.on('start', () => {
      const room = roomOf();
      if (!room || room.adminId !== socket.id || !['lobby', 'matchEnd'].includes(room.phase)) return; // sadece Keserci
      balance(room);
      if (teamCount(room, 'A') && teamCount(room, 'B')) startMatch(room); else sendLobby(room);
    });
    socket.on('pause', (d) => {   // botlu odada oyunu kuran durdurur/devam ettirir
      const room = roomOf(); if (!room || !room.solo || room.adminId !== socket.id || !INMATCH[room.phase]) return;
      const now = Date.now();
      if (d && d.on && !room.paused) { room.paused = true; room.pausedAt = now; }
      else if (!(d && d.on) && room.paused) { const dt = now - room.pausedAt; room.phaseEnd += dt; room.roundEnd += dt; room.paused = false; for (const s0 of room.shells || []) s0.at += dt; for (const b of list(room)) if (b.ai) { if (b.ai.pushAt) b.ai.pushAt += dt; if (b.ai.gunAt) b.ai.gunAt += dt; } }
      nsp.to(room.code).emit('paused', { on: !!room.paused });
    });
    socket.on('st', (d) => {
      const p = me(); if (!p || !p.alive || !d || (roomOf() || {}).paused) return;
      if (p.mount != null) { const m = WD(roomOf()).MGS[p.mount]; if (m) p.a = m.a + Math.max(-1.3, Math.min(1.3, angDiff(num(d.a, p.a), m.a))); p.mv = 0; return; }
      if (p.tank != null) {
        const room = roomOf(), t = room.tanks && room.tanks[p.tank], wd = WD(room); if (!t || t.dead) return;
        const x = num(d.x, t.x), y = num(d.y, t.y);
        if (Math.hypot(x - t.x, y - t.y) < 2 && (!wd.solid(x, y, 0) || wd.cell(x, y, 0) === 'w')) { t.x = x; t.y = y; }   // tank dikenli teli ezer
        t.ta = num(d.ta, t.ta); p.x = t.x; p.y = t.y; p.L = 0; p.a = t.ta + Math.max(-B.TANK.arc, Math.min(B.TANK.arc, angDiff(num(d.a, p.a), t.ta))); p.mv = 0; return;
      }
      if (p.gun != null) { const g = (WD(roomOf()).GUNS || [])[p.gun]; if (g) p.a = g.a + Math.max(-B.GUN.trav, Math.min(B.GUN.trav, angDiff(num(d.a, p.a), g.a))); p.mv = 0; return; }   // topta yürünmez
      const x = num(d.x, p.x), y = num(d.y, p.y), wd = WD(roomOf() || {});
      let L = p.L || 0;
      const onStair = (qx, qy) => qx >= 0 && qy >= 0 && qx < wd.N && qy < wd.N && wd.STAIR[L][Math.floor(qy) * wd.N + Math.floor(qx)];
      if (wd.layered && (d.L === 0 || d.L === 1) && d.L !== L && (onStair(x, y) || onStair(p.x, p.y))) L = d.L;   // kat değişimi sadece merdivende
      if (Math.hypot(x - p.x, y - p.y) < 2 && !wd.solid(x, y, L)) { p.x = x; p.y = y; p.L = L; }
      p.a = num(d.a, p.a); p.mv = d.mv ? 1 : 0;
    });
    socket.on('fire', (d) => {
      const room = roomOf(), p = me(); if (!room || !p || !d || room.paused) return;
      let x = num(d.x, p.x), y = num(d.y, p.y);
      if (Math.hypot(x - p.x, y - p.y) > 1.5) { x = p.x; y = p.y; }
      attack(room, p, x, y, num(d.a, p.a), typeof d.vt === 'number' && Number.isFinite(d.vt) ? d.vt : null);
    });
    const adminOnly = (fn) => (d) => { const room = roomOf(); if (room && room.adminId === socket.id && ['lobby', 'matchEnd'].includes(room.phase)) { fn(room, d); sendLobby(room); } };
    socket.on('addBot', adminOnly((room, d) => addBot(room, d && d.team === 'B' ? 'B' : 'A')));
    socket.on('removeBot', adminOnly((room, d) => { const b = room.players.get(d && d.id); if (b && b.bot) room.players.delete(b.id); }));
    socket.on('mount', (d, cb) => {
      const room = roomOf(), p = me(); if (!room || !p || typeof cb !== 'function') return;
      const wd = WD(room), i = Math.round(num(d && d.i, -1)), m = wd.MGS[i];
      if (!m || !p.alive || room.paused || !['countdown', 'playing'].includes(room.phase) || Math.hypot(p.x - m.x, p.y - m.y) > 1.5 || (m.L || 0) !== (p.L || 0)) return cb({ err: 1 });
      if (list(room).some((o) => o !== p && o.alive && o.mount === i)) return cb({ err: 'dolu' });
      p.mount = i; p.x = m.x - Math.cos(m.a) * 0.45; p.y = m.y - Math.sin(m.a) * 0.45; p.a = m.a;
      cb({ ok: true, x: p.x, y: p.y, a: p.a });
    });
    socket.on('unmount', () => { const p = me(); if (p) p.mount = null; });
    // Sahra topu (şimdilik sadece Cephe 30'a 30): topa geç, yön + menzil ver, ateşle
    socket.on('gunMount', (d, cb) => {
      const room = roomOf(), p = me(); if (!room || !p || typeof cb !== 'function') return;
      const G = WD(room).GUNS || [], i = Math.round(num(d && d.i, -1)), g = G[i];
      if (!ext(room) || !g || !p.alive || room.paused || !['countdown', 'playing'].includes(room.phase) || Math.hypot(p.x - g.x, p.y - g.y) > 1.8 || (g.L || 0) !== (p.L || 0)) return cb({ err: 1 });
      for (const o of list(room)) if (o.bot && o.ai && o.ai.gunI === i) { o.gun = null; o.ai.gunI = null; const ps = postsOf(room, o.team); o.ai.post = ps[Math.floor(Math.random() * Math.min(48, ps.length))]; }   // bot topçu yerini oyuncuya bırakır
      if (list(room).some((o) => o !== p && o.alive && o.gun === i)) return cb({ err: 'dolu' });
      p.gun = i; p.mount = null; p.x = g.x - Math.cos(g.a) * 0.95; p.y = g.y - Math.sin(g.a) * 0.95; p.a = g.a;
      cb({ ok: true, x: p.x, y: p.y, a: p.a });
    });
    socket.on('gunLeave', () => { const p = me(); if (p) p.gun = null; });
    // Tank (şimdilik sadece Cephe 30'a 30): bin, sür, 6 librelik ateşle, in
    socket.on('tankIn', (d, cb) => {
      const room = roomOf(), p = me(); if (!room || !p || typeof cb !== 'function') return;
      const i = Math.round(num(d && d.i, -1)), t = room.tanks && room.tanks[i];
      if (!ext(room) || !t || t.dead || t.driver || !p.alive || room.paused || !['countdown', 'playing'].includes(room.phase) || (p.L || 0) !== 0 || Math.hypot(p.x - t.x, p.y - t.y) > 2.6) return cb({ err: 1 });
      t.driver = p.id; p.tank = i; p.mount = null; p.gun = null; p.x = t.x; p.y = t.y;
      cb({ ok: true, x: t.x, y: t.y, ta: t.ta });
    });
    socket.on('tankOut', (d, cb) => {
      const room = roomOf(), p = me(); if (!room || !p || p.tank == null) return;
      const t = room.tanks && room.tanks[p.tank], wd = WD(room); p.tank = null; if (!t) return;
      t.driver = null;
      for (const da of [Math.PI / 2, -Math.PI / 2, Math.PI, 0]) { const x = t.x + Math.cos(t.ta + da) * 1.7, y = t.y + Math.sin(t.ta + da) * 1.7; if (!wd.solid(x, y, 0)) { p.x = x; p.y = y; break; } }
      if (typeof cb === 'function') cb({ x: p.x, y: p.y });
    });
    socket.on('tankFire', (d) => {
      const room = roomOf(), p = me(); if (!room || !p || !d || room.paused || p.tank == null || !p.alive || room.phase !== 'playing') return;
      const T = B.TANK, t = room.tanks && room.tanks[p.tank], now = Date.now(); if (!t || t.dead || now - t.last < T.cd * 0.9) return;
      t.last = now;
      const wd = WD(room), a = t.ta + Math.max(-T.arc, Math.min(T.arc, angDiff(num(d.a, t.ta), t.ta))), dx = Math.cos(a), dy = Math.sin(a);
      const sx = t.x + dx * 1.3, sy = t.y + dy * 1.3;
      let hd = wd.castRay(sx, sy, a, 60, 0, wd.floorAt(sx, sy, 0) + 0.7).d;
      for (const v of list(room)) {   // yoldaki ilk asker
        if (!v.alive || v === p || v.team === p.team || (v.L || 0) !== 0 || v.tank != null) continue;   // kendi askerlerinin üstünden geçer
        const ox = v.x - sx, oy = v.y - sy, tt = ox * dx + oy * dy; if (tt > 0 && tt < hd && Math.abs(ox * dy - oy * dx) < 0.4) hd = tt;
      }
      room.tanks.forEach((o) => { if (o === t) return; const ox = o.x - sx, oy = o.y - sy, tt = ox * dx + oy * dy, pp = Math.abs(ox * dy - oy * dx); if (pp < T.r && tt > 0 && tt - 0.5 < hd) hd = Math.max(0.1, tt - 0.5); });
      const ex = sx + dx * hd, ey = sy + dy * hd;
      fx(room, { t: 'tshot', id: p.id, x: Math.round(sx * 100) / 100, y: Math.round(sy * 100) / 100, ex: Math.round(ex * 100) / 100, ey: Math.round(ey * 100) / 100 });
      explode(room, { x: ex, y: ey, by: p.id, src: p.tank }, T.he, 'tanktop');
    });
    socket.on('gunFire', (d) => {
      const room = roomOf(), p = me(); if (!room || !p || !d || room.paused || p.gun == null || !p.alive || room.phase !== 'playing') return;
      const G = B.GUN, g = (WD(room).GUNS || [])[p.gun], now = Date.now(); if (!g || now - (p.gunLast || 0) < G.cd * 0.9) return;
      p.gunLast = now;
      const a = g.a + Math.max(-G.trav, Math.min(G.trav, angDiff(num(d.a, g.a), g.a)));
      let r = Math.max(G.minR, Math.min(G.maxR, num(d.r, 30)));
      r += (Math.random() + Math.random() - 1) * (0.8 + r * 0.03);   // dağılım: menzil hatası
      const side = (Math.random() + Math.random() - 1) * (0.4 + r * 0.012);
      launch(room, p, g.x + Math.cos(a) * r - Math.sin(a) * side, g.y + Math.sin(a) * r + Math.cos(a) * side);
    });
    socket.on('liveBot', () => {   // Deneme Alanı: oyun sürerken admin düşman takımına bot ekler
      const room = roomOf(), p = me();
      if (!room || !p || room.adminId !== socket.id || !WD(room).liveBots || !['countdown', 'playing'].includes(room.phase)) return;
      const team = p.team === 'A' ? 'B' : 'A';
      if (teamCount(room, team) >= cap(room)) return;
      addBot(room, team);
      const bot = list(room).filter((o) => o.bot && o.team === team).pop(), sp = WD(room).SPAWNS[team];
      const s0 = sp[Math.floor(Math.random() * sp.length)];
      Object.assign(bot, { x: s0.x + rnd(-0.2, 0.2), y: s0.y + rnd(-0.2, 0.2), L: s0.L || 0, a: WD(room).FACE ? WD(room).FACE[team] : team === 'A' ? 0 : Math.PI, hp: B.MAX_HP, alive: true, inRound: true, last: 0, mount: null,
        ai: { path: [], pathT: 0, seen: null, seenAt: 0, next: 0, strafe: rnd(-1, 1) } });
      sendLobby(room);
    });
    socket.on('world', adminOnly((room, d) => { if (d && B.WORLDS[d.id] && d.id !== room.world) { room.world = d.id; if (room.solo) refill(room); } }));
    socket.on('botLevel', (d) => { const room = roomOf(); if (room && room.adminId === socket.id) { room.botLevel = Math.max(0, Math.min(2, Math.round(num(d && d.lv, 1)))); sendLobby(room); } });
    // bağlantı koptu: hemen silme, GRACE süresince yerini tut
    socket.on('disconnect', () => {
      const room = roomOf(); if (!room) return;
      const p = room.players.get(socket.id); if (!p) return;
      p.away = Date.now(); sendLobby(room);
    });
    // kendi isteğiyle çıkış (Geri / Çık)
    socket.on('leave', (d, cb) => {
      const room = roomOf();
      if (room) { socket.leave(room.code); socket.data.room = null; removePlayer(room, socket.id); }
      if (typeof cb === 'function') cb({ ok: true });
    });
    // yeniden bağlanma: jetonla eski oyuncunun yerine geç
    socket.on('resume', (d, cb) => {
      if (typeof cb !== 'function' || socket.data.room) return;
      const tok = String((d && d.token) || '');
      if (tok.length < 16) return cb({ err: 'yok' });
      for (const room of rooms.values()) for (const p of list(room)) {
        if (p.token !== tok) continue;
        const old = p.id; room.players.delete(old);
        p.id = socket.id; p.away = 0; room.players.set(socket.id, p);
        if (room.adminId === old) room.adminId = socket.id;
        if (room.hostId === old) room.hostId = socket.id;
        const os = nsp.sockets.get(old); if (os) { os.data.room = null; os.disconnect(true); }
        socket.join(room.code); socket.data.room = room.code;
        cb({ ok: true, id: socket.id, code: room.code, admin: room.adminId === socket.id, boss: p.nick === ADMIN_NAME, online: !!room.persistent, world: room.world });
        sendLobby(room); return;
      }
      cb({ err: 'yok' });
    });
  });
  return {
    statsView() {   // admin uygulaması: kayıtlı istatistikler + kim şu an nerede
      const live = new Map();
      for (const room of rooms.values()) for (const p of list(room)) {
        if (p.bot || p.away) continue;
        live.set(stats.keyOf(p), room.solo ? (INMATCH[room.phase] ? 'bot' : 'lobi') : INMATCH[room.phase] ? 'online' : 'lobi');
      }
      return stats.view(live);
    },
  };
};
});
