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
  // Süs nesneleri (sol yarı; sağa aynalanır). Arabistan'a uygun: akasya, hurma, çalı, seyrek frenk inciri
  const DECOR_L = [
    { x: 11.5, y: 6.5, k: 'akasya' }, { x: 11.5, y: 24.5, k: 'akasya' }, { x: 8.5, y: 1.6, k: 'hurma' },
    { x: 4.6, y: 4.5, k: 'hurma' }, { x: 15.6, y: 14.2, k: 'hurma' }, { x: 12.5, y: 17.5, k: 'kaktus' },
    { x: 9.5, y: 25.6, k: 'cali' }, { x: 2.5, y: 18.5, k: 'cali' }, { x: 12.2, y: 10.8, k: 'cali' },
    { x: 15.5, y: 2.5, k: 'tas' }, { x: 15.5, y: 29.4, k: 'tas' }, { x: 12.6, y: 20.4, k: 'tas' },
    { x: 5.4, y: 10.5, k: 'fener' }, { x: 9.5, y: 18.5, k: 'fener' }, { x: 9.4, y: 10.6, k: 'sandik' },
    { x: 5.5, y: 18.4, k: 'sandik' }, { x: 4.5, y: 7.6, k: 'kaktus' },
  ];

  // ---------- Siper Hattı (1. Dünya Savaşı cephesi) ----------
  // # sınır · R yıkıntı/kaya · . yer (0) · S siper tabanı (−0,9) · F ateş basamağı (−0,4)
  // 1/2 sipere inen rampa (−0,6/−0,3) · c mermi çukuru (−0,35) · a doğma noktası (siper tabanında)
  const SIPER_LEFT = [
    '################',
    '#...............',
    '#....SF.........',
    '#....aF.....c...',
    '#....SF....cc...',
    '#.21SSF.........',
    '#....SF.........',
    '#....aF.....RR..',
    '#....SF.....RR..',
    '#....SSF........',
    '#.....SF..c.....',
    '#.....SF.cc.....',
    '#.....aF........',
    '#.....SF......RR',
    '#.....SF......RR',
    '#.....SF........',
    '#....SS.........',
    '#....SF.....c...',
    '#....SF....ccc..',
    '#....aF.....c...',
    '#....SF.........',
    '#....SF.........',
    '#....SF.....RR..',
    '#....SSF....RR..',
    '#.....SF........',
    '#.....SF..cc....',
    '#.21SSSF...c....',
    '#.....aF........',
    '#.....SF........',
    '#.....SF........',
    '#...............',
    '################',
  ];
  const SIPER_DECOR_L = [
    ...[3.5, 6.5, 10.2, 13.8, 17.5, 20.5, 24.3, 28.2].map((y) => ({ x: 9.2, y, k: 'tel' })),
    { x: 11.5, y: 15.2, k: 'tel' }, { x: 10.8, y: 26.5, k: 'tas' }, { x: 13.5, y: 4.2, k: 'cali' }, { x: 14.6, y: 19.5, k: 'tas' },
    { x: 2.5, y: 2.5, k: 'sandik' }, { x: 2.6, y: 28.4, k: 'sandik' }, { x: 3.2, y: 15.5, k: 'fener' },
  ];

  // ---------- Dünya kurucu: harita + zemin yükseklikleri + çarpışma/görüş kuralları ----------
  // Tek kural: her karenin bir zemin yüksekliği var (duvar boyu 1, göz zeminden 0,5 yukarıda).
  // Yürürken dünyanın tırmanma sınırı kadar yukarı çıkılır, aşağı inmek serbest. Düz haritada hepsi 0 olduğundan eski davranışla aynıdır.
  const N = 32;
  const SOLID = { '#': 1, D: 1, R: 1, T: 1, M: 1 };
  const STEP = 0.5, EYE = 0.5;
  function makeWorld(def) {
    const MAP = def.left.map((r) => r + [...r].reverse().join('').replace(/a/g, 'b'));
    const SPAWNS = { A: [], B: [] };
    const GRID = MAP.map((row, y) => [...row].map((ch, x) => {
      if (ch === 'a' || ch === 'b') { SPAWNS[ch === 'a' ? 'A' : 'B'].push({ x: x + 0.5, y: y + 0.5 }); return def.spawnCell(x, y); }
      return ch;
    }));
    const FH = new Float32Array(N * N);
    let heights = false;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const h = (def.floor && def.floor[GRID[y][x]]) || 0; FH[y * N + x] = h; if (h) heights = true; }
    const CLIMB = def.climb || STEP;   // tek seferde çıkılabilen en büyük yükseklik
    const DECOR = [];
    for (const d of def.decorL) { DECOR.push(d); DECOR.push({ x: N - d.x, y: d.y, k: d.k }); }
    const cell = (x, y) => { const cx = Math.floor(x), cy = Math.floor(y); return cx < 0 || cy < 0 || cx >= N || cy >= N ? '#' : GRID[cy][cx]; };
    const solid = (x, y) => !!SOLID[cell(x, y)];
    const floorAt = (x, y) => { const cx = Math.floor(x), cy = Math.floor(y); return cx < 0 || cy < 0 || cx >= N || cy >= N ? 0 : FH[cy * N + cx]; };

    // DDA ışın: duvara çarpana kadar (yataydaki görüş/mermi yolu)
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
    // 3B görüş: (x0,y0,z0) → (x1,y1,z1) çizgisi duvara ya da zeminin içine girmiyorsa açık
    function los3(x0, y0, z0, x1, y1, z1) {
      const D = Math.hypot(x1 - x0, y1 - y0);
      if (D < 1e-6) return true;
      const dx = (x1 - x0) / D, dy = (y1 - y0) / D, dz = (z1 - z0) / D;
      let mx = Math.floor(x0), my = Math.floor(y0);
      const ddx = Math.abs(1 / (dx || 1e-9)), ddy = Math.abs(1 / (dy || 1e-9));
      let sx, sy, tx, ty;
      if (dx < 0) { sx = -1; tx = (x0 - mx) * ddx; } else { sx = 1; tx = (mx + 1 - x0) * ddx; }
      if (dy < 0) { sy = -1; ty = (y0 - my) * ddy; } else { sy = 1; ty = (my + 1 - y0) * ddy; }
      let t0 = 0;
      for (let i = 0; i < 128; i++) {
        const t1 = Math.min(tx, ty, D);
        if (mx >= 0 && my >= 0 && mx < N && my < N) {
          const h = FH[my * N + mx];
          if (Math.min(z0 + dz * t0, z0 + dz * t1) < h - 1e-4) return false;   // zeminin içinden geçiyor
        }
        if (t1 >= D - 1e-6) return true;
        if (tx < ty) { tx += ddx; mx += sx; } else { ty += ddy; my += sy; }
        t0 = t1;
        if (SOLID[mx < 0 || my < 0 || mx >= N || my >= N ? '#' : GRID[my][mx]]) return false;
      }
      return true;
    }
    const los = (x0, y0, x1, y1) => { const d = Math.hypot(x1 - x0, y1 - y0); return castRay(x0, y0, Math.atan2(y1 - y0, x1 - x0), d).d >= d - 0.01; };
    // göz hizasından göz/gövdeye görüş (yükseklikli)
    const sees = (x0, y0, x1, y1) => {
      const ze = floorAt(x0, y0) + EYE, zb = floorAt(x1, y1);
      return los3(x0, y0, ze, x1, y1, zb + 0.72) || los3(x0, y0, ze, x1, y1, zb + 0.45);
    };
    const canEnter = (h, x, y) => !SOLID[cell(x, y)] && floorAt(x, y) - h <= CLIMB + 1e-6;
    // Çarpışmalı hareket (yarıçap r): duvardan ve tırmanma sınırından yüksek kenardan geçilmez
    function move(p, dx, dy, r = 0.25) {
      const h = floorAt(p.x, p.y), nx = p.x + dx;
      if (canEnter(h, nx + Math.sign(dx) * r, p.y - r) && canEnter(h, nx + Math.sign(dx) * r, p.y + r)) p.x = nx;
      const h2 = floorAt(p.x, p.y), ny = p.y + dy;
      if (canEnter(h2, p.x - r, ny + Math.sign(dy) * r) && canEnter(h2, p.x + r, ny + Math.sign(dy) * r)) p.y = ny;
    }
    // botlar için: komşu kareye yürünebilir mi
    const walk = (x0, y0, x1, y1) => x1 >= 0 && y1 >= 0 && x1 < N && y1 < N && !SOLID[GRID[y1][x1]] && FH[y1 * N + x1] - FH[y0 * N + x0] <= CLIMB + 1e-6;
    return { id: def.id, name: def.name, N, MAP, GRID, FH, heights, SPAWNS, DECOR, cell, solid, floorAt, castRay, los, los3, sees, move, walk };
  }

  const WORLDS = {
    kamp: makeWorld({ id: 'kamp', name: 'Çöl Kampı', left: LEFT, decorL: DECOR_L,
      spawnCell: (x, y) => ((y >= 10 && y <= 18 && ((x >= 5 && x <= 9) || (x >= 22 && x <= 26))) ? 'u' : '.') }),
    siper: makeWorld({ id: 'siper', name: 'Siper Hattı', left: SIPER_LEFT, decorL: SIPER_DECOR_L, spawnCell: () => 'S',
      floor: { S: -0.9, F: -0.4, 1: -0.6, 2: -0.3, c: -0.35 }, climb: 1 }),   // siperin üstü açık her yerinden çıkılır
  };
  const K = WORLDS.kamp;   // eski kod için: varsayılan dünya
  const { MAP, GRID, SPAWNS, DECOR, cell, solid, castRay, los, move } = K;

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

  const api = { N, MAP, GRID, SPAWNS, DECOR, cell, solid, castRay, los, move, WORLDS, EYE, WEAPONS, TEAMS, CHARS, TEAM_MAX, WIN_ROUNDS, ROUND_TIME, MAX_HP, SPEED };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.BB = api;
})(this);
