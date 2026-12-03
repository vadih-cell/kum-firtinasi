// Sunucuda çalışan botlar: gerçek oyuncu gibi koşar, zıplar, silah toplar, ateş eder, kılıç vurur.
const S = require('./public/shared.js');

const NAMES = ['Halid', 'Yusuf', 'Selim', 'Tarık', 'Kerim', 'Zeyd', 'Cafer'];
// Zorluk: nişan hatası, tepki süresi (ms), ateş yavaşlığı, görüş mesafesi
const LEVELS = [
  { name: 'Kolay', err: 0.34, react: [750, 1200], rate: 2.1, sight: 260 },
  { name: 'Normal', err: 0.19, react: [420, 780], rate: 1.45, sight: 360 },
  { name: 'Zor', err: 0.08, react: [200, 420], rate: 1.1, sight: 480 },
];
// Durulabilecek noktalar (x, ayak y)
const WAY = [[55, 105], [240, 105], [425, 105], [150, 150], [330, 150], [75, 195], [405, 195], [240, 225], [95, 240], [385, 240], [30, 225], [450, 225]];
const rnd = (a, b) => a + Math.random() * (b - a);
const pickWay = () => WAY[Math.floor(Math.random() * WAY.length)];

function newAi() { return { tgt: pickWay(), tgtT: 0, wait: 0, seenId: null, seenAt: 0, nextShot: 0 }; }

function makeBot(room, color) {
  const names = new Set([...room.players.values()].map((p) => p.nick));
  const nick = NAMES.find((n) => !names.has(n)) || 'Bot';
  const id = 'bot-' + Math.random().toString(36).slice(2, 9);
  return {
    id, bot: true, nick, color, x: 240, y: 240, vx: 0, vy: 0, f: 1, a: 0, an: 'idle',
    hp: S.MAX_HP, alive: false, inRound: false, w: 'tabanca', ammo: -1, score: 0, lastShot: 0, lastSword: 0, ai: newAi(),
  };
}

// Kat: 0 zemin, 1 alçak raflar, 2 köprü, 3 üst raflar
const level = (y) => (y >= 215 ? 0 : y >= 180 ? 1 : y >= 130 ? 2 : 3);
// Yukarı çıkmak için sıradaki basamak
function nextStep(p, goal) {
  const cur = level(p.y), g = level(goal[1]);
  if (g <= cur) return goal;
  if (cur === 0) return Math.abs(p.x - 75) < Math.abs(p.x - 405) ? [75, 195] : [405, 195];
  if (cur === 1) return p.x < 240 ? [140, 150] : [340, 150];
  return goal;
}

function losClear(x0, y0, x1, y1) {
  const d = Math.hypot(x1 - x0, y1 - y0);
  const h = S.rayCast(x0, y0, Math.atan2(y1 - y0, x1 - x0), d, []);
  return h.kind === 'none';
}

function pickGoal(room, p) {
  const ai = p.ai;
  ai.tgtT = 0;
  const pk = (filter) => {
    let best = null, bd = 1e9;
    room.pickups.forEach((q) => {
      if (!q.on || !filter(q.cur)) return;
      const P = S.PICKUPS[q.i], d = Math.hypot(P.x - p.x, P.y - p.y);
      if (d < bd) { bd = d; best = [P.x, P.y]; }
    });
    return best;
  };
  let g = null;
  if (p.hp < 55) g = pk((k) => k === 'su');
  if (!g && p.w === 'tabanca' && Math.random() < 0.6) g = pk((k) => k !== 'su');
  if (!g && Math.random() < 0.45) {
    const foes = [...room.players.values()].filter((o) => o !== p && o.alive && o.inRound);
    if (foes.length) {
      const o = foes[Math.floor(Math.random() * foes.length)];
      let bw = WAY[0], bd = 1e9;
      for (const w of WAY) { const d = Math.hypot(w[0] - o.x, w[1] - o.y); if (d < bd) { bd = d; bw = w; } }
      g = bw;
    }
  }
  ai.tgt = g || pickWay();
}

