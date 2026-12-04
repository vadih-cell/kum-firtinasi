// Bedouin Bunker — ortak kod (sunucu + tarayıcı)
(function (root) {
  // Haritanın sol yarısı; sağ yarısı aynalanır (a -> b).
  // # sınır kum tepesi · D kum tepesi · R kaya · T çadır · M kumla örtülü sığınak duvarı
  // u sığınak içi (yer altı) · r rampa · a/b doğma noktası · . kum
  const LEFT = [
    '################',
    '#...............',
    '#.TT.....DD.....',
    '#.TT.....DD..RR.',
    '#............RR.',
    '#.....TT.....RR.',
    '#.....TT.....RR.',
    '#............RR.',
    '#..a.........RR.',
    '#...MMMMMMM..RR.',
    '#...MuuuuuM.....',
    '#...MuuuuuM.....',
    '#...MuuMuuM.....',
    '#.a.MuuuuurrR...',
    '#...MuuuuuM.....',
    '#...MuuMuuM...R.',
    '#...MuuauuM...R.',
    '#...MuuuuuM.....',
    '#...MuuuuuM.....',
    '#...MMMrMMM.....',
    '#......r........',
    '#..a............',
    '#............RR.',
    '#.....TT.....RR.',
    '#.....TT.....RR.',
    '#............RR.',
    '#.TT.........RR.',
    '#.TT.....DD..RR.',
    '#........DD..RR.',
    '#..........a....',
    '#...............',
    '################',
  ];
  const N = 32;
  const MAP = LEFT.map((r) => r + [...r].reverse().join('').replace(/a/g, 'b'));
  const SPAWNS = { A: [], B: [] };
  const GRID = MAP.map((row, y) => [...row].map((ch, x) => {
    if (ch === 'a') { SPAWNS.A.push({ x: x + 0.5, y: y + 0.5 }); return y >= 10 && y <= 18 && x >= 5 && x <= 9 ? 'u' : '.'; }
    if (ch === 'b') { SPAWNS.B.push({ x: x + 0.5, y: y + 0.5 }); return y >= 10 && y <= 18 && x >= 22 && x <= 26 ? 'u' : '.'; }
    return ch;
  }));

  // Süs nesneleri (sol yarı; sağa aynalanır). Arabistan'a uygun: akasya, hurma, çalı, seyrek frenk inciri
  const DECOR_L = [
    { x: 11.5, y: 6.5, k: 'akasya' }, { x: 11.5, y: 24.5, k: 'akasya' }, { x: 8.5, y: 1.6, k: 'hurma' },
    { x: 4.6, y: 4.5, k: 'hurma' }, { x: 15.6, y: 14.2, k: 'hurma' }, { x: 12.5, y: 17.5, k: 'kaktus' },
    { x: 9.5, y: 25.6, k: 'cali' }, { x: 2.5, y: 18.5, k: 'cali' }, { x: 12.2, y: 10.8, k: 'cali' },
    { x: 15.5, y: 2.5, k: 'tas' }, { x: 15.5, y: 29.4, k: 'tas' }, { x: 12.6, y: 20.4, k: 'tas' },
    { x: 5.4, y: 10.5, k: 'fener' }, { x: 9.5, y: 18.5, k: 'fener' }, { x: 9.4, y: 10.6, k: 'sandik' },
    { x: 5.5, y: 18.4, k: 'sandik' }, { x: 4.5, y: 7.6, k: 'kaktus' },
  ];
  const DECOR = [];
  for (const d of DECOR_L) { DECOR.push(d); DECOR.push({ x: N - d.x, y: d.y, k: d.k }); }

  const SOLID = { '#': 1, D: 1, R: 1, T: 1, M: 1 };
  const cell = (x, y) => { const cx = Math.floor(x), cy = Math.floor(y); return cx < 0 || cy < 0 || cx >= N || cy >= N ? '#' : GRID[cy][cx]; };
  const solid = (x, y) => !!SOLID[cell(x, y)];

  // DDA ışın: duvara çarpana kadar
  function castRay(ox, oy, ang, maxD) {
    const dx = Math.cos(ang), dy = Math.sin(ang);
    let mx = Math.floor(ox), my = Math.floor(oy);
    const ddx = Math.abs(1 / (dx || 1e-9)), ddy = Math.abs(1 / (dy || 1e-9));
    let sx, sy, tx, ty;
    if (dx < 0) { sx = -1; tx = (ox - mx) * ddx; } else { sx = 1; tx = (mx + 1 - ox) * ddx; }
    if (dy < 0) { sy = -1; ty = (oy - my) * ddy; } else { sy = 1; ty = (my + 1 - oy) * ddy; }
    let side = 0, d = 0, px = mx, py = my;
    for (let i = 0; i < 128; i++) {
      px = mx; py = my;
      if (tx < ty) { d = tx; tx += ddx; mx += sx; side = 0; } else { d = ty; ty += ddy; my += sy; side = 1; }
      if (d > maxD) return { d: maxD, hit: false };
      const c = mx < 0 || my < 0 || mx >= N || my >= N ? '#' : GRID[my][mx];
      if (SOLID[c]) return { d, hit: true, c, side, mx, my, from: GRID[py] ? GRID[py][px] : '.', x: ox + dx * d, y: oy + dy * d };
    }
    return { d: maxD, hit: false };
  }
  const los = (x0, y0, x1, y1) => { const d = Math.hypot(x1 - x0, y1 - y0); return castRay(x0, y0, Math.atan2(y1 - y0, x1 - x0), d).d >= d - 0.01; };

  // Çarpışmalı hareket (yarıçap r)
  function move(p, dx, dy, r = 0.25) {
    const nx = p.x + dx;
    if (!solid(nx + Math.sign(dx) * r, p.y - r) && !solid(nx + Math.sign(dx) * r, p.y + r)) p.x = nx;
    const ny = p.y + dy;
    if (!solid(p.x - r, ny + Math.sign(dy) * r) && !solid(p.x + r, ny + Math.sign(dy) * r)) p.y = ny;
  }

  // Silahlar: [A tarafı modeli, B tarafı modeli]
  const WEAPONS = {
    tabanca: { name: 'Tabanca', models: ['Webley', 'Mauser C96'], dmg: 34, cd: 520, range: 14, spread: 0.035, speed: 1.0 },
    tufek: { name: 'Tüfek', models: ['Lee-Enfield', 'Osmanlı Mauser'], dmg: 80, cd: 1350, range: 30, spread: 0.006, speed: 0.92 },
    makineli: { name: 'Makineli', models: ['Lewis', 'MG 08/15'], dmg: 14, cd: 125, range: 18, spread: 0.07, speed: 0.8, auto: true },
    tekatim: { name: 'Tek Atımlık', models: ['Martini-Henry', 'Peabody-Martini'], dmg: 100, cd: 2300, range: 32, spread: 0.004, speed: 0.95 },
    kilic: { name: 'Kılıç', models: ['Arap kılıcı', 'Osmanlı kılıcı'], dmg: 60, cd: 600, range: 1.35, spread: 0, speed: 1.12 },
  };
  const TEAMS = { A: { name: 'Bedouins', color: '#e0523e' }, B: { name: 'Zabitans', color: '#4fb35a' } };
  const CHARS = {
    lawrence: { name: 'Lawrence', team: 'A', unique: true },
    kuscubasi: { name: 'Kuşçubaşı', team: 'B', unique: true },
    bedevi: { name: 'Bedevi' },
  };
  const TEAM_MAX = 5, WIN_ROUNDS = 4, ROUND_TIME = 150000, MAX_HP = 100;
  const SPEED = { walk: 2.3, run: 3.9 };

  const api = { N, MAP, GRID, SPAWNS, DECOR, cell, solid, castRay, los, move, WEAPONS, TEAMS, CHARS, TEAM_MAX, WIN_ROUNDS, ROUND_TIME, MAX_HP, SPEED };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.BB = api;
})(this);
