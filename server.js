const path = require('path');
const http = require('http');
const express = require('express');
const { Server } = require('socket.io');
const S = require('./public/shared.js');
const BOTS = require('./bots.js');
const crypto = require('crypto');

// Admin: oyuna gizli şifre nickiyle girilir; ekranda "Keserci" görünür. Repoda şifrenin kendisi değil, özeti durur.
const sha = (v) => crypto.createHash('sha256').update(String(v)).digest('hex');
const ADMIN_NAME = 'Keserci';
const ADMIN_PASS_HASH = process.env.ADMIN_PASS ? sha(process.env.ADMIN_PASS.trim().toLowerCase()) : 'be1ddb345d6f237c0d5f9634044af59ef9439b05a569f631fe5785e28e591411';
const isAdminNick = (n) => typeof n === 'string' && n.length > 0 && n.length < 60 &&
  crypto.timingSafeEqual(Buffer.from(sha(n.trim().toLowerCase())), Buffer.from(ADMIN_PASS_HASH));
// Başkası kendine "Keserci" adını veremez; "Keserci" ile başlayan her isim (yanlış yazılmış şifre dahil) herkese "Bedevi" görünür
const publicNick = (n) => { const c = String(n || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 12) || 'Bedevi'; return /^keserc[iı]/.test(c.toLocaleLowerCase('tr')) ? 'Bedevi' : c; };
const CLOSED = 'Şimdilik oyunu sadece Keserci kuruyor. Davet linkiyle katılabilirsin.';

const app = express();
// Sürüm: Render'daki commit (yoksa açılış zamanı). Bunker sayfası betikleri ?v=sürüm ile ister: tarayıcı eski dosyayı kullanamaz
const VER = (process.env.RENDER_GIT_COMMIT || '').slice(0, 7) || Date.now().toString(36);
let bunkerHtml = null;
app.get(['/bunker/', '/bunker/index.html'], (req, res) => {
  if (req.path === '/bunker') return res.redirect(301, '/bunker/' + req.originalUrl.slice(7));   // eğik çizgisiz adres: eskisi gibi /bunker/'e
  if (!bunkerHtml) bunkerHtml = require('fs').readFileSync(path.join(__dirname, 'public/bunker/index.html'), 'utf8')
    .replace(/src="(bshared|bunker)\.js"/g, `src="$1.js?v=${VER}"`)
    .replace('<h1>BEDOUINS<br>BUNKER</h1>', `<h1>BEDOUINS<br>BUNKER</h1>\n  <div style="font-size:11px;opacity:.5;margin:-4px 0 6px">sürüm ${VER}</div>`);
  res.set('Cache-Control', 'no-cache').type('html').send(bunkerHtml);
});
app.use(express.static(path.join(__dirname, 'public'), { maxAge: 0 })); // güncellemeler hemen görünsün
app.get('/saglik', (req, res) => res.send('ok'));
const server = http.createServer(app);
const io = new Server(server, { pingInterval: 10000, pingTimeout: 8000 });

const COLORS = ['#ff5a4e', '#4ea8ff', '#5ee06a', '#ffd23f', '#d58bff'];
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const rooms = new Map();