// Her sunucu adımında (dt saniye) bir botu yönetir. act: { fire(room,p,as), sword(room,p) }
function think(room, p, dt, now, act) {
  const ai = p.ai, L = LEVELS[room.botLevel] || LEVELS[1];
  const inp = { mx: 0, jumpPressed: false, jumpHeld: true, down: false };
  const active = room.phase === 'playing' || room.phase === 'roundEnd';

  if (active) {
    // görünen en yakın rakip
    let foe = null, fd = 1e9, cur = null, cd = 1e9;
    const sight = room.storm.on ? 95 : L.sight;
    for (const o of room.players.values()) {
      if (o === p || !o.alive || !o.inRound) continue;
      const d = Math.hypot(o.x - p.x, o.y - p.y);
      if (d >= sight || !losClear(p.x, p.y - S.SHOULDER, o.x, o.y - 10)) continue;
      if (d < fd) { fd = d; foe = o; }
      if (o.id === ai.seenId) { cur = o; cd = d; }
    }
    if (cur && cd < fd / 0.6) { foe = cur; fd = cd; } // hedefe yapış, çok daha yakını çıkmadıkça değiştirme

    // hareket
    ai.tgtT += dt;
    if (p.hp < 55 && !ai.healing) { ai.healing = true; pickGoal(room, p); }
    if (ai.wait > 0) ai.wait -= dt;
    else {
      let goal = ai.tgt;
      if (foe && fd < 50 && room.botLevel > 0 && Math.abs(foe.y - p.y) < 20) goal = [foe.x, foe.y]; // yakındakine kılıçla dal
      const st = nextStep(p, goal);
      const dx = st[0] - p.x, dy = st[1] - p.y;
      if (Math.abs(dx) > 4) inp.mx = Math.sign(dx);
      if (dy < -6 && p.onGround && Math.abs(dx) < 60) inp.jumpPressed = true;
      if (dy > 6 && p.onGround && Math.abs(dx) < 50) inp.down = true;
      if (inp.mx && Math.abs(p.vx) < 3 && p.onGround && Math.random() < 0.25) inp.jumpPressed = true;
      if (foe && Math.random() < 0.012) inp.jumpPressed = true; // çatışmada ara sıra zıpla
      if (goal === ai.tgt && Math.abs(goal[0] - p.x) <= 5 && Math.abs(goal[1] - p.y) < 8) { ai.wait = rnd(0.2, 1.0); pickGoal(room, p); }
      if (ai.tgtT > 7) pickGoal(room, p);
    }

    // nişan ve saldırı
    if (foe) {
      if (ai.seenId !== foe.id) {
        ai.seenId = foe.id;
        ai.seenAt = now + rnd(L.react[0], L.react[1]) * (now - (ai.lastFight || 0) < 2500 ? 0.4 : 1);
      }
      ai.lastFight = now;
      p.a = Math.atan2(foe.y - 10 - (p.y - S.SHOULDER), foe.x - p.x);
      p.f = Math.cos(p.a) >= 0 ? 1 : -1;
      const W = S.WEAPONS[p.w] || S.WEAPONS.tabanca;
      if (fd < 27 && Math.abs(foe.y - p.y) < 18 && now - p.lastSword > S.SWORD.cd * 1.3 && now >= ai.seenAt) act.sword(room, p);
      else if (room.phase === 'playing' && now >= ai.seenAt && now >= ai.nextShot && fd < W.range * 0.95) {
        const err = rnd(-L.err, L.err) * (0.6 + fd / 400), as = [];
        for (let i = 0; i < W.pellets; i++) as.push(p.a + err + (W.pellets > 1 ? (i / (W.pellets - 1) - 0.5) * W.spread : (Math.random() - 0.5) * W.spread));
        act.fire(room, p, as);
        ai.nextShot = now + W.cd * L.rate * rnd(1, 1.5);
      }
    } else {
      if (now - (ai.lastFight || 0) > 1500) ai.seenId = null;
      if (inp.mx) p.f = inp.mx;
      p.a = p.f > 0 ? 0 : Math.PI;
    }
  }

  const n = Math.max(1, Math.round(dt * 120)), h = dt / n;
  for (let i = 0; i < n; i++) { S.stepPlayer(p, inp, h); inp.jumpPressed = false; }
  p.an = !p.onGround ? 'jump' : Math.abs(p.vx) > 12 ? 'run' : 'idle';
}

module.exports = { LEVELS, makeBot, newAi, think };
