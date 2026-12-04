(() => {
  const { W, H, T, COLS, ROWS, PH, SHOULDER, WEAPONS, SWORD, PICKUPS, BARRELS, BARREL_W, BARREL_H, MAP } = S;
  const $ = (id) => document.getElementById(id);
  const cv = $('game'), ctx = cv.getContext('2d');
  const ui = $('ui'), uctx = ui.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
  if (isTouch) document.body.classList.add('touch');
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
  };

  // ================= PİKSEL SPRITE'LAR =================
  function hexRgb(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  function sprite(rows, pal, rim) {
    const h = rows.length, w = Math.max(...rows.map((r) => r.length));
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d');
    rows.forEach((r, y) => [...r].forEach((ch, x) => { if (pal[ch]) { g.fillStyle = pal[ch]; g.fillRect(x, y, 1, 1); } }));
    if (rim) {
      const id = g.getImageData(0, 0, w, h), d = id.data, src = new Uint8ClampedArray(d);
      const op = (x, y) => x >= 0 && y >= 0 && x < w && y < h && src[(y * w + x) * 4 + 3] > 0;
      const [rr, rg, rb] = hexRgb(rim);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        if (!op(x, y)) continue;
        const top = !op(x, y - 1), side = !op(x - 1, y) || !op(x + 1, y);
        if (!top && !side) continue;
        const k = top ? 0.55 : 0.4, i = (y * w + x) * 4;
        d[i] = lerp(d[i], rr, k); d[i + 1] = lerp(d[i + 1], rg, k); d[i + 2] = lerp(d[i + 2], rb, k);
      }
      g.putImageData(id, 0, 0);
    }
    return c;
  }

  // Bedevi: beyaz kefiye + siyah agal, beyaz entari, koyu kahve abaya (altın kenarlı), kuşakta hançer
  const BPAL = { k: '#f2ead8', K: '#c8b99c', a: '#1a1414', s: '#c98d5c', S: '#9a6236', e: '#1a0f0a', b: '#3a2418',
    t: '#ece0c4', T: '#b9a685', c: '#4a2c1c', C: '#c99a2e', l: '#6b3d1f', d: '#e0b23a', f: '#3a2414' };
  const TOP = [
    '....kkkk....',
    '...kkkkkkk..',
    '...aaaaaaa..',
    '..Kkksssss..',
    '..Kkksssess.',
    '..KkksbbbS..',
    '..KKkkbbb...',
    '.cKKKkttttc.',
    '.ccKctttCc..',
  ];
  const MID = (fl) => [
    (fl ? 'c' : '.') + 'cccCtttCc..',
    (fl ? 'c' : '.') + 'cccCtttCc..',
    '.cccClllCd..',
    (fl ? 'c' : '.') + 'cccCttdCc..',
    '.cccCtttCc..',
    '.cccCtTtCc..',
    '..ccCtTtCc..',
  ];
  const LEGS = {
    idle: ['..ccCtTtC...', '...cCtTtC...', '....tTtT....', '....ff.ff...'],
    runA: ['..ccCtTtTC..', '...cCtT.tT..', '....tt..tt..', '...ff....ff.'],
    runB: ['..ccCtTtC...', '...cCtTtC...', '.....tTt....', '.....fff....'],
    jump: ['..ccCtTtTC..', '...cCtTtT...', '....tt.tt...', '....f...f...'],
  };
  const RIM = '#ffae5e';
  const BODY = {
    idle: sprite([...TOP, ...MID(false), ...LEGS.idle], BPAL, RIM),
    idle2: sprite([...TOP, ...MID(true), ...LEGS.idle], BPAL, RIM),
    runA: sprite([...TOP, ...MID(true), ...LEGS.runA], BPAL, RIM),
    runB: sprite([...TOP, ...MID(false), ...LEGS.runB], BPAL, RIM),
    jump: sprite([...TOP, ...MID(true), ...LEGS.jump], BPAL, RIM),
  };

  const GPAL = { g: '#55556a', G: '#b4b4c4', w: '#8a5230', W: '#b07040', S: '#dfe3ea', s: '#a9aebb', d: '#e0b23a', C: '#c99a2e' };
  const WSPR = {
    tabanca: { c: sprite(['GGGGGG', 'ggw...', 'w.....'], GPAL, RIM), oy: 1 },
    pompali: { c: sprite(['...GGGGGGGGGG', 'wwwwwgggggggg', 'www..........'], GPAL, RIM), oy: 1 },
    makineli: { c: sprite(['.....GGG......', '....GgggG.....', 'wwwwGGGGGGGGGG', 'ww..g.........'], GPAL, RIM), oy: 2 },
    tufek: { c: sprite(['WWWWWWWWWWGGGGGGG', 'www..............'], GPAL, RIM), oy: 0 },
    kilic: { c: sprite(['...........S', '.......SSSs.', 'dCSSSSSSs...', 'd...........'], GPAL), oy: 2 },
  };
  const SKIN = sprite(['..ll.....', '.lbbbb...', 'bbbbbbbb.', 'bBbbbbbbb', 'bBbbbbbbb', '.bbbbbbb.', '..bbbbb..'],
    { l: '#3a2414', b: '#8a5a2e', B: '#c08a50' }, '#ffd08a');
  const BARREL = sprite(['.hhhhhhhh.', 'hwWwwwwWwh', 'rrrrrrrrrr', 'hwkwwwwkwh', 'hwwkwwkwwh', 'hwwwkkwwwh', 'hwwwkkwwwh',
    'hwwkwwkwwh', 'hwkwwwwkwh', 'rrrrrrrrrr', 'hwWwwwwWwh', '.hhhhhhhh.'],
    { h: '#2a1a12', w: '#8a4f2a', W: '#a8663a', r: '#c0392b', k: '#1a0f0a' }, '#ffae5e');

  // yerdeki eşyalar parlak çerçeveli görünsün
  function outlined(src, col) {
    const c = document.createElement('canvas'); c.width = src.width + 2; c.height = src.height + 2;
    const g = c.getContext('2d');
    for (const [dx, dy] of [[0, 1], [2, 1], [1, 0], [1, 2]]) g.drawImage(src, dx, dy);
    g.globalCompositeOperation = 'source-in'; g.fillStyle = col; g.fillRect(0, 0, c.width, c.height);
    g.globalCompositeOperation = 'source-over'; g.drawImage(src, 1, 1);
    return c;
  }
  const PICK = { su: outlined(SKIN, '#fff3b8') };
  for (const k of ['tabanca', 'pompali', 'makineli', 'tufek']) PICK[k] = outlined(WSPR[k].c, '#fff3b8');

  function drawSpr(c, x, y, flip, g = ctx) {
    x = Math.round(x); y = Math.round(y);
    if (!flip) { g.drawImage(c, x, y); return; }
    g.save(); g.scale(-1, 1); g.drawImage(c, -x - c.width, y); g.restore();
  }

  // ================= ARKA PLAN (pikselli gün batımı) =================
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const SKY = ['#1d1030', '#2e1640', '#4a1d4f', '#6e2452', '#972e4f', '#bd3f45', '#dc5a3c', '#ef7d3a', '#f6a34a', '#fbc860', '#ffe08a'].map(hexRgb);
  const SUN = { x: 240, y: 176, r: 34 };
  function buildSky() {
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d'), id = g.createImageData(W, H), d = id.data;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let f = Math.min(1, y / 190) * (SKY.length - 1);
      const sd = Math.hypot(x - SUN.x, (y - SUN.y) * 1.4);
      if (sd < 130) f += (1 - sd / 130) * 2.2;
      f = clamp(f, 0, SKY.length - 1.001);
      const i = Math.floor(f), fr = f - i;
      const col = fr * 16 > BAYER[(x & 3) + (y & 3) * 4] ? SKY[i + 1] : SKY[i];
      const p = (y * W + x) * 4; d[p] = col[0]; d[p + 1] = col[1]; d[p + 2] = col[2]; d[p + 3] = 255;
    }
    // yıldızlar
    for (let i = 0; i < 40; i++) {
      const x = (i * 97 + 13) % W, y = (i * 53 + 7) % 46, p = (y * W + x) * 4;
      d[p] = d[p + 1] = 230; d[p + 2] = 255;
    }
    g.putImageData(id, 0, 0);
    // güneş (alt yarısı çizgili)
    const sunCols = ['#fff3b8', '#ffe28a', '#ffcb62', '#ffb04e', '#ff9446', '#ff7a42'];
    for (let y = -SUN.r; y <= SUN.r; y++) {
      const half = Math.floor(Math.sqrt(SUN.r * SUN.r - y * y));
      if (y > 4) { const gap = Math.floor((y - 4) / 6); if ((y - 4) % 6 < Math.min(4, 1 + gap)) continue; }
      g.fillStyle = sunCols[clamp(Math.floor(((y + SUN.r) / (2 * SUN.r)) * sunCols.length), 0, sunCols.length - 1)];
      g.fillRect(SUN.x - half, SUN.y + y, half * 2, 1);
    }
    // ince bulut şeritleri
    const clouds = [[40, 64, 90], [300, 52, 120], [150, 96, 70], [360, 110, 80], [20, 128, 60]];
    for (const [cx, cy, cw] of clouds) {
      g.fillStyle = '#5a2350'; g.fillRect(cx, cy, cw, 2); g.fillRect(cx + 10, cy - 1, cw - 26, 1);
      g.fillStyle = '#ff9f5a'; g.fillRect(cx + 4, cy + 2, cw - 10, 1);
    }
    return c;
  }
  function duneLayer(fn, fill, rim, light, extra) {
    const c = document.createElement('canvas'); c.width = W + 80; c.height = H;
    const g = c.getContext('2d');
    for (let x = 0; x < c.width; x++) {
      const y = Math.round(fn(x));
      g.fillStyle = fill; g.fillRect(x, y, 1, H - y);
      g.fillStyle = rim; g.fillRect(x, y, 1, 1);
      g.fillStyle = light;
      for (let k = 1; k < 4; k++) if (((x + k) & 1) === 0 || k === 1) g.fillRect(x, y + k, 1, 1);
    }
    if (extra) extra(g, fn);
    return c;
  }
  function buildLayers() {
    const far = duneLayer((x) => 180 + 7 * Math.sin(x * 0.013 + 1) + 4 * Math.sin(x * 0.031), '#7f2f4e', '#e8865c', '#933a52', (g, fn) => {
      // uzakta yıkık kale silueti
      const base = Math.round(fn(110)) + 2;
      g.fillStyle = '#6e2848';
      g.fillRect(70, base - 14, 34, 14); g.fillRect(112, base - 11, 40, 11);
      g.fillRect(64, base - 26, 9, 26); g.fillRect(98, base - 32, 12, 32); g.fillRect(148, base - 21, 8, 21);
      for (let x = 70; x < 152; x += 4) if (x < 104 || x > 112) g.fillRect(x, base - (x < 104 ? 16 : 13), 2, 2);
      g.fillRect(100, base - 35, 8, 3); g.fillRect(102, base - 37, 4, 2);
      g.fillStyle = '#e8865c'; g.fillRect(98, base - 32, 1, 32); g.fillRect(64, base - 26, 1, 26);
    });
    const mid = duneLayer((x) => 197 + 9 * Math.sin(x * 0.009 + 2) + 5 * Math.sin(x * 0.024 + 0.5), '#55203f', '#ff9a5a', '#6a2846', (g, fn) => {
      // vaha: hurma ağaçları
      for (const [px, hgt, lean] of [[392, 30, 0.25], [410, 24, -0.2], [64, 22, 0.2]]) {
        const by = Math.round(fn(px)) + 2;
        g.fillStyle = '#3a1431';
        let tx = px, ty = by;
        for (let i = 0; i < hgt; i++) { tx = px + Math.sin(i / hgt * 1.4) * lean * hgt; ty = by - i; g.fillRect(Math.round(tx), ty, 2, 1); }
        for (const ang of [-2.6, -2.0, -1.2, -0.5, 0.1, -3.1]) {
          for (let r = 0; r < 12; r++) {
            const x = tx + Math.cos(ang) * r, y = ty + Math.sin(ang) * r + (r * r) / 28;
            g.fillRect(Math.round(x), Math.round(y), 2, 1);
          }
        }
      }
    });
    const near = duneLayer((x) => 216 + 8 * Math.sin(x * 0.012 + 4) + 4 * Math.sin(x * 0.04), '#3a1631', '#ffb060', '#4a1c3a');
    return [far, mid, near];
  }
  const SKYC = buildSky();
  const LAYERS = buildLayers();
  const PARALLAX = [0.03, 0.07, 0.13];

  // Ön plan karoları
  function hash(x, y) { let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >> 13)) * 1274126177; return ((h ^ (h >> 16)) >>> 0) / 4294967296; }
  function buildTiles() {
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d');
    const at = (tx, ty) => (tx < 0 || tx >= COLS || ty < 0 || ty >= ROWS ? '.' : MAP[ty][tx]);
    const solid = (ch) => ch === '#' || ch === 'B' || ch === 'R';
    for (let ty = 0; ty < ROWS; ty++) for (let tx = 0; tx < COLS; tx++) {
      const ch = MAP[ty][tx], x0 = tx * T, y0 = ty * T;
      const openTop = !solid(at(tx, ty - 1)), openL = !solid(at(tx - 1, ty)) && at(tx - 1, ty) !== '-', openR = !solid(at(tx + 1, ty)) && at(tx + 1, ty) !== '-';
      if (ch === '#') {
        for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
          const r = hash(x0 + x, y0 + y);
          let col = ty >= 17 ? '#7e4029' : '#98502f';
          if (r < 0.12) col = '#874629'; else if (r > 0.93) col = '#b0613a';
          g.fillStyle = col; g.fillRect(x0 + x, y0 + y, 1, 1);
        }
        if (openTop) {
          g.fillStyle = '#c8743f'; g.fillRect(x0, y0, T, 3);
          for (let x = 0; x < T; x++) if ((x + tx) % 2 === 0) { g.fillStyle = '#c8743f'; g.fillRect(x0 + x, y0 + 3, 1, 1); }
          g.fillStyle = '#ffb36a'; g.fillRect(x0, y0, T, 1);
        }
        if (openL) { g.fillStyle = '#e08a50'; g.fillRect(x0, y0, 1, T); }
        if (openR) { g.fillStyle = '#e08a50'; g.fillRect(x0 + T - 1, y0, 1, T); }
      } else if (ch === 'R') {
        g.fillStyle = '#4e2e36'; g.fillRect(x0, y0, T, T);
        for (let i = 0; i < 10; i++) { g.fillStyle = '#643a3e'; g.fillRect(x0 + Math.floor(hash(tx, i) * 13), y0 + Math.floor(hash(i, ty) * 13), 2, 1); }
        g.fillStyle = '#2a1626'; g.fillRect(x0, y0 + T - 1, T, 1);
        if (openTop) { g.fillStyle = '#ff9a5a'; g.fillRect(x0, y0, T, 1); g.fillStyle = '#7a4448'; g.fillRect(x0, y0 + 1, T, 1); }
        if (openL) { g.fillStyle = '#e07a50'; g.fillRect(x0, y0, 1, T); }
        if (openR) { g.fillStyle = '#e07a50'; g.fillRect(x0 + T - 1, y0, 1, T); }
      } else if (ch === 'B') {
        g.fillStyle = '#a8623a'; g.fillRect(x0, y0, T, T);
        g.fillStyle = '#6e3a26';
        for (let y = 0; y < T; y += 5) {
          g.fillRect(x0, y0 + y, T, 1);
          const off = ((y / 5) + tx) % 2 ? 3 : 8;
          g.fillRect(x0 + off, y0 + y, 1, 5);
        }
        g.fillStyle = '#c27848'; g.fillRect(x0 + 2, y0 + 2, 2, 1); g.fillRect(x0 + 10, y0 + 12, 2, 1);
        if (openTop) { g.fillStyle = '#ffb36a'; g.fillRect(x0, y0, T, 1); }
        if (openL) { g.fillStyle = '#e08a50'; g.fillRect(x0, y0, 1, T); }
        if (openR) { g.fillStyle = '#e08a50'; g.fillRect(x0 + T - 1, y0, 1, T); }
      } else if (ch === '-') {
        g.fillStyle = '#4a2a18'; g.fillRect(x0, y0 + 4, T, 1);
        g.fillStyle = '#7a4628'; g.fillRect(x0, y0 + 1, T, 3);
        g.fillStyle = '#b77a45'; g.fillRect(x0, y0, T, 1);
        g.fillStyle = '#ffc27a'; for (let x = 0; x < T; x += 2) g.fillRect(x0 + x, y0, 1, 1);
        g.fillStyle = '#3a2010'; g.fillRect(x0 + 7, y0 + 1, 1, 3);
        if (at(tx - 1, ty) !== '-') { g.fillStyle = '#4a2a18'; g.fillRect(x0 + 1, y0 + 5, 2, 4); }
        if (at(tx + 1, ty) !== '-') { g.fillStyle = '#4a2a18'; g.fillRect(x0 + T - 3, y0 + 5, 2, 4); }
      }
    }
    return c;
  }
  const TILES = buildTiles();

  // ================= SES =================
  let ac = null, noiseBuf = null, muted = store.get('kf_mute') === '1';
  function audio() {
    if (!ac) {
      try {
        ac = new (window.AudioContext || window.webkitAudioContext)();
        noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
        const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      } catch (e) { ac = null; }
    }
    if (ac && ac.state === 'suspended') ac.resume();
    return ac;
  }
  function noise(dur, freq, type, vol, f2) {
    if (muted || !ac) return;
    const t = ac.currentTime, src = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain();
    src.buffer = noiseBuf; fl.type = type; fl.frequency.setValueAtTime(freq, t);
    if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(fl).connect(g).connect(ac.destination); src.start(t); src.stop(t + dur + 0.02);
  }
  function tone(f0, f1, dur, type, vol) {
    if (muted || !ac) return;
    const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dur + 0.02);
  }
  const SFX = {
    tabanca: (v) => { noise(0.14, 2400, 'lowpass', 0.35 * v, 500); tone(160, 60, 0.08, 'square', 0.08 * v); },
    pompali: (v) => { noise(0.3, 1600, 'lowpass', 0.55 * v, 300); tone(120, 40, 0.15, 'square', 0.12 * v); },
    makineli: (v) => { noise(0.07, 2800, 'lowpass', 0.22 * v, 900); },
    tufek: (v) => { noise(0.45, 2000, 'lowpass', 0.6 * v, 200); tone(220, 50, 0.2, 'sawtooth', 0.1 * v); },
    slash: (v) => noise(0.14, 1200, 'bandpass', 0.35 * v, 5000),
    boom: () => { noise(0.9, 900, 'lowpass', 0.9, 60); tone(90, 30, 0.6, 'sine', 0.4); },
    pick: () => { tone(620, 940, 0.1, 'square', 0.08); setTimeout(() => tone(940, 1300, 0.1, 'square', 0.07), 90); },
    hit: () => tone(190, 70, 0.09, 'square', 0.13),
    die: () => tone(320, 50, 0.4, 'sawtooth', 0.12),
    beep: (hi) => tone(hi ? 880 : 520, hi ? 1100 : 520, 0.14, 'square', 0.08),
    win: () => { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, f, 0.16, 'square', 0.08), i * 120)); },
    wind: () => noise(1.6, 400, 'bandpass', 0.18, 1200),
  };

  // ================= DURUM =================
  const socket = io({ transports: ['websocket', 'polling'] });
  let myId = null, roomCode = null, lobby = null;
  let phase = 'lobby', phaseLeft = 0, round = 0, storm = false, stormK = 0;
  let pk = PICKUPS.map((p) => p.k === 'rastgele' ? 'pompali' : p.k), br = BARRELS.map(() => 1);
  const players = new Map();
  const me = { x: 240, y: 240, vx: 0, vy: 0, onGround: false, f: 1, a: 0, alive: false, inRound: false, w: 'tabanca', ammo: -1, hp: 100, lastShot: 0, lastSword: 0, slashT: -1e9 };
  const tracers = [], parts = [], flashes = [], booms = [];
  let shake = 0, hurt = 0, msg = null, feed = [], lastPhase = 'lobby', fightUntil = 0, lastBeep = -1;

  function P(id) {
    let p = players.get(id);
    if (!p) { p = { id, nick: '?', color: '#fff', x: 240, y: 240, rx: 240, ry: 240, px: 240, py: 240, tx: 240, ty: 240, t0: 0, a: 0, f: 1, an: 'idle', hp: 100, alive: false, inRound: false, w: 'tabanca', ammo: -1, score: 0, slashT: -1e9 }; players.set(id, p); }
    return p;
  }
  const nickOf = (id) => (players.get(id) || {}).nick || '?';
  const colorOf = (id) => (players.get(id) || {}).color || '#fff';

  // ================= MENÜ / LOBİ =================
  const params = new URLSearchParams(location.search);
  let inviteCode = (params.get('oda') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
  // gizli admin linki: ?admin=ANAHTAR (bu cihazda hatırlanır, ?admin=0 ile silinir)
  let adminKey = store.get('kf_admin');
  if (params.has('admin')) {
    const k = params.get('admin');
    if (k === '0' || !k) { adminKey = null; try { localStorage.removeItem('kf_admin'); } catch (e) {} }
    else { adminKey = k; store.set('kf_admin', k); }
    params.delete('admin');
    history.replaceState(null, '', location.pathname + (params.toString() ? '?' + params : ''));
  }
  const nickIn = $('nick');
  nickIn.value = store.get('kf_nick') || '';
  function setMenuMode() {
    $('btnGo').textContent = inviteCode ? 'Odaya Katıl' : 'Oda Kur';
    $('joinInfo').hidden = !inviteCode;
    $('joinInfo').textContent = inviteCode ? inviteCode + ' odasına davet edildin' : '';
    $('btnNew').hidden = !inviteCode;
    $('btnSolo').hidden = !!inviteCode || !adminKey;
  }
  setMenuMode();
  $('btnNew').onclick = () => { inviteCode = ''; history.replaceState(null, '', location.pathname); setMenuMode(); };
  function go(solo) {
    audio();
    const nick = nickIn.value.trim();
    if (!nick) { $('err').textContent = 'Önce bir nick yaz.'; nickIn.focus(); return; }
    store.set('kf_nick', nick);
    $('err').textContent = 'Bağlanıyor…';
    const done = (r) => {
      if (!r || r.err) {
        $('err').textContent = (r && r.err) || 'Bağlanamadı, tekrar dene.';
        if (r && r.err && r.err.startsWith('Oda bulunamadı')) { inviteCode = ''; history.replaceState(null, '', location.pathname); setMenuMode(); }
        return;
      }
      $('err').textContent = '';
      myId = r.id; roomCode = r.code;
      history.replaceState(null, '', '?oda=' + r.code);
      if (r.admin === false && adminKey) { adminKey = null; try { localStorage.removeItem('kf_admin'); } catch (e) {} }
      if (solo === true && !r.admin) { $('err').textContent = 'Admin linki geçersiz, botlar eklenemedi.'; return; }
      if (solo === true) { tryFull(); for (let i = 0; i < 3; i++) socket.emit('addBot'); socket.emit('start'); }
    };
    if (inviteCode) socket.emit('join', { code: inviteCode, nick }, done);
    else socket.emit('create', { nick, admin: adminKey || undefined }, done);
  }
  $('btnGo').onclick = () => go(false);
  $('btnSolo').onclick = () => go(true);
  $('btnBot').onclick = () => socket.emit('addBot');
  $('btnLevel').onclick = () => socket.emit('botLevel', { lv: ((lobby && lobby.botLevel) + 1) % 3 });
  nickIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });

  const inviteUrl = () => location.origin + '/?oda=' + roomCode;
  $('btnShare').onclick = () => {
    const text = "Bedouin Storm'da kapışalım! 🏜️⚔️ Tıkla, nickini yaz, gel: " + inviteUrl();
    window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank');
  };
  $('btnCopy').onclick = async () => {
    try { await navigator.clipboard.writeText(inviteUrl()); $('btnCopy').textContent = 'Kopyalandı ✓'; }
    catch (e) { window.prompt('Linki kopyala:', inviteUrl()); }
    setTimeout(() => { $('btnCopy').textContent = 'Linki Kopyala'; }, 1500);
  };
  $('btnStart').onclick = () => { audio(); tryFull(); socket.emit('start'); };
  $('btnRematch').onclick = () => { audio(); socket.emit('start'); };
  // 🚪 Çık: iki kez basınca odadan çıkıp ana menüye döner
  let exitArm = 0;
  $('btnExit').onclick = () => {
    const now = performance.now();
    if (now - exitArm > 2500) {
      exitArm = now; $('btnExit').textContent = 'Emin misin?';
      setTimeout(() => { if (performance.now() - exitArm >= 2400) $('btnExit').textContent = '🚪 Çık'; }, 2500);
      return;
    }
    try { if (document.fullscreenElement) document.exitFullscreen(); } catch (e) {}
    try { if (document.exitPointerLock) document.exitPointerLock(); } catch (e) {}
    socket.disconnect();
    location.href = location.pathname;
  };
  $('btnLobby').onclick = () => socket.emit('toLobby');
  // 🏠 Lobi (sadece oda sahibi): maçın ortasında bile herkesi lobiye alır, iki kez bas
  let homeArm = 0;
  $('btnHome').onclick = () => {
    const now = performance.now();
    if (now - homeArm > 2500) {
      homeArm = now; $('btnHome').textContent = 'Herkes lobiye?';
      setTimeout(() => { if (performance.now() - homeArm >= 2400) $('btnHome').textContent = '🏠 Lobi'; }, 2500);
      return;
    }
    homeArm = 0; $('btnHome').textContent = '🏠 Lobi';
    socket.emit('toLobby');
  };


  $('btnSound').onclick = () => { muted = !muted; store.set('kf_mute', muted ? '1' : '0'); $('btnSound').textContent = muted ? '🔇' : '🔊'; };
  $('btnSound').textContent = muted ? '🔇' : '🔊';
  $('btnFull').onclick = () => tryFull(true);
  let triedFull = false;
  function tryFull(force) {
    if (!isTouch && !force) return;
    if (triedFull && !force) return;
    triedFull = true;
    const el = document.documentElement;
    try {
      const pr = el.requestFullscreen ? el.requestFullscreen() : (el.webkitRequestFullscreen && el.webkitRequestFullscreen());
      if (pr && pr.then) pr.then(() => { try { screen.orientation.lock('landscape').catch(() => {}); } catch (e) {} }).catch(() => {});
    } catch (e) {}
  }

  function updateScreens() {
    const joined = !!myId;
    const inLobby = joined && phase === 'lobby';
    const inGame = joined && phase !== 'lobby';
    $('menu').hidden = joined;
    $('lobby').hidden = !inLobby;
    document.body.classList.toggle('ingame', inGame);
    $('touch').hidden = !(inGame && isTouch);
    $('hud').hidden = !inGame;
    const host = lobby && lobby.hostId === myId;
    $('endPanel').hidden = !(inGame && phase === 'matchEnd');
    $('btnRematch').hidden = !host; $('btnLobby').hidden = !host; $('btnHome').hidden = !host;
    $('endMsg').textContent = host ? '' : 'Oda sahibinin rövanşı başlatması bekleniyor…';
    checkRotate();
  }
  function renderLobby() {
    if (!lobby) return;
    $('code').textContent = lobby.code;
    const list = $('plist'); list.textContent = '';
    for (const p of lobby.players) {
      const row = document.createElement('div'); row.className = 'pl';
      const dot = document.createElement('span'); dot.className = 'dot'; dot.style.background = p.color;
      const name = document.createElement('span'); name.style.color = p.color;
      name.textContent = (p.bot ? '🤖 ' : '') + p.nick + (p.id === myId ? ' (sen)' : '') + (p.id === lobby.hostId ? ' 👑' : '');
      row.append(dot, name);
      if (p.bot && lobby.adminId === myId) {
        const x = document.createElement('button'); x.className = 'x'; x.textContent = '✕'; x.title = 'Botu çıkar';
        x.onclick = () => socket.emit('removeBot', { id: p.id });
        row.append(x);
      }
      list.append(row);
    }
    for (let i = lobby.players.length; i < S.MAX_PLAYERS; i++) {
      const row = document.createElement('div'); row.className = 'pl'; row.style.opacity = '.35'; row.textContent = '— boş —'; list.append(row);
    }
    const host = lobby.hostId === myId, n = lobby.players.length;
    $('btnStart').hidden = !host;
    $('btnStart').disabled = n < 2;
    $('btnStart').textContent = n < 2 ? 'En az 2 kişi lazım' : 'Başlat (' + n + ' kişi)';
    const admin = lobby.adminId === myId;
    $('botCtl').hidden = !admin;
    $('btnBot').hidden = n >= S.MAX_PLAYERS;
    $('btnLevel').textContent = 'Bot: ' + ['Kolay', 'Normal', 'Zor'][lobby.botLevel != null ? lobby.botLevel : 1];
    $('waitMsg').textContent = admin ? '🛡️ Admin: linki at ya da bot ekle, sonra Başlat\'a bas.' : host ? 'Linki arkadaşlarına at, gelince Başlat\'a bas.' : 'Oda sahibinin başlatması bekleniyor…';
  }

  // ================= AĞ =================
  socket.on('lobby', (l) => {
    lobby = l;
    const ids = new Set(l.players.map((p) => p.id));
    for (const id of [...players.keys()]) if (!ids.has(id)) players.delete(id);
    for (const p of l.players) { const q = P(p.id); q.nick = p.nick; q.color = p.color; q.score = p.score; }
    if (l.phase === 'lobby') { phase = 'lobby'; lastPhase = 'lobby'; if (msg && msg.until === Infinity) msg = null; }
    renderLobby(); updateScreens();
  });
  socket.on('snap', (s) => {
    const now = performance.now();
    phase = s.ph; phaseLeft = s.pe; round = s.r; storm = s.st; pk = s.pk; br = s.br;
    for (const e of s.pl) {
      const [id, x, y, a, f, an, hp, alive, inR, w, ammo, score] = e;
      const p = P(id);
      p.hp = hp; p.alive = !!alive; p.inRound = !!inR; p.score = score;
      if (id === myId) {
        me.hp = hp; me.inRound = !!inR;
        me.alive = !!alive;
        if (now - me.lastShot > 250) { me.w = w; me.ammo = ammo; }
        continue;
      }
      p.w = w; p.ammo = ammo; p.a = a; p.f = f; p.an = an;
      if (!alive) continue; // ceset yerinde kalsın
      if (Math.hypot(x - p.rx, y - p.ry) > 60 || !p.t0) { p.rx = p.px = p.tx = x; p.ry = p.py = p.ty = y; }
      else { p.px = p.rx; p.py = p.ry; p.tx = x; p.ty = y; }
      p.t0 = now;
    }
    if (phase !== lastPhase) {
      if (phase === 'playing' && lastPhase === 'countdown') { fightUntil = now + 800; SFX.beep(true); }
      lastPhase = phase; updateScreens();
    }
  });
  socket.on('round', (r) => {
    const s = r.spawns[myId];
    if (s) {
      Object.assign(me, { x: s.x, y: s.y, vx: 0, vy: 0, alive: true, inRound: true, w: 'tabanca', ammo: -1, hp: 100, onGround: false });
      me.f = s.x < 240 ? 1 : -1; me.a = me.f > 0 ? 0 : Math.PI;
    } else { me.alive = false; me.inRound = false; }
    for (const [id, sp] of Object.entries(r.spawns)) { if (id === myId) continue; const p = P(id); p.rx = p.px = p.tx = sp.x; p.ry = p.py = p.ty = sp.y; p.alive = true; p.inRound = true; }
    tracers.length = 0; parts.length = 0; booms.length = 0;
    phase = 'countdown'; round = r.round; msg = null; lastBeep = -1;
    updateScreens();
  });
  socket.on('roundEnd', (r) => {
    const now = performance.now();
    if (r.winnerId) { msg = { text: nickOf(r.winnerId) + ' turu aldı!', color: colorOf(r.winnerId), until: now + 2800 }; if (r.winnerId === myId) SFX.win(); }
    else msg = { text: 'Berabere!', color: '#ffe08a', until: now + 2800 };
  });
  socket.on('matchEnd', (r) => {
    msg = { text: nickOf(r.winnerId) + ' KAZANDI!', color: colorOf(r.winnerId), until: Infinity, big: true };
    SFX.win(); phase = 'matchEnd'; updateScreens();
  });
  socket.on('fx', (e) => {
    const now = performance.now();
    if (e.t === 'shot') {
      if (e.id === myId) return;
      const p = players.get(e.id);
      if (p) p.flashT = now;
      for (const l of e.lines) addShotLine(l[0], l[1], l[2], l[3], l[4], e.w);
      const v = p ? clamp(1 - Math.abs(p.rx - me.x) / 600, 0.35, 1) : 0.6;
      (SFX[e.w] || SFX.tabanca)(v * 0.8);
    } else if (e.t === 'hit') {
      if (e.id === myId) { me.vx += e.kx || 0; me.vy += e.ky || 0; hurt = 1; shake = Math.max(shake, 3); SFX.hit(); }
      const p = e.id === myId ? me : players.get(e.id);
      if (p) burst(p === me ? me.x : p.rx, (p === me ? me.y : p.ry) - 11, 6, ['#b8323a', '#ece0c4', '#8a2028'], 60);
    } else if (e.t === 'die') {
      const p = P(e.id); p.alive = false;
      if (e.id === myId) { me.alive = false; msg = { text: 'Vuruldun!', sub: 'Tur bitene kadar izliyorsun', color: '#ff8a7a', until: now + 2200 }; }
      const x = e.id === myId ? me.x : p.rx, y = e.id === myId ? me.y : p.ry;
      burst(x, y - 10, 16, ['#b8323a', '#ece0c4', '#4a2c1c', '#f2ead8'], 110);
      SFX.die();
      const how = { tabanca: 'Tabanca', pompali: 'Çifte', makineli: 'Makineli', tufek: 'Tüfek', kilic: 'Kılıç', varil: 'Varil' }[e.how] || '';
      const txt = e.by && e.by !== e.id ? nickOf(e.by) + ' ▸ ' + nickOf(e.id) + '  [' + how + ']' : nickOf(e.id) + ' patladı';
      feed.push({ text: txt, color: e.by ? colorOf(e.by) : '#ffe08a', until: now + 5000 });
      if (feed.length > 4) feed.shift();
    } else if (e.t === 'boom') {
      booms.push({ x: e.x, y: e.y, t: now });
      burst(e.x, e.y, 30, ['#fff3b8', '#ffcb62', '#ff7a42', '#c0392b', '#3a2a2a'], 170);
      shake = Math.max(shake, 7); SFX.boom();
    } else if (e.t === 'slash') {
      if (e.id === myId) return;
      const p = players.get(e.id); if (p) { p.slashT = now; p.f = e.f; }
      SFX.slash(0.7);
    } else if (e.t === 'pick') {
      if (e.id === myId) {
        SFX.pick();
        if (e.k !== 'su') { me.w = e.k; me.ammo = WEAPONS[e.k].ammo; me.lastShot = 0; }
        msg = { text: e.k === 'su' ? '+40 can' : WEAPONS[e.k].name + '!', color: '#9fe0ff', until: now + 900, small: true };
      }
    } else if (e.t === 'storm') {
      msg = { text: 'KUM FIRTINASI!', color: '#ffcb62', until: now + 1600 }; SFX.wind();
    } else if (e.t === 'left') {
      feed.push({ text: e.nick + ' oyundan çıktı', color: '#c9a98a', until: now + 4000 });
    }
  });
  socket.on('disconnect', () => { if (myId) { msg = { text: 'Bağlantı koptu', sub: 'Sayfayı yenileyip linke tekrar tıkla', color: '#ff8a7a', until: Infinity }; } });

  // ================= EFEKTLER =================
  function burst(x, y, n, cols, sp) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = Math.random() * sp;
      parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - sp * 0.3, life: 0.4 + Math.random() * 0.5, max: 0.9, c: cols[i % cols.length], g: 1 });
    }
  }
  function addShotLine(x0, y0, x1, y1, kind, w) {
    tracers.push({ x0, y0, x1, y1, life: w === 'tufek' ? 0.22 : 0.09, max: w === 'tufek' ? 0.22 : 0.09, w });
    flashes.push({ x: x0, y: y0, life: 0.05 });
    if (kind === 'tile') burst(x1, y1, 4, ['#e0a060', '#c8743f', '#ffd08a'], 50);
    else if (kind === 'p') burst(x1, y1, 4, ['#b8323a', '#ece0c4'], 50);
  }

  // ================= GİRDİ =================
  const keys = new Set();
  const inp = { mx: 0, jumpPressed: false, jumpHeld: false, down: false };
  let firing = false, aimTouch = false, mouse = null;
  addEventListener('keydown', (e) => {
    if (document.activeElement === nickIn) return;
    keys.add(e.code);
    if (['KeyW', 'ArrowUp', 'Space'].includes(e.code) && !e.repeat) inp.jumpPressed = true;
    if (e.code === 'KeyF' && !e.repeat) doSword();
    if (['Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
    audio();
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => { keys.clear(); firing = false; });

  // ekran -> oyun koordinatı
  let scale = 1, offX = 0, offY = 0, dpr = 1;
  function toGame(cx, cy) { return { x: (cx - offX) / scale, y: (cy - offY) / scale }; }
  if (!isTouch) {
    addEventListener('mousemove', (e) => { mouse = toGame(e.clientX, e.clientY); });
    addEventListener('mousedown', (e) => {
      if (!document.body.classList.contains('ingame') || e.target.closest('button')) return;
      audio(); mouse = toGame(e.clientX, e.clientY);
      if (e.button === 0) firing = true; else if (e.button === 2) doSword();
    });
    addEventListener('mouseup', (e) => { if (e.button === 0) firing = false; });
    addEventListener('contextmenu', (e) => { if (document.body.classList.contains('ingame')) e.preventDefault(); });
  }

  // dokunmatik: sol yarı = koşma çubuğu, sağ yarı = nişan çubuğu
  const sticks = { L: null, R: null };
  const touchEl = $('touch'), bSword = $('bSword'), bJump = $('bJump');
  let jumpTouch = null;
  function layoutButtons() {
    const s = Math.round(clamp(Math.min(innerWidth, innerHeight) * 0.17, 54, 84));
    Object.assign(bSword.style, { width: s + 'px', height: s + 'px', right: '14px', bottom: Math.round(s * 1.25 + 18) + 'px', fontSize: Math.round(s * 0.45) + 'px' });
    Object.assign(bJump.style, { width: s + 'px', height: s + 'px', right: Math.round(s * 1.2 + 18) + 'px', bottom: '14px' });
  }
  touchEl.addEventListener('touchstart', (e) => {
    e.preventDefault(); audio(); tryFull();
    for (const t of e.changedTouches) {
      if (t.target === bSword) { doSword(); bSword.classList.add('on'); setTimeout(() => bSword.classList.remove('on'), 120); continue; }
      if (t.target === bJump) { jumpTouch = t.identifier; inp.jumpPressed = true; bJump.classList.add('on'); continue; }
      const side = t.clientX < innerWidth / 2 ? 'L' : 'R';
      if (sticks[side]) continue;
      sticks[side] = { id: t.identifier, x0: t.clientX, y0: t.clientY, x: t.clientX, y: t.clientY, t0: performance.now(), held: false };
    }
  }, { passive: false });
  touchEl.addEventListener('touchmove', (e) => {
    e.preventDefault();
    for (const t of e.changedTouches) for (const k of ['L', 'R']) {
      const s = sticks[k]; if (!s || s.id !== t.identifier) continue;
      s.x = t.clientX; s.y = t.clientY;
      // taban parmağı takip etsin
      const max = 60, dx = s.x - s.x0, dy = s.y - s.y0, d = Math.hypot(dx, dy);
      if (d > max) { s.x0 = s.x - dx / d * max; s.y0 = s.y - dy / d * max; }
    }
  }, { passive: false });
  const endTouch = (e) => {
    e.preventDefault();
    for (const t of e.changedTouches) {
      if (t.identifier === jumpTouch) { jumpTouch = null; bJump.classList.remove('on'); }
      for (const k of ['L', 'R']) {
        const s = sticks[k]; if (!s || s.id !== t.identifier) continue;
        if (k === 'R') {
          const d = Math.hypot(s.x - s.x0, s.y - s.y0);
          if (d < 14 && performance.now() - s.t0 < 250) tapShot = true;
        }
        sticks[k] = null;
      }
    }
  };
  let tapShot = false;
  touchEl.addEventListener('touchend', endTouch, { passive: false });
  touchEl.addEventListener('touchcancel', endTouch, { passive: false });

  function readInput() {
    let mx = 0, held = false, down = false;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) mx -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) mx += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp') || keys.has('Space')) held = true;
    if (keys.has('KeyS') || keys.has('ArrowDown')) down = true;
    const L = sticks.L;
    if (L) {
      const dx = L.x - L.x0, dy = L.y - L.y0;
      if (Math.abs(dx) > 10) mx = clamp(dx / 34, -1, 1);
      const up = dy < -26;
      if (up && !L.held) inp.jumpPressed = true;
      L.held = up; if (up) held = true;
      if (dy > 26) down = true;
    }
    if (jumpTouch !== null) held = true;
    inp.mx = mx; inp.jumpHeld = held; inp.down = down;

    // nişan
    const R = sticks.R;
    aimTouch = false;
    if (R) {
      const dx = R.x - R.x0, dy = R.y - R.y0, d = Math.hypot(dx, dy);
      if (d > 10) { me.a = Math.atan2(dy, dx); aimTouch = true; }
      firing = d > 20;
    } else if (isTouch) firing = false;
    if (!isTouch && mouse) { me.a = Math.atan2(mouse.y - (me.y - SHOULDER), mouse.x - me.x); aimTouch = true; }
    if (aimTouch) me.f = Math.cos(me.a) >= 0 ? 1 : -1;
    else { if (mx > 0.1) me.f = 1; else if (mx < -0.1) me.f = -1; me.a = me.f > 0 ? 0 : Math.PI; }
  }

  function doSword() {
    const now = performance.now();
    if (!me.alive || phase !== 'playing' || now - me.lastSword < SWORD.cd) return;
    me.lastSword = now; me.slashT = now;
    socket.emit('sword');
    SFX.slash(1);
  }
  function localTargets() {
    const t = [];
    for (const p of players.values()) if (p.id !== myId && p.alive && p.inRound) t.push({ kind: 'p', x: p.rx - 6, y: p.ry - 21, w: 12, h: 21 });
    BARRELS.forEach((b, i) => { if (br[i]) t.push({ kind: 'b', x: b.x - BARREL_W / 2, y: b.y - BARREL_H, w: BARREL_W, h: BARREL_H }); });
    return t;
  }
  // nişan yardımı: nişanın yakınındaki görünür rakibe mermiyi yönlendirir
  function assistAim() {
    const sx = me.x, sy = me.y - SHOULDER;
    let best = null, bs = 1;
    for (const p of players.values()) {
      if (p.id === myId || !p.alive || !p.inRound) continue;
      const tx = p.rx, ty = p.ry - 10, d = Math.hypot(tx - sx, ty - sy);
      if (d > 420) continue;
      const ang = Math.atan2(ty - sy, tx - sx);
      let da = Math.abs(ang - me.a); if (da > Math.PI) da = 2 * Math.PI - da;
      const tol = Math.max(0.1, 28 / d) * (isTouch ? 1 : 0.4);
      if (da / tol >= bs) continue;
      const h = S.rayCast(sx, sy, ang, d, []);
      if (h.kind !== 'none') continue;
      bs = da / tol; best = ang;
    }
    if (best !== null) me.a = best;
  }
  function doShoot(now) {
    const w = WEAPONS[me.w] || WEAPONS.tabanca;
    if (now - me.lastShot < w.cd) return;
    me.lastShot = now;
    assistAim();
    const as = [];
    for (let i = 0; i < w.pellets; i++) {
      const off = w.pellets > 1 ? (i / (w.pellets - 1) - 0.5) * w.spread + (Math.random() - 0.5) * 0.05 : (Math.random() - 0.5) * w.spread;
      as.push(me.a + off);
    }
    socket.emit('shoot', { x: Math.round(me.x * 10) / 10, y: Math.round(me.y * 10) / 10, as });
    const sx = me.x, sy = me.y - SHOULDER, tg = localTargets();
    for (const a of as) {
      const ox = sx + Math.cos(a) * 9, oy = sy + Math.sin(a) * 9;
      const h = S.rayCast(ox, oy, a, w.range, tg);
      addShotLine(ox, oy, h.x, h.y, h.kind, me.w);
    }
    me.flashT = now;
    const rec = { tabanca: 10, pompali: 70, makineli: 6, tufek: 90 }[me.w] || 0;
    me.vx -= Math.cos(me.a) * rec;
    if (me.w === 'tufek' || me.w === 'pompali') shake = Math.max(shake, 2.5);
    (SFX[me.w] || SFX.tabanca)(1);
    if (me.ammo > 0) { me.ammo--; if (me.ammo === 0) { me.w = 'tabanca'; me.ammo = -1; } }
  }

  // ================= DÖNGÜ =================
  let lastT = performance.now(), lastSend = 0;
  function groundBelow(x, y) {
    for (let yy = Math.floor(y); yy < H; yy++) {
      const c = S.tileAt(x, yy);
      if (S.isSolid(c) || (c === '-' && yy % T === 0)) return yy;
    }
    return 240;
  }
  function update(dt, now) {
    readInput();
    const canMove = me.alive && (phase === 'playing' || phase === 'roundEnd');
    const step = { mx: canMove ? inp.mx : 0, jumpPressed: canMove && inp.jumpPressed, jumpHeld: canMove && inp.jumpHeld, down: canMove && inp.down };
    inp.jumpPressed = false;
    if (me.inRound && phase !== 'lobby') {
      const n = Math.ceil(dt / (1 / 120)), h = dt / n;
      for (let i = 0; i < n; i++) { S.stepPlayer(me, step, h); step.jumpPressed = false; }
    }
    if (me.alive && phase === 'playing') {
      if (firing) doShoot(now);
      if (tapShot) doShoot(now);
    }
    tapShot = false;
    me.an = !me.onGround ? 'jump' : Math.abs(me.vx) > 12 ? 'run' : 'idle';
    if (me.alive && now - lastSend > 50) {
      lastSend = now;
      socket.volatile.emit('st', { x: Math.round(me.x * 10) / 10, y: Math.round(me.y * 10) / 10, a: Math.round(me.a * 100) / 100, f: me.f, an: me.an });
    }
    // uzaktaki oyuncular (yumuşak geçiş)
    for (const p of players.values()) {
      if (p.id === myId) continue;
      const k = clamp((now - p.t0) / 60, 0, 1);
      p.rx = lerp(p.px, p.tx, k); p.ry = lerp(p.py, p.ty, k);
      if (!p.alive) { const gy = groundBelow(p.rx, p.ry); if (p.ry < gy) { p.ry = Math.min(gy, p.ry + 200 * dt); p.ty = p.py = p.ry; } }
    }
    // efektler
    for (const t of tracers) t.life -= dt;
    for (const f of flashes) f.life -= dt;
    for (const p of parts) { p.vy += 300 * p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; if (S.isSolid(S.tileAt(p.x, p.y))) { p.vy *= -0.3; p.vx *= 0.6; p.y -= 1; } }
    prune(tracers); prune(flashes); prune(parts);
    for (let i = booms.length - 1; i >= 0; i--) if (now - booms[i].t > 500) booms.splice(i, 1);
    shake = Math.max(0, shake - dt * 18); hurt = Math.max(0, hurt - dt * 2.5);
    stormK = clamp(stormK + (storm && (phase === 'playing') ? dt : -dt) * 1.6, 0, 1);
    for (const s of sand) { s.x += s.v * dt * (1 + stormK * 6); s.y += Math.sin(now / 600 + s.p) * dt * 6; if (s.x > W + 5) { s.x = -5; s.y = Math.random() * H; } }
    if (phase === 'countdown') { const sec = Math.ceil(phaseLeft / 1000); if (sec !== lastBeep && sec > 0 && sec <= 3) { lastBeep = sec; SFX.beep(false); } }
    phaseLeft = Math.max(0, phaseLeft - dt * 1000);
  }
  function prune(a) { for (let i = a.length - 1; i >= 0; i--) if (a[i].life <= 0) a.splice(i, 1); }
  const sand = Array.from({ length: 70 }, () => ({ x: Math.random() * W, y: Math.random() * H, v: 8 + Math.random() * 20, p: Math.random() * 6 }));

  // ================= ÇİZİM =================
  const stormCv = document.createElement('canvas'); stormCv.width = W; stormCv.height = H;
  const sg = stormCv.getContext('2d');

  function drawPlayer(p, x, y, now, isMe) {
    const f = p.f, alive = isMe ? me.alive : p.alive;
    if (!alive) {
      ctx.save(); ctx.translate(Math.round(x), Math.round(y) - 6);
      if (f < 0) ctx.scale(-1, 1);
      ctx.rotate(-Math.PI / 2); ctx.drawImage(BODY.idle, -10, -6); ctx.restore();
      return;
    }
    let fr = BODY.idle;
    if (p.an === 'run') fr = Math.floor(now / 110) % 2 ? BODY.runA : BODY.runB;
    else if (p.an === 'jump') fr = BODY.jump;
    else fr = Math.floor(now / 400 + x) % 2 ? BODY.idle : BODY.idle2;
    // ayak gölgesi
    ctx.fillStyle = 'rgba(20,6,20,.35)'; ctx.fillRect(Math.round(x) - 5, Math.round(groundBelow(x, y - 1)), 10, 1);
    drawSpr(fr, x - 6, y - PH, f < 0);
    const sx = Math.round(x), sy = Math.round(y) - SHOULDER;
    const sk = (now - p.slashT) / 200;
    ctx.save(); ctx.translate(sx, sy); ctx.scale(f, 1);
    if (sk >= 0 && sk < 1) {
      const e = 1 - (1 - sk) * (1 - sk), ang = -1.7 + 2.7 * e;
      ctx.strokeStyle = 'rgba(255,244,220,' + (0.7 * (1 - sk)).toFixed(2) + ')'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, 17, -1.7, ang); ctx.stroke();
      ctx.rotate(ang);
      ctx.fillStyle = '#ece0c4'; ctx.fillRect(0, -1, 4, 2); ctx.fillStyle = '#b07445'; ctx.fillRect(4, -1, 2, 2);
      ctx.drawImage(WSPR.kilic.c, 4, -WSPR.kilic.oy);
    } else {
      const a = f > 0 ? p.a : Math.PI - p.a;
      ctx.rotate(a);
      ctx.fillStyle = '#ece0c4'; ctx.fillRect(0, -1, 4, 2); ctx.fillStyle = '#b07445'; ctx.fillRect(4, -1, 2, 2);
      const ws = WSPR[p.w] || WSPR.tabanca;
      ctx.drawImage(ws.c, 4, -ws.oy);
      if (now - (p.flashT || 0) < 50) { ctx.fillStyle = '#fff3b8'; ctx.fillRect(4 + ws.c.width, -2, 3, 3); ctx.fillStyle = '#ffcb62'; ctx.fillRect(6 + ws.c.width, -1, 3, 1); }
    }
    ctx.restore();
    if (!isMe && p.hp < 100) {
      ctx.fillStyle = '#1d1030'; ctx.fillRect(Math.round(x) - 7, Math.round(y) - 25, 14, 2);
      ctx.fillStyle = p.hp > 35 ? '#5ee06a' : '#ff5a4e'; ctx.fillRect(Math.round(x) - 7, Math.round(y) - 25, Math.max(1, Math.round(14 * p.hp / 100)), 2);
    }
  }

  function render(now) {
    const inGame = !!myId && phase !== 'lobby';
    const camX = inGame && me.inRound ? me.x : 240 + Math.sin(now / 4000) * 120;
    const sh = shake > 0.2 ? { x: (Math.random() - 0.5) * shake, y: (Math.random() - 0.5) * shake } : { x: 0, y: 0 };
    ctx.setTransform(1, 0, 0, 1, Math.round(sh.x), Math.round(sh.y));
    ctx.drawImage(SKYC, 0, 0);
    // kuşlar
    ctx.fillStyle = '#2e1640';
    for (let i = 0; i < 3; i++) {
      const bx = ((now / 1000) * (6 + i * 2) + i * 170) % (W + 40) - 20, by = 70 + i * 14 + Math.sin(now / 900 + i) * 3, wing = Math.floor(now / 250 + i) % 2;
      ctx.fillRect(Math.round(bx) - 2, Math.round(by) - wing, 2, 1); ctx.fillRect(Math.round(bx), Math.round(by), 1, 1); ctx.fillRect(Math.round(bx) + 1, Math.round(by) - wing, 2, 1);
    }
    LAYERS.forEach((L, i) => ctx.drawImage(L, Math.round(-40 - (camX - 240) * PARALLAX[i]), 0));
    ctx.drawImage(TILES, 0, 0);

    if (inGame) {
      // yerdeki eşyalar
      PICKUPS.forEach((P0, i) => {
        const k = pk[i]; if (!k) return;
        const bob = Math.round(Math.sin(now / 300 + i) * 1.5);
        const glow = 0.35 + 0.3 * Math.sin(now / 250 + i);
        ctx.fillStyle = 'rgba(255,224,138,' + glow.toFixed(2) + ')'; ctx.fillRect(P0.x - 6, P0.y - 1, 12, 1);
        const c = PICK[k] || PICK.tabanca;
        drawSpr(c, P0.x - c.width / 2, P0.y - c.height - 3 + bob);
        if (Math.floor(now / 200 + i) % 5 === 0) { ctx.fillStyle = '#fff3b8'; ctx.fillRect(P0.x + 5, P0.y - 12 + bob, 1, 1); }
      });
      BARRELS.forEach((b, i) => { if (br[i]) drawSpr(BARREL, b.x - BARREL_W / 2, b.y - BARREL_H); });

      // oyuncular: önce ölüler
      const list = [...players.values()].filter((p) => p.inRound);
      list.sort((a, b) => (a.alive === b.alive ? 0 : a.alive ? 1 : -1));
      for (const p of list) {
        if (p.id === myId) { drawPlayer({ ...me, f: me.f, a: me.a, an: me.an, slashT: me.slashT, flashT: me.flashT, w: me.w }, me.x, me.y, now, true); }
        else drawPlayer(p, p.rx, p.ry, now, false);
      }
    }
    // mermi izleri
    for (const t of tracers) {
      const k = t.life / t.max;
      ctx.strokeStyle = t.w === 'tufek' ? 'rgba(255,250,220,' + k.toFixed(2) + ')' : 'rgba(255,224,138,' + k.toFixed(2) + ')';
      ctx.lineWidth = t.w === 'tufek' ? 2 : 1;
      ctx.beginPath(); ctx.moveTo(t.x0, t.y0); ctx.lineTo(t.x1, t.y1); ctx.stroke();
    }
    for (const b of booms) {
      const k = (now - b.t) / 500, r = 8 + k * 60;
      ctx.fillStyle = k < 0.3 ? '#fff3b8' : k < 0.6 ? '#ffcb62' : 'rgba(255,122,66,' + (1 - k).toFixed(2) + ')';
      ctx.beginPath(); ctx.arc(b.x, b.y, r * (k < 0.3 ? 0.6 : 1), 0, Math.PI * 2); ctx.fill();
    }
    for (const p of parts) { ctx.fillStyle = p.c; ctx.fillRect(Math.round(p.x), Math.round(p.y), p.life > 0.3 ? 2 : 1, p.life > 0.3 ? 2 : 1); }
    // savrulan kum
    ctx.fillStyle = stormK > 0 ? '#ffd9a0' : 'rgba(255,217,160,.6)';
    for (const s of sand) ctx.fillRect(Math.round(s.x), Math.round(s.y), 1 + Math.round(stormK * 4), 1);

    // kum fırtınası: görüş daralır
    if (stormK > 0.01 && inGame) {
      sg.globalCompositeOperation = 'source-over'; sg.clearRect(0, 0, W, H);
      sg.fillStyle = 'rgba(190,112,62,' + ((me.alive ? 0.86 : 0.4) * stormK).toFixed(2) + ')'; sg.fillRect(0, 0, W, H);
      if (me.alive) {
        sg.globalCompositeOperation = 'destination-out';
        const g = sg.createRadialGradient(me.x, me.y - 10, 30, me.x, me.y - 10, 95);
        g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
        sg.fillStyle = g; sg.fillRect(0, 0, W, H);
      }
      ctx.drawImage(stormCv, 0, 0);
    }
    if (hurt > 0) { ctx.fillStyle = 'rgba(200,30,40,' + (hurt * 0.25).toFixed(2) + ')'; ctx.fillRect(0, 0, W, H); }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    drawUI(now, inGame);
  }

  // ================= ARAYÜZ YAZILARI =================
  function txt(str, x, y, size, color, align = 'center', g = uctx) {
    g.font = '700 ' + Math.round(size) + "px 'Pixelify Sans', ui-monospace, monospace";
    g.textAlign = align; g.textBaseline = 'middle';
    g.lineWidth = Math.max(2, size / 5); g.strokeStyle = '#1d1030'; g.lineJoin = 'round';
    g.strokeText(str, x, y); g.fillStyle = color; g.fillText(str, x, y);
  }
  function drawUI(now, inGame) {
    const g = uctx, s = scale * dpr;
    g.clearRect(0, 0, ui.width, ui.height);
    if (!inGame) return;
    const X = (x) => x * s, Y = (y) => y * s;
    const fs = Math.max(11 * dpr, 6.5 * s);
    // nickler
    for (const p of players.values()) {
      if (!p.inRound) continue;
      const isMe = p.id === myId, alive = isMe ? me.alive : p.alive;
      if (!alive) continue;
      const x = isMe ? me.x : p.rx, y = isMe ? me.y : p.ry;
      if (!isMe && stormK > 0.4 && me.alive && Math.hypot(x - me.x, y - me.y) > 80) continue; // fırtınada saklanır
      txt(p.nick, X(x), Y(y - 30), fs * 0.85, p.color);
    }
    // sol üst: can + silah
    const bw = 70 * s, bh = 6 * s, bx = 8 * dpr, by = 8 * dpr;
    if (me.inRound) {
      g.fillStyle = '#1d1030'; g.fillRect(bx - 2 * dpr, by - 2 * dpr, bw + 4 * dpr, bh + 4 * dpr);
      g.fillStyle = '#4a1d4f'; g.fillRect(bx, by, bw, bh);
      g.fillStyle = me.hp > 35 ? '#5ee06a' : '#ff5a4e'; g.fillRect(bx, by, bw * clamp(me.hp, 0, 100) / 100, bh);
      const w = WEAPONS[me.w] || WEAPONS.tabanca;
      txt(w.name + (me.ammo > 0 ? '  ' + me.ammo : '  ∞'), bx, by + bh + fs * 0.9, fs, '#fff4dc', 'left');
    }
    // üst orta: skor
    const arr = [...players.values()];
    const stepX = Math.min(ui.width / 6, 95 * dpr);
    let sx = ui.width / 2 - (arr.length - 1) * stepX / 2;
    for (const p of arr) {
      txt(p.nick.slice(0, 7), sx, 12 * dpr + fs * 0.5, fs * 0.8, p.color);
      txt('★'.repeat(p.score) + '☆'.repeat(Math.max(0, S.WIN_ROUNDS - p.score)), sx, 12 * dpr + fs * 1.5, fs * 0.8, '#ffd27a');
      sx += stepX;
    }
    // ölüm akışı
    feed = feed.filter((f) => f.until > now);
    const hb = $('hud').getBoundingClientRect(), fy = Math.max(46 * dpr, (hb.bottom - offY + 8) * dpr) + fs * 0.5;
    feed.forEach((f, i) => txt(f.text, ui.width - 10 * dpr, fy + i * fs * 1.2, fs * 0.8, f.color, 'right'));
    // orta mesajlar
    const cx = ui.width / 2, cy = ui.height * 0.38;
    if (phase === 'countdown') {
      txt('TUR ' + round, cx, cy - fs * 2.2, fs * 1.6, '#ffd27a');
      txt(String(Math.max(1, Math.ceil(phaseLeft / 1000))), cx, cy + fs * 0.4, fs * 4, '#fff4dc');
    } else if (now < fightUntil) {
      txt('SAVAŞ!', cx, cy, fs * 3.2, '#ff7a42');
    }
    if (msg && msg.until > now) {
      const size = msg.small ? fs * 1.2 : msg.big ? fs * 3 : fs * 2.2;
      txt(msg.text, cx, msg.small ? cy + fs * 3 : cy, size, msg.color);
      if (msg.sub) txt(msg.sub, cx, cy + size, fs, '#fff4dc');
    }
    if (phase === 'matchEnd') {
      const ranked = arr.slice().sort((a, b) => b.score - a.score);
      ranked.forEach((p, i) => txt((i + 1) + '. ' + p.nick + '  ' + '★'.repeat(p.score), cx, cy + fs * (2.6 + i * 1.3), fs * 1.1, p.color));
    }
    // dokunmatik çubuklar
    if (isTouch) {
      for (const k of ['L', 'R']) {
        const st = sticks[k]; if (!st) continue;
        g.strokeStyle = 'rgba(255,244,220,.5)'; g.lineWidth = 3 * dpr;
        g.beginPath(); g.arc((st.x0 - offX) * dpr, (st.y0 - offY) * dpr, 60 * dpr, 0, Math.PI * 2); g.stroke();
        g.fillStyle = k === 'R' && firing ? 'rgba(239,125,58,.7)' : 'rgba(255,244,220,.45)';
        g.beginPath(); g.arc((st.x - offX) * dpr, (st.y - offY) * dpr, 24 * dpr, 0, Math.PI * 2); g.fill();
      }
      if (phase === 'countdown' && round === 1) {
        txt('Sol parmak: koş / zıpla    Sağ parmak: nişan + ateş', cx, ui.height * 0.86, fs * 0.9, '#fff4dc');
      }
    }
  }

  // ================= BOYUT =================
  function checkRotate() { $('rotate').classList.toggle('need', innerHeight > innerWidth); }
  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    scale = Math.min(innerWidth / W, innerHeight / H);
    const cw = Math.floor(W * scale), ch = Math.floor(H * scale);
    offX = Math.floor((innerWidth - cw) / 2); offY = Math.floor((innerHeight - ch) / 2);
    cv.style.width = cw + 'px'; cv.style.height = ch + 'px';
    Object.assign(ui.style, { width: cw + 'px', height: ch + 'px', left: offX + 'px', top: offY + 'px' });
    ui.width = Math.round(cw * dpr); ui.height = Math.round(ch * dpr);
    layoutButtons(); checkRotate();
  }
  addEventListener('resize', resize);
  addEventListener('orientationchange', () => setTimeout(resize, 200));
  resize();

  function frame(now) {
    const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
    update(dt, now);
    render(now);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  window.__kf = { me, players, get phase() { return phase; } };
})();