const num = (v, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const cleanNick = (n) => String(n || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 12) || 'Bedevi';

function newCode() {
  let c;
  do { c = Array.from({ length: 5 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join(''); }
  while (rooms.has(c));
  return c;
}

function makeRoom(fixed) {
  const code = fixed || newCode();
  const room = {
    code, hostId: null, players: new Map(), phase: 'lobby', phaseEnd: 0, round: 0, winnerId: null,
    botLevel: 0,
    pickups: S.PICKUPS.map((p, i) => ({ i, k: p.k, on: true, back: 0, cur: p.k })),
    barrels: S.BARRELS.map((b, i) => ({ i, on: true })),
    storm: { on: false, until: 0, next: 0 },
  };
  rooms.set(code, room);
  return room;
}
// Her zaman açık online oda
const ONLINE = 'ONLINE';
function onlineRoom() { let r = rooms.get(ONLINE); if (!r) { r = makeRoom(ONLINE); r.persistent = true; } return r; }
onlineRoom();
const sameName = (a, b) => a.toLocaleLowerCase('tr') === b.toLocaleLowerCase('tr');
const NAME_TAKEN = 'Bu isim şu an odada kullanılıyor, başka bir isim seç.';
function resetToLobby(room) {
  room.phase = 'lobby'; room.round = 0; room.autoAt = 0; room.backAt = 0; room.storm.on = false;
  for (const p of room.players.values()) { p.alive = false; p.inRound = false; p.score = 0; }
}

function lobbyInfo(room) {
  return {
    code: room.code, phase: room.phase, hostId: room.hostId, adminId: room.adminId, botLevel: room.botLevel,
    online: !!room.persistent, autoLeft: room.autoAt ? Math.max(0, room.autoAt - Date.now()) : null, backLeft: room.backAt ? Math.max(0, room.backAt - Date.now()) : null,
    players: [...room.players.values()].map((p) => ({ id: p.id, nick: p.nick, color: p.color, score: p.score, bot: !!p.bot })),
  };
}
function sendLobby(room) { io.to(room.code).emit('lobby', lobbyInfo(room)); }
function fx(room, data) { io.to(room.code).emit('fx', data); }

function freeColor(room) {
  const used = new Set([...room.players.values()].map((p) => p.color));
  return COLORS.find((c) => !used.has(c)) || COLORS[0];
}
function addBot(room) {
  if (room.players.size >= S.MAX_PLAYERS) return;
  const b = BOTS.makeBot(room, freeColor(room));
  room.players.set(b.id, b);
}
const humans = (room) => [...room.players.values()].filter((p) => !p.bot);

function addPlayer(room, socket, nick) {
  const color = freeColor(room);
  const p = {
    id: socket.id, nick: cleanNick(nick), color, x: 240, y: 240, vx: 0, vy: 0, f: 1, a: 0, an: 'idle',
    hp: S.MAX_HP, alive: false, inRound: false, w: 'tabanca', ammo: -1, score: 0, lastShot: 0, lastSword: 0,
  };
  room.players.set(socket.id, p);
  if (!room.hostId) room.hostId = socket.id;
  socket.join(room.code);
  socket.data.room = room.code;
  return p;
}

function randomWeapon() {
  const ks = ['pompali', 'makineli', 'tufek'];
  return ks[Math.floor(Math.random() * ks.length)];
}

function startMatch(room) {
  room.autoAt = 0; room.backAt = 0;
  for (const p of room.players.values()) p.score = 0;
  room.round = 0;
  room.winnerId = null;
  startRound(room);
}

function startRound(room) {
  room.round++;
  const now = Date.now();
  room.pickups.forEach((pk) => { pk.on = true; pk.back = 0; pk.cur = pk.k === 'rastgele' ? randomWeapon() : pk.k; });
  room.barrels.forEach((b) => { b.on = true; });
  room.storm = { on: false, until: 0, next: now + (process.env.STORM_SOON ? 14000 : 23000 + Math.random() * 15000) };
  const order = S.SPAWNS.map((s, i) => i).sort(() => Math.random() - 0.5);
  const spawns = {};
  let i = 0;
  for (const p of room.players.values()) {
    const s = S.SPAWNS[order[i++ % order.length]];
    Object.assign(p, { x: s.x, y: s.y, vx: 0, vy: 0, hp: S.MAX_HP, alive: true, inRound: true, w: 'tabanca', ammo: -1, an: 'idle', f: s.x < 240 ? 1 : -1 });
    p.a = p.f > 0 ? 0 : Math.PI;
    if (p.bot) { p.ai = BOTS.newAi(); p.onGround = false; p.jbuf = 0; p.coyote = 0; p.dropT = 0; }
    spawns[p.id] = { x: s.x, y: s.y };
  }
  room.phase = 'countdown';
  room.phaseEnd = now + 3000;
  io.to(room.code).emit('round', { round: room.round, spawns });
  sendLobby(room);
}

function kill(room, victim, killerId, how) {
  if (!victim.alive) return;
  victim.alive = false;
  victim.hp = 0;
  fx(room, { t: 'die', id: victim.id, by: killerId, how });
}

function damage(room, victim, amount, killerId, how, kx, ky) {
  if (!victim.alive || room.phase !== 'playing') return;
  victim.hp -= amount;
  if (victim.bot) { victim.vx += kx || 0; victim.vy += ky || 0; }
  fx(room, { t: 'hit', id: victim.id, kx, ky, by: killerId });
  if (victim.hp <= 0) kill(room, victim, killerId, how);
}

function explode(room, b, byId) {
  if (!b.on) return;
  b.on = false;
  const bx = S.BARRELS[b.i].x, by = S.BARRELS[b.i].y - S.BARREL_H / 2;
  fx(room, { t: 'boom', x: bx, y: by });
  const R = 75;
  for (const p of room.players.values()) {
    if (!p.alive) continue;
    const dx = p.x - bx, dy = (p.y - 10) - by, d = Math.hypot(dx, dy);
    if (d < R) {
      const k = 1 - d / R;
      const n = d || 1;
      damage(room, p, Math.round(20 + 60 * k), byId, 'varil', (dx / n) * 280 * k, -180 * k - 60);
    }
  }
  for (const o of room.barrels) {
    if (!o.on) continue;
    const ox = S.BARRELS[o.i].x, oy = S.BARRELS[o.i].y - S.BARREL_H / 2;
    if (Math.hypot(ox - bx, oy - by) < 60) setTimeout(() => explode(room, o, byId), 150);
  }
}

function targetsFor(room, exceptId) {
  const t = [];
  for (const p of room.players.values()) {
    if (p.alive && p.id !== exceptId) t.push({ kind: 'p', id: p.id, x: p.x - 6, y: p.y - 21, w: 12, h: 21 });
  }
  for (const b of room.barrels) {
    if (b.on) { const B = S.BARRELS[b.i]; t.push({ kind: 'b', b, x: B.x - S.BARREL_W / 2, y: B.y - S.BARREL_H, w: S.BARREL_W, h: S.BARREL_H }); }
  }
  return t;
}

function tick() {
  const now = Date.now();
  for (const room of rooms.values()) {
    if (room.persistent) {
      if (room.phase === 'lobby') {
        if (humans(room).length >= 1 && room.players.size >= 2) {
          if (!room.autoAt) { room.autoAt = now + 15000; sendLobby(room); }
          else if (now >= room.autoAt) { room.autoAt = 0; startMatch(room); }
          else if (now - (room.ping || 0) > 1000) { room.ping = now; sendLobby(room); }
        } else if (room.autoAt) { room.autoAt = 0; sendLobby(room); }
      } else if (room.phase === 'matchEnd') {
        if (!room.backAt) { room.backAt = now + 9000; sendLobby(room); }
        else if (now >= room.backAt) { resetToLobby(room); sendLobby(room); }
      }
    }
    if (room.phase === 'lobby') continue;
    if (room.phase === 'countdown' && now >= room.phaseEnd) room.phase = 'playing';
    if (room.phase !== 'matchEnd') for (const p of room.players.values()) if (p.bot && p.alive) BOTS.think(room, p, 0.05, now, BOT_ACT);

    if (room.phase === 'playing') {
      // yerden alma
      room.pickups.forEach((pk) => {
        if (!pk.on) { if (now >= pk.back) { pk.on = true; if (pk.k === 'rastgele') pk.cur = randomWeapon(); } return; }
        const P = S.PICKUPS[pk.i];
        for (const p of room.players.values()) {
          if (!p.alive) continue;
          if (Math.abs(p.x - P.x) < 11 && p.y > P.y - 18 && p.y - S.PH < P.y) {
            if (pk.cur === 'su') {
              if (p.hp >= S.MAX_HP) continue;
              p.hp = Math.min(S.MAX_HP, p.hp + 40);
              pk.back = now + 15000;
            } else {
              p.w = pk.cur; p.ammo = S.WEAPONS[pk.cur].ammo;
              pk.back = now + 12000;
            }
            pk.on = false;
            fx(room, { t: 'pick', id: p.id, k: pk.cur });
            break;
          }
        }
      });
      // kum fırtınası
      if (!room.storm.on && now >= room.storm.next) { room.storm.on = true; room.storm.until = now + 8000; fx(room, { t: 'storm' }); }
      if (room.storm.on && now >= room.storm.until) { room.storm.on = false; room.storm.next = now + 30000 + Math.random() * 15000; }

      const inRound = [...room.players.values()].filter((p) => p.inRound);
      const alive = inRound.filter((p) => p.alive);
      if (alive.length <= 1 && inRound.length >= 2) {
        const w = alive[0];
        if (w) w.score++;
        room.phase = 'roundEnd';
        room.phaseEnd = now + 3000;
        room.storm.on = false;
        io.to(room.code).emit('roundEnd', { winnerId: w ? w.id : null });
      }
    } else if (room.phase === 'roundEnd' && now >= room.phaseEnd) {
      const champ = [...room.players.values()].find((p) => p.score >= S.WIN_ROUNDS);
      if (champ) {
        room.phase = 'matchEnd';
        room.winnerId = champ.id;
        io.to(room.code).emit('matchEnd', { winnerId: champ.id });
        sendLobby(room);
      } else if (room.players.size >= 2) startRound(room);
      else { room.phase = 'lobby'; sendLobby(room); }
    }

    io.to(room.code).volatile.emit('snap', {
      ph: room.phase, pe: Math.max(0, room.phaseEnd - now), r: room.round, st: room.storm.on,
      pl: [...room.players.values()].map((p) => [p.id, Math.round(p.x * 10) / 10, Math.round(p.y * 10) / 10,
        Math.round(p.a * 100) / 100, p.f, p.an, p.hp, p.alive ? 1 : 0, p.inRound ? 1 : 0, p.w, p.ammo, p.score]),
      pk: room.pickups.map((pk) => (pk.on ? pk.cur : 0)),
      br: room.barrels.map((b) => (b.on ? 1 : 0)),
    });
  }
}
setInterval(tick, 50);

io.on('connection', (socket) => {
  const roomOf = () => rooms.get(socket.data.room);
  const me = () => { const r = roomOf(); return r && r.players.get(socket.id); };

  socket.on('create', (d, cb) => {
    if (typeof cb !== 'function' || socket.data.room) return;
    const room = makeRoom(); // botlarla oynamak için özel oda; kuran kişi yönetir
    room.solo = true;
    addPlayer(room, socket, isAdminNick(d && d.nick) ? ADMIN_NAME : publicNick(d && d.nick));
    room.adminId = socket.id;
    cb({ ok: true, id: socket.id, code: room.code, admin: true, solo: true });
    sendLobby(room);
  });

  socket.on('join', (d, cb) => {
    if (typeof cb !== 'function' || socket.data.room) return;
    const code = String((d && d.code) || '').toUpperCase().slice(0, 8);
    const room = code === ONLINE ? onlineRoom() : rooms.get(code);
    if (!room || room.solo) return cb({ err: 'Oda bulunamadı.' });
    const admin = isAdminNick(d && d.nick), nick = admin ? ADMIN_NAME : publicNick(d && d.nick);
    if ([...room.players.values()].some((p) => sameName(p.nick, nick))) return cb({ err: NAME_TAKEN, name: true });
    if (room.players.size >= S.MAX_PLAYERS) {
      const b = [...room.players.values()].reverse().find((p) => p.bot);
      if (b && ['lobby', 'matchEnd'].includes(room.phase)) room.players.delete(b.id);
      else return cb({ err: 'Oda dolu (en fazla 5 kişi).' });
    }
    addPlayer(room, socket, nick);
    if (admin) { room.adminId = socket.id; room.hostId = socket.id; }
    cb({ ok: true, id: socket.id, code: room.code, phase: room.phase, round: room.round, admin });
    sendLobby(room);
  });

  socket.on('toLobby', () => {
    const room = roomOf();
    if (!room || room.adminId !== socket.id || room.phase === 'lobby') return;
    resetToLobby(room);
    sendLobby(room);
  });

  socket.on('start', () => {
    const room = roomOf();
    if (!room || room.adminId !== socket.id) return; // oyunu sadece Keserci başlatır
    if ((room.phase === 'lobby' || room.phase === 'matchEnd') && room.players.size >= 2) startMatch(room);
  });

  socket.on('st', (d) => {
    const p = me();
    if (!p || !p.alive || !d) return;
    p.x = clamp(num(d.x, p.x), 0, S.W);
    p.y = clamp(num(d.y, p.y), -30, S.H + 20);
    p.a = num(d.a, p.a);
    p.f = d.f === -1 ? -1 : 1;
    p.an = ['idle', 'run', 'jump'].includes(d.an) ? d.an : 'idle';
  });

  socket.on('shoot', (d) => {
    const room = roomOf(), p = me();
    if (!room || !p || !d) return;
    let x = num(d.x, p.x), y = num(d.y, p.y);
    if (Math.hypot(x - p.x, y - p.y) > 40) { x = p.x; y = p.y; }
    fire(room, p, Array.isArray(d.as) ? d.as : [], x, y);
  });

  socket.on('sword', () => {
    const room = roomOf(), p = me();
    if (room && p) swordHit(room, p);
  });

  socket.on('addBot', () => {
    const room = roomOf();
    if (!room || room.adminId !== socket.id || !['lobby', 'matchEnd'].includes(room.phase)) return;
    addBot(room); sendLobby(room);
  });
  socket.on('removeBot', (d) => {
    const room = roomOf();
    if (!room || room.adminId !== socket.id || !['lobby', 'matchEnd'].includes(room.phase)) return;
    const b = room.players.get(d && d.id);
    if (b && b.bot) { room.players.delete(b.id); sendLobby(room); }
  });
  socket.on('botLevel', (d) => {
    const room = roomOf();
    if (!room || room.adminId !== socket.id) return;
    room.botLevel = Math.max(0, Math.min(2, Math.round(num(d && d.lv, 1))));
    sendLobby(room);
  });

  socket.on('disconnect', () => {
    const room = roomOf();
    if (!room) return;
    const p = room.players.get(socket.id);
    room.players.delete(socket.id);
    if (p) fx(room, { t: 'left', id: socket.id, nick: p.nick });
    if (room.adminId === socket.id) { // admin çıkınca botlar da gider
      room.adminId = null;
      for (const b of [...room.players.values()]) if (b.bot) room.players.delete(b.id);
    }
    const hs = humans(room);
    if (hs.length === 0) {
      if (room.persistent) { for (const b of [...room.players.values()]) room.players.delete(b.id); resetToLobby(room); room.hostId = null; return; }
      rooms.delete(room.code); return;
    }
    if (room.hostId === socket.id) room.hostId = hs[0].id;
    if (room.phase !== 'lobby' && room.players.size < 2) { room.phase = 'lobby'; room.round = 0; }
    sendLobby(room);
  });
});

function fire(room, p, asIn, x = p.x, y = p.y) {
  if (!p.alive || room.phase !== 'playing') return;
  const W = S.WEAPONS[p.w];
  const now = Date.now();
  if (now - p.lastShot < W.cd * 0.85) return;
  p.lastShot = now;
  if (p.ammo > 0) p.ammo--;
  const usedW = p.w;
  if (p.ammo === 0) { p.w = 'tabanca'; p.ammo = -1; }
  const as = asIn.slice(0, W.pellets);
  const base = num(as[0], p.a);
  while (as.length < W.pellets) as.push(base);
  const sx = x, sy = y - S.SHOULDER;
  const lines = [], dmgTo = new Map();
  for (let ang of as) {
    ang = num(ang, base);
    const ox = sx + Math.cos(ang) * 9, oy = sy + Math.sin(ang) * 9;
    const hit = S.rayCast(ox, oy, ang, W.range, targetsFor(room, p.id));
    lines.push([Math.round(ox), Math.round(oy), Math.round(hit.x), Math.round(hit.y), hit.kind]);
    if (hit.kind === 'p') {
      const e = dmgTo.get(hit.t.id) || { dmg: 0, kx: 0 };
      e.dmg += W.dmg; e.kx += Math.cos(ang) * W.kb;
      dmgTo.set(hit.t.id, e);
    } else if (hit.kind === 'b') explode(room, hit.t.b, p.id);
  }
  fx(room, { t: 'shot', id: p.id, w: usedW, lines });
  for (const [id, e] of dmgTo) {
    const v = room.players.get(id);
    if (v) damage(room, v, e.dmg, p.id, usedW, e.kx, -40);
  }
}

function swordHit(room, p) {
  if (!p.alive || room.phase !== 'playing') return;
  const now = Date.now();
  if (now - p.lastSword < S.SWORD.cd * 0.85) return;
  p.lastSword = now;
  fx(room, { t: 'slash', id: p.id, f: p.f });
  for (const v of room.players.values()) {
    if (!v.alive || v.id === p.id) continue;
    const dx = (v.x - p.x) * p.f;
    if (dx > -4 && dx < S.SWORD.reach + 6 && Math.abs(v.y - p.y) < 20) damage(room, v, S.SWORD.dmg, p.id, 'kilic', p.f * S.SWORD.kb, -120);
  }
  for (const b of room.barrels) {
    if (!b.on) continue;
    const B = S.BARRELS[b.i], dx = (B.x - p.x) * p.f;
    if (dx > -4 && dx < S.SWORD.reach + 6 && Math.abs(B.y - p.y) < 20) explode(room, b, p.id);
  }
}
const BOT_ACT = { fire: (room, p, as) => fire(room, p, as), sword: swordHit };

const stats = require('./stats.js')();   // oyuncu istatistikleri (admin uygulaması)
const bunkerApi = require('./bunker-server.js')(io, { isAdminNick, publicNick, ADMIN_NAME, CLOSED, stats, VER }); // Bedouin Bunker (/bunker)

// Admin uygulaması (/admin): kim ne kadar oynadı, öldürme/ölüm. Sadece yönetici şifresiyle; yanlış denemeler yavaşlatılır.
const tries = new Map();
app.get('/api/bunker/stats/public', async (req, res) => {   // lobideki "İstatistikler": herkes görür
  await stats.ready;
  res.set('Cache-Control', 'no-store').json(stats.publicView(String(req.query.dev || '')));
});
app.post('/api/bunker/stats', express.json({ limit: '2kb' }), async (req, res) => {
  const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim(), t = tries.get(ip) || { n: 0, at: 0 };
  if (t.n >= 6 && Date.now() - t.at < 10 * 60000) return res.status(429).json({ err: 'Çok fazla yanlış deneme. 10 dakika sonra tekrar dene.' });
  if (!isAdminNick(req.body && req.body.pass)) { tries.set(ip, { n: (Date.now() - t.at < 10 * 60000 ? t.n : 0) + 1, at: Date.now() }); return res.status(403).json({ err: 'Şifre yanlış.' }); }
  tries.delete(ip);
  await stats.ready;
  res.set('Cache-Control', 'no-store').json(bunkerApi.statsView());
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log('Bedouin Storm çalışıyor: http://localhost:' + PORT));
