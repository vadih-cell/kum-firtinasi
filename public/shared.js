// Ortak kod: hem sunucu (Node) hem tarayıcı kullanır.
(function (root) {
  const W = 480, H = 270, T = 15, COLS = 32, ROWS = 18;
  const HW = 5, PH = 20, SHOULDER = 12; // oyuncu yarı genişlik, boy, omuz yüksekliği
  const MAX_PLAYERS = 5, WIN_ROUNDS = 3, MAX_HP = 100;

  // # kum (katı)  B harabe taşı (katı)  R kaya (katı)  - tahta raf (alttan geçilir)
  const MAP = [
    '................................',
    '................................',
    '................................',
    '................................',
    '................................',
    '................................',
    '................................',
    '..-----......------......-----..',
    '................................',
    '................................',
    '........------BBBB------........',
    '................................',
    '................................',
    '...----..................----...',
    '..........B..........B..........',
    '##........B....RR....B........##',
    '################################',
    '################################',
  ];

  const WEAPONS = {
    tabanca:  { name: 'Tabanca',  dmg: 22, cd: 380,  range: 520,  spread: 0.03, pellets: 1, ammo: -1, kb: 40 },
    pompali:  { name: 'Çifte',    dmg: 13, cd: 850,  range: 190,  spread: 0.32, pellets: 6, ammo: 6,  kb: 30 },
    makineli: { name: 'Makineli', dmg: 9,  cd: 110,  range: 480,  spread: 0.09, pellets: 1, ammo: 45, kb: 25 },
    tufek:    { name: 'Tüfek',    dmg: 80, cd: 1200, range: 1000, spread: 0,    pellets: 1, ammo: 5,  kb: 140 },
  };
  const SWORD = { dmg: 45, cd: 450, reach: 28, kb: 210 };

  const SPAWNS = [
    { x: 37, y: 240 }, { x: 443, y: 240 }, { x: 240, y: 150 }, { x: 70, y: 105 }, { x: 410, y: 105 },
  ];
  // Yerden alınanlar (x merkez, y zemin)
  const PICKUPS = [
    { x: 240, y: 105, k: 'tufek' },
    { x: 55,  y: 105, k: 'pompali' },
    { x: 425, y: 105, k: 'makineli' },
    { x: 75,  y: 195, k: 'su' },
    { x: 405, y: 195, k: 'su' },
    { x: 240, y: 225, k: 'rastgele' },
  ];
  const BARRELS = [ { x: 135, y: 240 }, { x: 345, y: 240 }, { x: 180, y: 150 } ];
  const BARREL_W = 10, BARREL_H = 12;

  function tileAt(x, y) {
    const tx = Math.floor(x / T), ty = Math.floor(y / T);
    if (tx < 0 || tx >= COLS || ty < 0 || ty >= ROWS) return '.';
    return MAP[ty][tx];
  }
  function isSolid(c) { return c === '#' || c === 'B' || c === 'R'; }

  // Mermi izi: ilk çarptığı şeyi döndürür
  function rayCast(x0, y0, ang, range, targets) {
    const dx = Math.cos(ang), dy = Math.sin(ang);
    for (let d = 0; d <= range; d += 2) {
      const x = x0 + dx * d, y = y0 + dy * d;
      if (x < 0 || x > W || y < -40 || y > H) return { x, y, kind: 'out' };
      if (isSolid(tileAt(x, y))) return { x, y, kind: 'tile' };
      for (const t of targets) {
        if (x >= t.x && x <= t.x + t.w && y >= t.y && y <= t.y + t.h) return { x, y, kind: t.kind, t };
      }
    }
    return { x: x0 + dx * range, y: y0 + dy * range, kind: 'none' };
  }

  // Platform fiziği (istemci kendi karakteri için kullanır)
  const PHYS = { SPEED: 105, ACC: 1100, AIR: 700, FRIC: 1300, GRAV: 950, JUMP: 330, MAXFALL: 480 };
  function stepPlayer(p, inp, dt) {
    const target = inp.mx * PHYS.SPEED;
    const acc = p.onGround ? (inp.mx ? PHYS.ACC : PHYS.FRIC) : PHYS.AIR;
    if (p.vx < target) p.vx = Math.min(target, p.vx + acc * dt);
    else if (p.vx > target) p.vx = Math.max(target, p.vx - acc * dt);

    if (inp.jumpPressed) p.jbuf = 0.12; else p.jbuf = Math.max(0, (p.jbuf || 0) - dt);
    p.coyote = p.onGround ? 0.09 : Math.max(0, (p.coyote || 0) - dt);
    if (p.jbuf > 0 && p.coyote > 0) { p.vy = -PHYS.JUMP; p.jbuf = 0; p.coyote = 0; p.onGround = false; }
    if (!inp.jumpHeld && p.vy < -140) p.vy = -140; // kısa basınca alçak zıplama
    if (inp.down && p.onGround) p.dropT = 0.22;
    p.dropT = Math.max(0, (p.dropT || 0) - dt);

    p.vy = Math.min(PHYS.MAXFALL, p.vy + PHYS.GRAV * dt);

    // yatay
    p.x += p.vx * dt;
    const ys = [p.y - PH + 1, p.y - PH / 2, p.y - 1];
    if (p.vx > 0) {
      for (const sy of ys) if (isSolid(tileAt(p.x + HW, sy))) { p.x = Math.floor((p.x + HW) / T) * T - HW - 0.01; p.vx = 0; break; }
    } else if (p.vx < 0) {
      for (const sy of ys) if (isSolid(tileAt(p.x - HW, sy))) { p.x = (Math.floor((p.x - HW) / T) + 1) * T + HW + 0.01; p.vx = 0; break; }
    }
    if (p.x < HW) { p.x = HW; p.vx = 0; }
    if (p.x > W - HW) { p.x = W - HW; p.vx = 0; }

    // dikey
    const prevY = p.y;
    p.y += p.vy * dt;
    p.onGround = false;
    const xs = [p.x - HW + 1, p.x + HW - 1];
    if (p.vy >= 0) {
      const ty = Math.floor(p.y / T), top = ty * T;
      for (const sx of xs) {
        const c = tileAt(sx, p.y);
        if (isSolid(c) || (c === '-' && prevY <= top + 0.5 && p.dropT <= 0)) { p.y = top; p.vy = 0; p.onGround = true; break; }
      }
    } else {
      for (const sx of xs) {
        if (isSolid(tileAt(sx, p.y - PH))) { p.y = (Math.floor((p.y - PH) / T) + 1) * T + PH; p.vy = 0; break; }
      }
    }
    if (p.y > H + 20) { p.y = 240; p.vy = 0; }
    if (p.y < PH - 30) { p.y = PH - 30; p.vy = 0; }
  }

  const api = { W, H, T, COLS, ROWS, HW, PH, SHOULDER, MAX_PLAYERS, WIN_ROUNDS, MAX_HP,
    MAP, WEAPONS, SWORD, SPAWNS, PICKUPS, BARRELS, BARREL_W, BARREL_H, PHYS,
    tileAt, isSolid, rayCast, stepPlayer };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.S = api;
})(this);
