(() => {
  const { WEAPONS, TEAMS, CHARS, SPEED } = BB;
  let WLD = BB.WORLDS.kamp, N = WLD.N, GRID = WLD.GRID, DECOR = WLD.DECOR;   // seçili dünya (lobiden gelir)
  const $ = (id) => document.getElementById(id);
  const RW = 320, RH = 180, FOV = 1.15, PLANE = Math.tan(FOV / 2);
  const view = $('view'), vctx = view.getContext('2d');
  const ui = $('ui'), uctx = ui.getContext('2d');
  const img = vctx.createImageData(RW, RH), buf = new Uint32Array(img.data.buffer);
  const zbuf = new Float32Array(RW);
  const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
  if (isTouch) document.body.classList.add('touch');
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
  const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }, del(k) { try { localStorage.removeItem(k); } catch (e) {} } };
  const hex = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const pack = (r, g, b) => ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;

  // ============ DOKULAR ============
  function canvasTex(w, h, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'); draw(g, w, h);
    const d = g.getImageData(0, 0, w, h).data;
    return { w, h, d: new Uint32Array(d.buffer.slice(0)), c };
  }
  let seed = 7; const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const noise = (g, w, h, cols, n) => { for (let i = 0; i < n; i++) { g.fillStyle = cols[i % cols.length]; g.fillRect((rand() * w) | 0, (rand() * h) | 0, 1, 1); } };
  const T = {
    sand: canvasTex(32, 32, (g) => { g.fillStyle = '#d6a05c'; g.fillRect(0, 0, 32, 32); g.fillStyle = '#ecc07c'; g.fillRect(0, 0, 32, 4);
      g.fillStyle = '#c48e4f'; for (let y = 6; y < 32; y += 5) for (let x = 0; x < 32; x++) g.fillRect(x, y + Math.round(Math.sin(x / 4 + y) * 1.2), 1, 1);
      noise(g, 32, 32, ['#e3b273', '#bd8648'], 90); }),
    rock: canvasTex(32, 32, (g) => {
      const bands = ['#a2704c', '#94643f', '#b07c55', '#8a5c3c', '#9e6c48', '#b88a62', '#8e603e'];
      let y = 0, i = 0; while (y < 32) { const h = 3 + ((i * 5) % 4); g.fillStyle = bands[i % bands.length]; g.fillRect(0, y, 32, h); y += h; i++; }
      noise(g, 32, 32, ['#7a5034', '#c09470', '#8a5a3a'], 140);
      g.fillStyle = '#5e3e28'; for (const [x, y0, l] of [[7, 0, 9], [8, 9, 6], [21, 6, 12], [20, 18, 9], [13, 22, 10], [27, 0, 7]]) for (let k = 0; k < l; k++) g.fillRect(x + ((k * 3) % 2), y0 + k, 1, 1);
      g.fillStyle = '#c8a07a'; g.fillRect(0, 0, 32, 1); }),
    tent: canvasTex(32, 32, (g) => { g.fillStyle = '#2f2622'; g.fillRect(0, 0, 32, 32);
      for (let y = 0; y < 26; y += 7) { g.fillStyle = '#463830'; g.fillRect(0, y, 32, 1); g.fillStyle = '#8a7660'; g.fillRect(0, y + 3, 32, 1); }
      g.fillStyle = '#e8dcc0'; for (let x = 0; x < 32; x += 4) g.fillRect(x, 26, 2, 2);
      g.fillStyle = '#5a463a'; g.fillRect(0, 28, 32, 4); g.fillStyle = '#c8a070'; g.fillRect(0, 30, 32, 2);
      g.fillStyle = '#9a8060'; for (let i = 0; i < 14; i++) g.fillRect(4 + i, i * 2, 1, 1); }),
    // Bedevi kıl çadırı yan perdesi: üstte kırmızı-beyaz dokuma şerit (sâha), keçi kılı koyu kumaş, altta toz
    tentSide: canvasTex(32, 32, (g) => { g.fillStyle = '#2c2420'; g.fillRect(0, 0, 32, 32);
      g.fillStyle = '#3a2f29'; for (let y = 8; y < 29; y += 4) g.fillRect(0, y, 32, 1);
      g.fillStyle = '#241c18'; g.fillRect(15, 6, 1, 26); g.fillRect(31, 6, 1, 26);
      g.fillStyle = '#d8ccb0'; g.fillRect(0, 1, 32, 4); g.fillStyle = '#1e1814'; g.fillRect(0, 0, 32, 1); g.fillRect(0, 5, 32, 1);
      g.fillStyle = '#a83a2a'; for (let x = 0; x < 32; x += 4) { g.fillRect(x, 4, 3, 1); g.fillRect(x + 1, 3, 1, 1); g.fillRect(x + 1, 2, 1, 1); }
      g.fillStyle = '#1e1814'; for (let x = 2; x < 32; x += 4) g.fillRect(x + 1, 2, 1, 1);
      g.fillStyle = '#6a5440'; g.fillRect(0, 29, 32, 3); g.fillStyle = '#8a7058'; for (let x = 0; x < 32; x += 3) g.fillRect(x, 29, 1, 1); }),
    mound: canvasTex(32, 32, (g) => { g.fillStyle = '#cf9a58'; g.fillRect(0, 0, 32, 32); g.fillStyle = '#e6b672'; g.fillRect(0, 0, 32, 6);
      noise(g, 32, 32, ['#dcaa68', '#b9864a'], 80);
      g.fillStyle = '#5a3a20'; g.fillRect(5, 12, 3, 3); g.fillRect(22, 12, 3, 3);
      for (let x = 0; x < 32; x += 8) { g.fillStyle = '#c2ad80'; g.fillRect(x + 1, 20, 7, 5); g.fillStyle = '#8a7350'; g.fillRect(x, 25, 8, 1); g.fillRect(x, 20, 1, 5); }
      for (let x = 4; x < 32; x += 8) { g.fillStyle = '#cdb98c'; g.fillRect(x + 1, 26, 7, 5); g.fillStyle = '#8a7350'; g.fillRect(x, 31, 8, 1); g.fillRect(x, 26, 1, 5); } }),
    earth: canvasTex(32, 32, (g) => { g.fillStyle = '#5c3f28'; g.fillRect(0, 0, 32, 32); noise(g, 32, 32, ['#4a321f', '#6e4c32', '#3e2a1a'], 160);
      g.fillStyle = '#7a5230'; g.fillRect(0, 0, 32, 4); g.fillRect(0, 0, 4, 32); g.fillRect(28, 0, 4, 32);
      g.fillStyle = '#4a2e18'; g.fillRect(0, 4, 32, 1); g.fillRect(3, 4, 1, 28); g.fillRect(28, 4, 1, 28);
      g.fillStyle = '#9a6a3e'; g.fillRect(1, 1, 30, 1); g.fillRect(1, 5, 1, 26); g.fillRect(30, 5, 1, 26); }),
    floorSand: canvasTex(32, 32, (g) => { g.fillStyle = '#d2a064'; g.fillRect(0, 0, 32, 32); noise(g, 32, 32, ['#c49257', '#ddb072', '#b8874e'], 140);
      g.fillStyle = '#c89659'; for (let y = 3; y < 32; y += 8) for (let x = 0; x < 32; x++) g.fillRect(x, y + Math.round(Math.sin(x / 3) * 1), 1, 1); }),
    floorEarth: canvasTex(32, 32, (g) => { g.fillStyle = '#54392a'; g.fillRect(0, 0, 32, 32); noise(g, 32, 32, ['#46301f', '#62442e', '#7a6440'], 150);
      g.fillStyle = '#8a7448'; for (let i = 0; i < 6; i++) g.fillRect(4 + i * 4, 10 + (i % 3) * 6, 3, 1); }),
    floorRamp: canvasTex(32, 32, (g) => { g.fillStyle = '#b88850'; g.fillRect(0, 0, 32, 32); noise(g, 32, 32, ['#a87a46', '#c8995e'], 140);
      g.fillStyle = '#9a6e3e'; for (let y = 0; y < 32; y += 8) g.fillRect(0, y, 32, 1); }),
    ceil: canvasTex(32, 32, (g) => { g.fillStyle = '#5a3c22'; g.fillRect(0, 0, 32, 32);
      g.fillStyle = '#2a1a10'; for (let y = 0; y < 32; y += 4) g.fillRect(0, y, 32, 1);
      g.fillStyle = '#3e2816'; g.fillRect(0, 0, 32, 3); g.fillRect(0, 16, 32, 3); noise(g, 32, 32, ['#6a4a2c', '#4a3018'], 60); }),
    // (yeni dokular en sonda: eski dokuların rastgele desenleri değişmesin)
    // ---- Siper Hattı ----
    duck: canvasTex(32, 32, (g) => { g.fillStyle = '#4a3a28'; g.fillRect(0, 0, 32, 32); noise(g, 32, 32, ['#3e3020', '#5a4630'], 120);   // çamur üstünde ızgara tahta
      for (let y = 2; y < 32; y += 6) { g.fillStyle = '#8a6a44'; g.fillRect(4, y, 24, 4); g.fillStyle = '#a4825a'; g.fillRect(4, y, 24, 1); g.fillStyle = '#5e4428'; g.fillRect(4, y + 3, 24, 1); }
      g.fillStyle = '#6a4e30'; g.fillRect(6, 0, 2, 32); g.fillRect(24, 0, 2, 32); }),
    plank: canvasTex(32, 32, (g) => { g.fillStyle = '#9a7a50'; g.fillRect(0, 0, 32, 32);
      for (let x = 0; x < 32; x += 8) { g.fillStyle = '#6a4e30'; g.fillRect(x, 0, 1, 32); g.fillStyle = '#b4946a'; g.fillRect(x + 1, 0, 1, 32); }
      g.fillStyle = '#3a2a1a'; for (let x = 3; x < 32; x += 8) { g.fillRect(x, 4, 1, 1); g.fillRect(x + 2, 27, 1, 1); } noise(g, 32, 32, ['#8a6a44', '#a88660'], 60); }),
    revet: canvasTex(32, 32, (g) => { g.fillStyle = '#6a4a2e'; g.fillRect(0, 0, 32, 32); noise(g, 32, 32, ['#5a3e26', '#7a5838', '#4e3420'], 160);   // üstte kum torbası, altta tahta kaplama
      for (let x = -4; x < 32; x += 10) { g.fillStyle = '#5e4628'; g.fillRect(x, 0, 10, 7); g.fillStyle = '#c2a06a'; g.fillRect(x + 1, 1, 8, 5); g.fillStyle = '#dcbe86'; g.fillRect(x + 2, 1, 6, 1); g.fillStyle = '#9c7c4c'; g.fillRect(x + 1, 5, 8, 1); }
      for (let y = 10; y < 32; y += 5) { g.fillStyle = '#7e5c38'; g.fillRect(0, y, 32, 3); g.fillStyle = '#946e46'; g.fillRect(0, y, 32, 1); g.fillStyle = '#4a321e'; g.fillRect(0, y + 3, 32, 1); }
      g.fillStyle = '#4a321e'; g.fillRect(9, 8, 2, 24); g.fillRect(25, 8, 2, 24); }),
    crater: canvasTex(32, 32, (g) => { g.fillStyle = '#b8895a'; g.fillRect(0, 0, 32, 32); noise(g, 32, 32, ['#a47a4c', '#c89868', '#8a643e', '#5a4430'], 220); }),
    // kum torbası duvarı: torbalar gerçekten üst üste oturur (üstteki torba alttakilerin arasındaki oluğa basar), aralık yok, sadece altında gölge
    bagFace: canvasTex(32, 32, (g) => { g.fillStyle = '#4e3c26'; g.fillRect(0, 0, 32, 32);
      const sh = [[2, 12, '#d8c290'], [1, 14, '#ccb482'], [0, 16, '#c2aa78'], [0, 16, '#b8a070'], [0, 16, '#ae9668'], [0, 16, '#a28a5e'], [1, 14, '#927a50'], [2, 12, '#7e6842']];
      for (let r = 3; r >= 0; r--) { const y = r * 8, off = (r % 2) * 8;
        for (let x = -16 + off; x < 32; x += 16) {
          sh.forEach(([o, w, c], k) => { g.fillStyle = c; g.fillRect(x + o, y + k, w, 1); });
          g.fillStyle = '#6a5636'; g.fillRect(x + 4, y + 8, 8, 1);                                // alttaki torbaya düşen gölge
          g.fillStyle = '#8a7450'; g.fillRect(x + 15, y + 2, 1, 4); g.fillStyle = '#d0b886'; g.fillRect(x, y + 2, 1, 3);   // sağ kenar gölge, sol kenar ışık
          g.fillStyle = '#9a8258'; g.fillRect(x + 6, y + 3, 4, 1);                                // bez kırışığı
          g.fillStyle = '#76603c'; g.fillRect(x + 14, y + 3, 1, 2);                               // bağ
        } } }),
    bagTop: canvasTex(32, 32, (g) => { g.fillStyle = '#5e4a30'; g.fillRect(0, 0, 32, 32);
      for (let r = 0; r < 4; r++) { const y = r * 8, off = (r % 2) * 8;
        for (let x = -16 + off; x < 32; x += 16) {
          g.fillStyle = '#b49c6c'; g.fillRect(x + 1, y + 1, 14, 6); g.fillRect(x + 2, y, 12, 8);
          g.fillStyle = '#ccb482'; g.fillRect(x + 3, y + 1, 9, 3); g.fillStyle = '#dcc694'; g.fillRect(x + 4, y + 2, 5, 1);
          g.fillStyle = '#8e7852'; g.fillRect(x + 2, y + 7, 12, 1); g.fillRect(x + 14, y + 2, 1, 5);
        } } }),
  };

  // Gökyüzü panoraması (360°)
  const SKY_W = 1024, SKY_H = 150, SKY_HOR = 120;
  const SKY = canvasTex(SKY_W, SKY_H, (g) => {
    const cols = ['#3e70b2', '#5287c2', '#6c9dcd', '#8cb3d6', '#b0c8d6', '#d0d4c6', '#e6d3ae', '#f2d29c'].map(hex);
    const id = g.createImageData(SKY_W, SKY_H), d = id.data;
    const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
    for (let y = 0; y < SKY_H; y++) for (let x = 0; x < SKY_W; x++) {
      let f = clamp((y - 20) / (SKY_HOR - 20), 0, 1) * (cols.length - 1.001);
      const sd = Math.hypot((x - 260) * 0.6, y - 70); if (sd < 70) f = Math.min(cols.length - 1.001, f + (1 - sd / 70) * 2);
      const i = Math.floor(f), c = (f - i) * 16 > B4[(x & 3) + (y & 3) * 4] ? cols[i + 1] : cols[i];
      const p = (y * SKY_W + x) * 4; d[p] = c[0]; d[p + 1] = c[1]; d[p + 2] = c[2]; d[p + 3] = 255;
    }
    g.putImageData(id, 0, 0);
    g.fillStyle = '#fff6d8'; g.beginPath(); g.arc(260, 70, 9, 0, 7); g.fill();
    // uzak kayalık tepeler ve kum tepeleri
    for (let x = 0; x < SKY_W; x++) {
      const m = Math.max(0, Math.sin(x / 37) * 9 + Math.sin(x / 13) * 3 - 2) + (((x / 90) | 0) % 3 === 0 ? 6 + Math.sin(x / 5) : 0);
      g.fillStyle = '#b3846a'; g.fillRect(x, SKY_HOR - 6 - m, 1, 6 + m);
      g.fillStyle = '#c89566'; g.fillRect(x, SKY_HOR - 6 - m, 1, 1);
      const dn = 4 + Math.sin(x / 23 + 1) * 3 + Math.sin(x / 7) * 1.2;
      g.fillStyle = '#d6a66c'; g.fillRect(x, SKY_HOR - dn, 1, dn + 30);
      g.fillStyle = '#e8bd80'; g.fillRect(x, SKY_HOR - dn, 1, 1);
    }
  });

  // ============ SÜS SPRITE'LARI ============
  const DEC = {
    akasya: { h: 1.4, t: canvasTex(48, 36, (g) => { g.fillStyle = '#5a4030'; g.fillRect(23, 14, 3, 22); g.fillRect(16, 14, 2, 8); g.fillRect(30, 14, 2, 7);
      for (let i = 0; i < 8; i++) { g.fillRect(17 + i, 21 - i, 1, 1); g.fillRect(31 - i, 20 - i, 1, 1); }
      g.fillStyle = '#56663a'; g.beginPath(); g.ellipse(24, 10, 23, 6, 0, 0, 7); g.fill(); g.fillStyle = '#74844a'; g.beginPath(); g.ellipse(22, 7, 18, 3, 0, 0, 7); g.fill();
      g.fillStyle = '#3e4a2a'; for (let i = 0; i < 20; i++) g.fillRect(4 + ((i * 37) % 40), 12 + (i % 3), 2, 1); }) },
    hurma: { h: 2.1, t: canvasTex(40, 72, (g) => { g.fillStyle = '#7a5a3a'; g.fillRect(18, 18, 4, 54); g.fillStyle = '#5a4028'; for (let y = 20; y < 72; y += 4) g.fillRect(18, y, 4, 1);
      g.fillStyle = '#4e7a3a';
      for (const a of [-2.9, -2.4, -1.9, -1.2, -0.7, -0.2, 0.3, -1.55]) for (let r = 0; r < 19; r++) { const x = 20 + Math.cos(a) * r, y = 18 + Math.sin(a) * r * 0.7 + r * r / 40; g.fillRect(Math.round(x) - 1, Math.round(y), 3, 1); }
      g.fillStyle = '#c8742a'; g.fillRect(16, 20, 3, 4); g.fillRect(21, 21, 3, 4); }) },
    kaktus: { h: 0.55, t: canvasTex(24, 22, (g) => { g.fillStyle = '#6a8a48'; [[6, 10, 7, 11], [12, 6, 7, 10], [3, 3, 6, 8], [14, 14, 7, 8]].forEach(([x, y, w, h]) => { g.beginPath(); g.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, 7); g.fill(); });
      g.fillStyle = '#8aaa5a'; g.fillRect(8, 12, 1, 4); g.fillRect(14, 8, 1, 4); g.fillStyle = '#d8603a'; g.fillRect(5, 2, 2, 2); g.fillRect(15, 5, 2, 2); g.fillRect(9, 3, 2, 2);
      g.fillStyle = '#e8e0b0'; for (let i = 0; i < 10; i++) g.fillRect(4 + (i * 7) % 16, 6 + (i * 5) % 14, 1, 1); }) },
    cali: { h: 0.3, t: canvasTex(20, 10, (g) => { g.fillStyle = '#8a7a4a'; for (let i = 0; i < 16; i++) g.fillRect(2 + i, 3 + ((i * 7) % 5), 1, 7 - ((i * 7) % 5)); g.fillStyle = '#a8965a'; for (let i = 0; i < 6; i++) g.fillRect(3 + i * 3, 2 + (i % 2), 1, 2); }) },
    tas: { h: 0.22, t: canvasTex(16, 9, (g) => { g.fillStyle = '#8a7058'; g.beginPath(); g.ellipse(8, 5, 8, 4.5, 0, 0, 7); g.fill(); g.fillStyle = '#aa8e70'; g.fillRect(4, 2, 6, 1); }) },
    fener: { h: 0.6, t: canvasTex(8, 20, (g) => { g.fillStyle = '#5a3a1e'; g.fillRect(3, 6, 2, 14); g.fillStyle = '#2a1a10'; g.fillRect(1, 0, 6, 1); g.fillRect(1, 7, 6, 1); g.fillStyle = '#ffd27a'; g.fillRect(2, 1, 4, 6); g.fillStyle = '#fff3c4'; g.fillRect(3, 2, 2, 3); }), glow: true },
    maxim: { h: 0.42, t: canvasTex(44, 22, (g) => {   // kızaklı Maxim, yandan
      g.fillStyle = '#3a3830'; g.fillRect(6, 17, 30, 2); g.fillRect(9, 12, 2, 6); g.fillRect(30, 12, 2, 6);            // kızak ve ayaklar
      g.fillStyle = '#26241e'; for (const x of [10, 31]) { g.beginPath(); g.arc(x, 18.5, 3, 0, 7); g.fill(); }
      g.fillStyle = '#6e7068'; g.fillRect(14, 6, 24, 6); g.fillStyle = '#9a9c94'; g.fillRect(14, 6, 24, 1);              // su ceketi
      g.fillStyle = '#4a4c44'; for (const x of [18, 26, 34]) g.fillRect(x, 6, 1, 6);
      g.fillStyle = '#3a3c36'; g.fillRect(38, 8, 5, 2);                                                                  // namlu ucu
      g.fillStyle = '#4c4e48'; g.fillRect(4, 5, 11, 8); g.fillStyle = '#62645c'; g.fillRect(4, 5, 11, 1);                // gövde
      g.fillStyle = '#6a4a2e'; g.fillRect(1, 6, 3, 2); g.fillRect(1, 10, 3, 2);                                          // kürek kabzalar
      g.fillStyle = '#c9a03a'; for (let i = 0; i < 6; i++) g.fillRect(8 + i, 13 + (i % 2), 1, 3);                         // fişek şeridi
      g.fillStyle = '#5a4a2a'; g.fillRect(16, 13, 6, 4); }) },                                                           // cephane sandığı
    tel: { h: 0.42, t: canvasTex(48, 16, (g) => { g.fillStyle = '#5a3e24';
      for (const x of [3, 23, 43]) { for (let i = 0; i < 14; i++) { g.fillRect(x - 3 + (i >> 1), 2 + i, 1, 1); g.fillRect(x + 3 - (i >> 1), 2 + i, 1, 1); } }
      g.fillStyle = '#8a8a8a'; for (let i = 0; i < 48; i++) { g.fillRect(i, 4 + Math.round(Math.sin(i * 0.9) * 2), 1, 1); g.fillRect(i, 9 + Math.round(Math.cos(i * 0.7) * 2), 1, 1); }
      g.fillStyle = '#c8c8c8'; for (let i = 2; i < 48; i += 5) { g.fillRect(i, 3, 1, 3); g.fillRect(i + 2, 8, 1, 3); } }) },
    sandik: { h: 0.35, t: canvasTex(16, 12, (g) => { g.fillStyle = '#8a5a2e'; g.fillRect(0, 0, 16, 12); g.fillStyle = '#5a3a1e'; g.fillRect(0, 0, 16, 1); g.fillRect(0, 6, 16, 1); g.fillRect(0, 11, 16, 1); g.fillRect(0, 0, 1, 12); g.fillRect(15, 0, 1, 12); g.fillStyle = '#e8dcc0'; g.fillRect(5, 2, 6, 3); }) },
  };
  const PUFF = { sand: canvasTex(8, 8, (g) => { g.fillStyle = '#e8c890'; g.beginPath(); g.arc(4, 4, 3.5, 0, 7); g.fill(); g.fillStyle = '#f6e0b0'; g.fillRect(2, 2, 2, 2); }),
    blood: canvasTex(8, 8, (g) => { g.fillStyle = '#a82a2a'; g.beginPath(); g.arc(4, 4, 3, 0, 7); g.fill(); g.fillStyle = '#d84a3a'; g.fillRect(3, 2, 2, 2); }) };

  // ============ KARAKTERLER (piksel bebekler) ============
  const LOOKS = {
    lawrence: { kef: '#f4efe4', agal: '#d8b040', skin: '#e2b088', robe: '#f0ebe0', shade: '#cfc7b4', cloak: '#e2d6bc', trim: '#d8b040', sash: '#d8b040', feet: '#6a4a2a', beard: null },
    kuscubasi: { officer: true, hat: '#2a2420', skin: '#d29c70', must: '#1a1410', robe: '#8f8356', shade: '#6f6440', belt: '#5a3a1e', boots: '#2e2218' },
    bedeviA: { kef: '#ece4d4', check: '#c0392b', agal: '#1a1414', skin: '#b07445', robe: '#a88a62', shade: '#8a6e4a', cloak: '#4a2c1c', trim: '#c99a2e', sash: '#e0523e', feet: '#3a2414', beard: '#2a1a12' },
    bedeviB: { kef: '#efe8da', agal: '#1a1414', skin: '#a86a40', robe: '#ddd0b4', shade: '#b8aa8c', cloak: '#3a2a20', trim: '#8a7a5a', sash: '#4fb35a', feet: '#3a2414', beard: '#2a1a12' },
  };
  function drawDoll(g, L, w, dir, fr) {
    const R = (c, x, y, ww, hh) => { if (c) { g.fillStyle = c; g.fillRect(x, y, ww, hh); } };
    const dark = '#2a2a30', wood = '#7a4a24', steel = '#c8ccd4', flash = '#fff3a0';
    if (fr === 'dead') {
      R(L.officer ? L.robe : L.robe, 2, 33, 17, 5); R(L.officer ? L.boots : L.feet, 0, 34, 3, 3);
      R(L.officer ? L.robe : L.cloak, 3, 32, 14, 2); R(L.officer ? L.hat : L.kef, 18, 31, 5, 6); R(L.skin, 19, 33, 3, 3);
      if (!L.officer) R(L.sash, 9, 33, 2, 5);
      R(w === 'kilic' ? steel : dark, 5, 38, 11, 1); return;
    }
    const walkA = fr === 'walk1', walkB = fr === 'walk2', atk = fr === 'atk';
    if (dir === 'front' || dir === 'back') {
      // ayaklar
      const lf = walkA ? -1 : walkB ? 1 : 0;
      if (L.officer) { R(L.shade, 9, 24, 3, 9 + lf); R(L.shade, 12, 24, 3, 9 - lf); R(L.boots, 9, 33 + lf, 3, 6 - lf); R(L.boots, 12, 33 - lf, 3, 6 + lf); }
      else { R(L.feet, 9, 37 + lf, 3, 3 - lf); R(L.feet, 13, 37 - lf, 3, 3 + lf); }
      if (dir === 'back') {
        if (L.officer) { R(L.robe, 7, 12, 10, 13); R(L.belt, 7, 21, 10, 1); R(L.hat, 9, 1, 6, 5); R('#2a1a12', 10, 6, 4, 4); R(L.robe, 5, 13, 2, 10); R(L.robe, 17, 13, 2, 10); }
        else { R(L.cloak, 6, 12, 12, 25); R(L.robe, 9, 34, 6, 3); R(L.kef, 8, 2, 8, 14); R(L.agal, 9, 5, 6, 1); if (L.check) for (let y = 3; y < 15; y += 2) for (let x = 9; x < 16; x += 2) R(L.check, x, y, 1, 1); }
        if (w === 'tufek') { R(dark, 16, 4, 1, 12); R(wood, 16, 16, 1, 10); }
        if (w === 'kilic') R(steel, 17, 22, 1, 11);
        return;
      }
      if (L.officer) {
        R(L.robe, 8, 12, 8, 13); R(L.shade, 15, 12, 1, 13); R(L.belt, 8, 21, 8, 1);
        for (let i = 0; i < 8; i++) R(L.belt, 8 + i, 12 + i, 1, 1);
        R(L.robe, 6, 13, 2, 10); R(L.robe, 16, 13, 2, 10); R(L.skin, 6, 23, 2, 2); R(L.skin, 16, 23, 2, 2);
        R(L.hat, 9, 1, 6, 5); R('#4a403a', 10, 1, 4, 1); R(L.skin, 10, 6, 4, 6); R(dark, 10, 8, 1, 1); R(dark, 13, 8, 1, 1); R(L.must, 9, 10, 6, 1);
      } else {
        R(L.robe, 8, 12, 8, 25); R(L.shade, 15, 12, 1, 25);
        R(L.cloak, 6, 12, 2, 23); R(L.cloak, 16, 12, 2, 23); R(L.trim, 8, 12, 1, 22); R(L.trim, 15, 12, 1, 22);
        R(L.sash, 8, 21, 8, 2); if (L === LOOKS.lawrence) R('#f0d060', 11, 22, 2, 4);
        R(L.skin, 6, 24, 2, 2); R(L.skin, 16, 24, 2, 2);
        R(L.kef, 8, 3, 8, 11); R(L.kef, 9, 2, 6, 1); R(L.skin, 10, 6, 4, 6); R(dark, 10, 8, 1, 1); R(dark, 13, 8, 1, 1);
        if (L.beard) R(L.beard, 10, 10, 4, 2);
        R(L.agal, 9, 4, 6, 1);
        if (L.check) for (let y = 3; y < 14; y += 2) for (let x = 8; x < 16; x += 2) if (x < 10 || x > 13 || y < 6) R(L.check, x, y, 1, 1);
      }
      if (atk) {
        if (w === 'kilic') { R(steel, 4, 3, 16, 1); R(steel, 3, 4, 2, 1); R('#c99a2e', 18, 3, 2, 2); }
        else { R(L.officer ? L.robe : L.cloak, 8, 16, 2, 4); R(L.officer ? L.robe : L.cloak, 14, 16, 2, 4); R(dark, 10, 16, 4, 4); R('#000', 11, 17, 2, 2); R(flash, 10, 13, 4, 2); R(flash, 11, 12, 2, 1); if (w === 'tufek') R(wood, 11, 20, 2, 5); }
      } else if (w === 'tufek') { for (let i = 0; i < 18; i++) R(i < 9 ? wood : dark, 7 + Math.round(i * 0.55), 30 - i, 1, 1); }
      else if (w === 'tabanca') R(dark, 16, 25, 2, 3);
      else { R(steel, 18, 10, 1, 14); R(steel, 19, 8, 1, 3); R('#c99a2e', 17, 24, 3, 1); }
      return;
    }
    // yan (sağa bakıyor)
    const st = walkA ? [[9, 0], [14, 0]] : walkB ? [[11, -1], [12, 0]] : [[11, 0], [12, 0]];
    if (L.officer) { R(L.shade, 10, 24, 4, 9); R(L.boots, st[0][0], 33, 3, 6); R(L.boots, st[1][0], 33, 3, 6); R(L.robe, 10, 12, 5, 13); R(L.belt, 10, 21, 5, 1); }
    else { R(L.feet, st[0][0], 37, 3, 3); R(L.feet, st[1][0], 37, 3, 3); R(L.cloak, 8, 12, 3, 24); R(L.robe, 10, 12, 5, 25); R(L.sash, 10, 21, 5, 2); }
    if (L.officer) { R(L.hat, 10, 1, 6, 5); R(L.skin, 11, 6, 5, 6); R(L.skin, 16, 8, 1, 1); R(dark, 14, 8, 1, 1); R(L.must, 14, 10, 3, 1); R('#2a1a12', 10, 6, 2, 4); }
    else { R(L.kef, 8, 3, 8, 12); R(L.skin, 13, 6, 3, 6); R(L.skin, 16, 8, 1, 1); R(dark, 14, 8, 1, 1); if (L.beard) R(L.beard, 13, 10, 3, 2); R(L.agal, 10, 4, 6, 1); if (L.check) for (let y = 3; y < 15; y += 2) for (let x = 8; x < 13; x += 2) R(L.check, x, y, 1, 1); }
    const arm = L.officer ? L.robe : L.cloak;
    if (w === 'tufek') { const y = atk ? 16 : 19; R(arm, 12, 13, 3, y - 12); R(wood, 9, y + 1, 8, 2); R(dark, 16, y, 7, 1); R(L.skin, 15, y, 2, 2); if (atk) { R(flash, 22, y - 2, 2, 5); R(flash, 21, y - 1, 1, 3); } }
    else if (w === 'tabanca') { const ex = atk ? 4 : 0; R(arm, 12, 13, 3, 7); R(arm, 14, 18, 2 + ex, 2); R(L.skin, 16 + ex, 18, 2, 2); R(dark, 17 + ex, 17, 4, 2); if (atk) R(flash, 21 + ex, 16, 2, 3); }
    else { R(arm, 12, 13, 3, 7); R(L.skin, 14, 19, 2, 2); if (atk) { for (let i = 0; i < 9; i++) R(steel, 15 + i, 18 - Math.round(i * 0.3), 1, 1); } else { for (let i = 0; i < 9; i++) R(steel, 16 + Math.round(i * 0.4), 18 - i, 1, 1); } R('#c99a2e', 14, 18, 1, 3); }
  }
  const DOLL = {};
  function doll(look, w, dir, fr) {
    const k = look + w + dir + fr;
    return DOLL[k] || (DOLL[k] = canvasTex(24, 40, (g) => drawDoll(g, LOOKS[look], w === 'makineli' || w === 'tekatim' ? 'tufek' : w, dir, fr)));
  }
  const lookOf = (p) => (p.ch === 'lawrence' ? 'lawrence' : p.ch === 'kuscubasi' ? 'kuscubasi' : p.team === 'A' ? 'bedeviA' : 'bedeviB');

  // ============ SES ============
  let ac = null, nb = null, muted = store.get('bb_mute') === '1';
  function audio() {
    if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } catch (e) { ac = null; } }
    if (ac && ac.state === 'suspended') ac.resume();
  }
  function snd(dur, f, type, vol, f2) { if (muted || !ac) return; const t = ac.currentTime, s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = nb; fl.type = type; fl.frequency.setValueAtTime(f, t); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); s.connect(fl).connect(g).connect(ac.destination); s.start(t); s.stop(t + dur + 0.02); }
  function tone(f0, f1, dur, type, vol) { if (muted || !ac) return; const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dur + 0.02); }
  const SFX = {
    tufek: (v) => { snd(0.5, 2200, 'lowpass', 0.6 * v, 180); tone(200, 50, 0.2, 'sawtooth', 0.1 * v); },
    tabanca: (v) => { snd(0.2, 2600, 'lowpass', 0.4 * v, 400); tone(170, 60, 0.08, 'square', 0.08 * v); },
    kilic: (v) => snd(0.16, 1200, 'bandpass', 0.4 * v, 5000),
    makineli: (v) => { snd(0.09, 2400, 'lowpass', 0.32 * v, 500); tone(150, 60, 0.05, 'square', 0.06 * v); },
    tekatim: (v) => { snd(0.7, 1800, 'lowpass', 0.75 * v, 120); tone(140, 40, 0.3, 'sawtooth', 0.12 * v); },
    hit: () => tone(190, 70, 0.09, 'square', 0.12), die: () => tone(320, 50, 0.4, 'sawtooth', 0.12),
    beep: (hi) => tone(hi ? 880 : 520, hi ? 1100 : 520, 0.14, 'square', 0.08),
    win: () => [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, f, 0.16, 'square', 0.08), i * 120)),
    mitralyoz: (v) => { snd(0.1, 2000, 'lowpass', 0.42 * v, 260); tone(120, 45, 0.07, 'square', 0.09 * v); },
    bolt: () => { snd(0.05, 3000, 'highpass', 0.15); setTimeout(() => snd(0.05, 2500, 'highpass', 0.15), 160); },
  };

  // ============ DURUM + AĞ ============
  const socket = io('/bunker', { transports: ['websocket', 'polling'], reconnectionDelay: 400, reconnectionDelayMax: 2000 });
  // Uygulama değiştirip dönünce: jetonla eski yerine geri oturur (sunucu 90 sn bekler)
  const RES = {
    get() { try { const r = JSON.parse(localStorage.getItem('bb_res') || 'null'); return r && Date.now() - r.t < 85000 ? r : null; } catch (e) { return null; } },
    set(token, online) { try { localStorage.setItem('bb_res', JSON.stringify({ token, online, t: Date.now() })); } catch (e) {} },
    touch() { const r = RES.get(); if (r) RES.set(r.token, r.online); },
    clear() { try { localStorage.removeItem('bb_res'); } catch (e) {} },
  };
  let myId = null, roomCode = null, lobby = null, phase = 'lobby', phaseLeft = 0, roundLeft = 0, round = 0, score = { A: 0, B: 0 }, lastPhase = 'lobby';
  const players = new Map();
  const me = { x: 3.5, y: 8.5, a: 0, alive: false, hp: 100, inRound: false, lastAtk: 0, atkT: -1e9, bob: 0, moving: false, running: false };
  const puffs = [];
  let msg = null, feed = [], hurt = 0, shake = 0, fightUntil = 0, lastBeep = -1, hitT = -1e9;
  const P = (id) => { let p = players.get(id); if (!p) { p = { id, nick: '?', team: 'A', ch: 'bedevi', w: 'tufek', x: 0, y: 0, a: 0, rx: 0, ry: 0, ra: 0, px: 0, py: 0, pa: 0, tx: 0, ty: 0, ta: 0, t0: 0, hp: 100, alive: false, inRound: false, mv: 0, atkT: -1e9 }; players.set(id, p); } return p; };
  const myP = () => players.get(myId);
  const nickOf = (id) => (players.get(id) || {}).nick || '?';
  const tcol = (id) => TEAMS[(players.get(id) || {}).team || 'A'].color;

  // ================= MENÜ: önce isim, sonra Online / Botlarla =================
  try { localStorage.removeItem('kf_admin'); } catch (e) {}
  if (location.search) history.replaceState(null, '', location.pathname); // tek link: eski davet/admin parametrelerini sil
  $('nick').value = store.get('kf_nick') || '';
  const step = (n) => { $('step1').hidden = n !== 1; $('step2').hidden = n !== 2; $('err').textContent = ''; };
  function next() {
    audio();
    const nick = $('nick').value.trim();
    if (!nick) { $('err').textContent = 'Önce bir isim yaz.'; $('nick').focus(); return; }
    store.set('kf_nick', nick); $('nick').blur(); step(2);
  }
  let soloWorld = ['siper', 'demo'].includes(store.get('kf_world')) ? store.get('kf_world') : 'kamp';
  const paintWorldPick = () => { for (const b of document.querySelectorAll('#worldPick button')) b.classList.toggle('sel', b.dataset.w === soloWorld); };
  for (const b of document.querySelectorAll('#worldPick button')) b.onclick = () => { soloWorld = b.dataset.w; store.set('kf_world', soloWorld); paintWorldPick(); };
  paintWorldPick();
  function go(solo) {
    audio();
    const nick = $('nick').value.trim();
    $('err').textContent = 'Bağlanıyor…';
    const done = (r) => {
      if (!r || r.err) { const m = (r && r.err) || 'Bağlanamadı, tekrar dene.'; if (r && r.name) step(1); $('err').textContent = m; return; }
      $('err').textContent = ''; myId = r.id; roomCode = r.code; RES.set(r.token, !solo);
      if (solo) { tryFull(); socket.emit('world', { id: soloWorld }); socket.emit('choose', { team: 'A' });   // kurulum ekranı: botları, karakteri, silahı seç, sonra Başlat
        for (let i = 0; i < 3; i++) socket.emit('addBot', { team: 'A' });
        for (let i = 0; i < 4; i++) socket.emit('addBot', { team: 'B' }); }
    };
    if (solo) socket.emit('create', { nick }, done); else socket.emit('join', { code: 'ONLINE', nick }, done);
  }
  $('btnNext').onclick = next; $('btnBack').onclick = () => step(1);
  $('btnOnline').onclick = () => go(false); $('btnSolo').onclick = () => go(true);
  $('nick').addEventListener('keydown', (e) => { if (e.key === 'Enter') next(); });
  const inviteUrl = () => location.origin + location.pathname;
  const SHARE_TEXT = "Bedouin Bunker'da kapışalım! Bedouins mi Zabitans mı? 🏜️⚔️ Linke tıkla, ismini yaz, Online Odaya Katıl: ";
  $('btnShare').onclick = () => window.open('https://wa.me/?text=' + encodeURIComponent(SHARE_TEXT + inviteUrl()), '_blank');
  $('btnCopy').onclick = async () => { try { await navigator.clipboard.writeText(inviteUrl()); $('btnCopy').textContent = 'Kopyalandı ✓'; } catch (e) { window.prompt('Linki kopyala:', inviteUrl()); } setTimeout(() => ($('btnCopy').textContent = 'Linki Kopyala'), 1500); };
  $('btnStart').onclick = () => { audio(); tryFull(); socket.emit('start'); };
  $('btnLeave').onclick = () => leaveRoom();
  $('btnRematch').onclick = () => socket.emit('start');
  // 🚪 Çık: iki kez basınca odadan çıkıp ana menüye döner
  let exitArm = 0;
  $('btnExit').onclick = () => {
    const now = performance.now();
    if (now - exitArm > 2500) {
      exitArm = now; $('btnExit').textContent = 'Emin misin?';
      setTimeout(() => { if (performance.now() - exitArm >= 2400) $('btnExit').textContent = '🚪 Çık'; }, 2500);
      return;
    }
    exitArm = 0; $('btnExit').textContent = '🚪 Çık';
    leaveRoom();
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


  $('joinA').onclick = () => socket.emit('choose', { team: 'A' }); $('joinB').onclick = () => socket.emit('choose', { team: 'B' });
  $('botA').onclick = () => socket.emit('addBot', { team: 'A' }); $('botB').onclick = () => socket.emit('addBot', { team: 'B' });
  $('botLv').onclick = () => socket.emit('botLevel', { lv: ((lobby && lobby.botLevel) + 1) % 3 });
  const WORLD_ORDER = ['kamp', 'siper', 'demo'];
  $('worldBtn').onclick = () => socket.emit('world', { id: WORLD_ORDER[(WORLD_ORDER.indexOf(WLD.id) + 1) % WORLD_ORDER.length] });
  $('btnSound').onclick = () => { muted = !muted; store.set('bb_mute', muted ? '1' : '0'); $('btnSound').textContent = muted ? '🔇' : '🔊'; };
  $('btnSound').textContent = muted ? '🔇' : '🔊';
  $('btnFull').onclick = () => tryFull(true);
  let triedFull = false;
  function tryFull(force) {
    if ((!isTouch && !force) || (triedFull && !force)) return; triedFull = true;
    const el = document.documentElement;
    try { const pr = el.requestFullscreen ? el.requestFullscreen() : el.webkitRequestFullscreen && el.webkitRequestFullscreen(); if (pr && pr.then) pr.then(() => { try { screen.orientation.lock('landscape').catch(() => {}); } catch (e) {} }).catch(() => {}); } catch (e) {}
  }

  function renderLobby() {
    if (!lobby) return;
    $('code').textContent = lobby.online ? 'ONLINE ODA' : 'BOTLU ODA';
    const mine = lobby.players.find((p) => p.id === myId) || {};
    const admin = lobby.adminId === myId;
    for (const t of ['A', 'B']) {
      const box = $('list' + t); box.textContent = '';
      const ps = lobby.players.filter((p) => p.team === t);
      for (const p of ps) {
        const row = document.createElement('div'); row.className = 'pl';
        const s = document.createElement('span');
        s.textContent = (p.bot ? '🤖 ' : p.away ? '⏳ ' : '') + p.nick + (p.ch !== 'bedevi' ? ' · ' + CHARS[p.ch].name : '') + ' · ' + WEAPONS[p.w].name;
        if (p.id === myId) s.style.color = '#f3c76b';
        row.append(s);
        if (p.bot && admin) { const x = document.createElement('button'); x.className = 'x'; x.textContent = '✕'; x.onclick = () => socket.emit('removeBot', { id: p.id }); row.append(x); }
        box.append(row);
      }
      $('join' + t).hidden = mine.team === t || ps.length >= BB.TEAM_MAX;
    }
    const chars = $('chars'); chars.textContent = '';
    for (const [k, C] of Object.entries(CHARS)) {
      if (C.team && C.team !== mine.team) continue;
      const b = document.createElement('button'); b.className = 'alt' + (mine.ch === k ? ' sel' : '');
      const taken = C.unique && lobby.players.some((p) => p.ch === k && p.id !== myId);
      b.textContent = C.name + (taken ? ' (dolu)' : ''); b.disabled = taken;
      b.onclick = () => socket.emit('choose', { ch: k }); chars.append(b);
    }
    const ws = $('weapons'); ws.textContent = '';
    const side = mine.team === 'B' ? 1 : 0;
    for (const [k, Wp] of Object.entries(WEAPONS)) {
      const b = document.createElement('button'); b.className = 'alt' + (mine.w === k ? ' sel' : '');
      b.innerHTML = ''; b.append(Wp.name); const sm = document.createElement('div'); sm.style.cssText = 'font-size:11px;font-weight:400'; sm.textContent = Wp.models[side]; b.append(sm);
      b.onclick = () => socket.emit('choose', { w: k }); ws.append(b);
    }
    // önizleme
    const pv = $('preview').getContext('2d'); pv.clearRect(0, 0, 24, 40);
    if (mine.id) pv.drawImage(doll(lookOf(mine), mine.w, 'front', 'idle').c, 0, 0);
    $('botCtl').hidden = !admin;
    $('botLv').textContent = 'Bot: ' + ['Kolay', 'Normal', 'Zor'][lobby.botLevel != null ? lobby.botLevel : 1];
    $('worldBtn').textContent = 'Dünya: ' + WLD.name; $('worldName').textContent = '🗺️ ' + WLD.name;
    const host = lobby.adminId === myId, ready = lobby.players.length >= 2;
    $('btnStart').hidden = !host; $('btnStart').disabled = !ready;
    $('btnStart').textContent = ready ? 'Başlat (' + lobby.players.length + ' kişi)' : 'En az 2 kişi lazım';
    const secs = lobby.autoLeft != null ? Math.max(1, Math.ceil(lobby.autoLeft / 1000)) : null;
    $('btnShare').hidden = $('btnCopy').hidden = !lobby.online;
    $('waitMsg').textContent = !lobby.online ? 'Botları ayarla, sonra Başlat\'a bas.'
      : (secs ? '⏳ Maç ' + secs + ' sn sonra başlıyor…' : 'En az 2 oyuncu bekleniyor… Linki arkadaşlarına at!') + (admin ? '  (🛡️ Keserci: bot ekleyebilir ya da hemen başlatabilirsin)' : '');
  }
  function updateScreens() {
    const joined = !!myId, inGame = joined && phase !== 'lobby';
    $('menu').hidden = joined; $('lobby').hidden = !(joined && phase === 'lobby');
    document.body.classList.toggle('ingame', inGame);
    $('touch').hidden = !(inGame && isTouch); $('hud').hidden = !inGame;
    const host = lobby && lobby.adminId === myId;
    $('endPanel').hidden = !(inGame && phase === 'matchEnd'); $('btnRematch').hidden = !host; $('btnLobby').hidden = !host; $('btnHome').hidden = !host;
    const back = lobby && lobby.backLeft != null ? Math.max(1, Math.ceil(lobby.backLeft / 1000)) : null;
    $('endMsg').textContent = host ? '' : lobby && lobby.online ? (back ? back + ' sn sonra lobiye dönülüyor, yeni maç başlayacak…' : 'Yeni maç birazdan…') : '';
    $('rotate').classList.toggle('need', innerHeight > innerWidth);
  }

  socket.on('lobby', (l) => {
    lobby = l;
    const ids = new Set(l.players.map((p) => p.id));
    for (const id of [...players.keys()]) if (!ids.has(id)) players.delete(id);
    for (const p of l.players) { const q = P(p.id); Object.assign(q, { nick: p.nick, team: p.team, ch: p.ch, w: p.w, bot: p.bot }); }
    if (l.phase === 'lobby') { phase = 'lobby'; lastPhase = 'lobby'; if (msg && msg.until === Infinity) msg = null; try { if (document.pointerLockElement) document.exitPointerLock(); } catch (e) {} }
    if (l.score) score = l.score;
    if (l.world) setWorld(l.world);
    renderLobby(); updateScreens();
  });
  socket.on('snap', (s) => {
    const now = performance.now();
    phase = s.ph; phaseLeft = s.pe; roundLeft = s.rt;
    for (const [id, x, y, a, hp, alive, inR, mv] of s.pl) {
      const p = P(id);
      p.hp = hp; p.alive = !!alive; p.inRound = !!inR; p.mv = mv;
      if (id === myId) { me.hp = hp; me.alive = !!alive; me.inRound = !!inR; if (me.needSync) { me.x = x; me.y = y; me.a = a; me.needSync = false; } continue; }
      if (!alive && p.dead) continue;
      p.dead = !alive;
      if (!p.t0 || Math.hypot(x - p.rx, y - p.ry) > 3) { p.rx = p.px = p.tx = x; p.ry = p.py = p.ty = y; p.ra = p.pa = p.ta = a; }
      else { p.px = p.rx; p.py = p.ry; p.pa = p.ra; p.tx = x; p.ty = y; p.ta = a; }
      p.t0 = now;
    }
    if (phase !== lastPhase) { if (phase === 'playing' && lastPhase === 'countdown') { fightUntil = now + 900; SFX.beep(true); } lastPhase = phase; updateScreens(); }
  });
  socket.on('round', (r) => {
    round = r.round; score = r.score || score; msg = null; lastBeep = -1; puffs.length = 0;
    for (const [id, s] of Object.entries(r.spawns)) {
      const p = P(id); p.dead = false; p.alive = true; p.inRound = true;
      if (id === myId) Object.assign(me, { x: s.x, y: s.y, a: s.a, alive: true, inRound: true, hp: 100, mount: null });
      else { p.rx = p.px = p.tx = s.x; p.ry = p.py = p.ty = s.y; p.ra = p.pa = p.ta = s.a; p.t0 = performance.now(); }
    }
    if (!r.spawns[myId]) { me.alive = false; me.inRound = false; }
    phase = 'countdown'; updateScreens();
  });
  socket.on('roundEnd', (r) => {
    score = r.score;
    msg = r.winner ? { text: TEAMS[r.winner].name + ' turu aldı!', color: TEAMS[r.winner].color, until: performance.now() + 3200 } : { text: 'Berabere!', color: '#f3c76b', until: performance.now() + 3200 };
    if (r.winner && myP() && myP().team === r.winner) SFX.win();
  });
  socket.on('matchEnd', (r) => { score = r.score; msg = { text: TEAMS[r.winner].name.toUpperCase() + ' KAZANDI!', color: TEAMS[r.winner].color, until: Infinity, big: true }; phase = 'matchEnd'; SFX.win(); updateScreens(); });
  socket.on('fx', (e) => {
    const now = performance.now();
    if (e.t === 'shot') {
      if (e.id !== myId) { const p = players.get(e.id); if (p) p.atkT = now; const d = p ? Math.hypot(p.rx - me.x, p.ry - me.y) : 10; (SFX[e.w] || SFX.tabanca)(clamp(1.2 - d / 25, 0.15, 1)); }
      puffs.push({ x: e.ex - Math.cos(Math.atan2(e.ey - e.y, e.ex - e.x)) * 0.05, y: e.ey - Math.sin(Math.atan2(e.ey - e.y, e.ex - e.x)) * 0.05, z: 0.45 + Math.random() * 0.1, t: now, k: e.hit ? 'blood' : 'sand' });
    } else if (e.t === 'slash') { if (e.id !== myId) { const p = players.get(e.id); if (p) p.atkT = now; SFX.kilic(0.7); } }
    else if (e.t === 'hit') { if (e.id === myId) { hurt = 1; shake = 4; SFX.hit(); } if (e.by === myId) { hitT = now; tone(1400, 1800, 0.05, 'square', 0.06); } }
    else if (e.t === 'die') {
      const p = P(e.id); p.alive = false;
      if (e.id === myId) { me.alive = false; me.mount = null; msg = { text: 'Vuruldun!', sub: 'Takım arkadaşını izliyorsun', color: '#ff8a7a', until: now + 2500 }; }
      SFX.die();
      const kp = players.get(e.by), w = WEAPONS[e.w] || (e.w === 'mitralyoz' ? BB.MG : {});
      const model = kp ? w.models && w.models[kp.team === 'B' ? 1 : 0] : '';
      feed.push({ k: nickOf(e.by), kc: tcol(e.by), v: nickOf(e.id), vc: tcol(e.id), w: model, until: now + 6000 }); if (feed.length > 5) feed.shift();
    } else if (e.t === 'left') feed.push({ text: e.nick + ' çıktı', color: '#c9a98a', until: now + 4000 });
  });
  socket.on('disconnect', () => { if (myId) { RES.touch(); msg = { text: 'Bağlantı koptu', sub: 'Yeniden bağlanılıyor…', color: '#ff8a7a', until: Infinity }; } });
  socket.on('connect', () => {
    const r = RES.get(); if (!r) { if (myId) backToMenu('Bağlantı koptu, tekrar katıl.'); return; }
    socket.emit('resume', { token: r.token }, (res) => {
      if (res && res.ok) {
        myId = res.id; roomCode = res.code; me.needSync = true; if (res.world) setWorld(res.world);
        if (msg && msg.until === Infinity) msg = null;
        RES.set(r.token, res.online); updateScreens();
      } else { RES.clear(); if (myId) backToMenu('Bağlantı koptu, odadaki yerin doldu. Tekrar katıl.'); }
    });
  });
  setInterval(() => { if (myId && socket.connected) RES.touch(); }, 5000);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { RES.touch(); return; }
    if (!socket.connected) socket.connect();   // geri dönünce beklemeden bağlan
  });
  // odadan çıkıp menüye dön (Geri / Çık / bağlantı kurtarılamazsa)
  function backToMenu(err) {
    myId = null; roomCode = null; lobby = null; phase = 'lobby'; lastPhase = 'lobby'; players.clear(); msg = null;
    Object.assign(me, { alive: false, inRound: false });
    try { if (document.pointerLockElement) document.exitPointerLock(); } catch (e) {}
    updateScreens(); step(2); $('err').textContent = err || '';
  }
  function leaveRoom() { RES.clear(); socket.emit('leave', {}, () => {}); backToMenu(); }

  // ============ GİRDİ ============
  const keys = new Set();
  addEventListener('keydown', (e) => { if (document.activeElement === $('nick')) return; keys.add(e.code); audio(); if (['Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault(); });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => { keys.clear(); firing = false; });
  let firing = false, turnAcc = 0;
  view.addEventListener('mousedown', (e) => {
    if (!document.body.classList.contains('ingame') || isTouch) return;
    audio();
    if (document.pointerLockElement !== view) { try { view.requestPointerLock(); } catch (er) {} return; }
    if (e.button === 0) firing = true;
  });
  addEventListener('mouseup', (e) => { if (e.button === 0) firing = false; });
  addEventListener('mousemove', (e) => { if (document.pointerLockElement === view) turnAcc += e.movementX * 0.0032; });

  // hayalet joystick (sol) · her yerde kaydır = dön · sağ yarıya dokun = ateş (tuş yok)
  const touchEl = $('touch');
  const stick = { L: null }; const looks = new Map(); let tapFireAt = -1e9;
  const STICK_R = 52;
  touchEl.addEventListener('touchstart', (e) => {
    e.preventDefault(); audio(); tryFull();
    const now = performance.now();
    for (const t of e.changedTouches) {
      if (!stick.L && t.clientX < innerWidth * 0.45) { stick.L = { id: t.identifier, x0: t.clientX, y0: t.clientY, x: t.clientX, y: t.clientY }; continue; }
      looks.set(t.identifier, { x0: t.clientX, y0: t.clientY, lx: t.clientX, t0: now, moved: 0, fire: t.clientX >= innerWidth * 0.5 });
    }
  }, { passive: false });
  touchEl.addEventListener('touchmove', (e) => {
    e.preventDefault();
    for (const t of e.changedTouches) {
      const lk = looks.get(t.identifier);
      if (lk) { turnAcc += (t.clientX - lk.lx) * 0.0075; lk.lx = t.clientX; lk.moved = Math.max(lk.moved, Math.hypot(t.clientX - lk.x0, t.clientY - lk.y0)); continue; }
      const s = stick.L; if (!s || s.id !== t.identifier) continue;
      s.x = t.clientX; s.y = t.clientY;
      const dx = s.x - s.x0, dy = s.y - s.y0, d = Math.hypot(dx, dy), max = STICK_R * 1.6;
      if (d > max) { s.x0 = s.x - dx / d * max; s.y0 = s.y - dy / d * max; }
    }
  }, { passive: false });
  const endT = (e) => {
    e.preventDefault();
    const now = performance.now();
    for (const t of e.changedTouches) {
      const lk = looks.get(t.identifier);
      if (lk) { if (lk.fire && lk.moved < 14 && now - lk.t0 < 320) tapFireAt = now; looks.delete(t.identifier); }
      if (stick.L && stick.L.id === t.identifier) stick.L = null;
    }
  };
  touchEl.addEventListener('touchend', endT, { passive: false }); touchEl.addEventListener('touchcancel', endT, { passive: false });

  // Nişan yardımı: artı işaretine yakın görünen düşmana mermiyi yönlendirir (telefonda daha güçlü)
  function aimAssist(power) {
    const mt = (myP() || {}).team;
    let best = null, bs = 1;
    for (const p of players.values()) {
      if (p.id === myId || !p.alive || !p.inRound || p.team === mt) continue;
      const d = Math.hypot(p.rx - me.x, p.ry - me.y);
      if (d > 26 || !WLD.sees(me.x, me.y, p.rx, p.ry)) continue;
      const tol = Math.max(0.1, 0.85 / d) * power;
      const da = Math.abs(angDiff(Math.atan2(p.ry - me.y, p.rx - me.x), me.a));
      if (da / tol < bs) { bs = da / tol; best = p; }
    }
    if (!best) return me.a;
    const ta = Math.atan2(best.ry - me.y, best.rx - me.x);
    me.a += angDiff(ta, me.a) * 0.35; // kamera da biraz hedefe kayar
    return ta;
  }

  // ============ GÜNCELLEME ============
  let lastT = performance.now(), lastSend = 0;
  function update(dt, now) {
    const canMove = me.alive && (phase === 'playing' || phase === 'roundEnd');
    let fwd = 0, str = 0, run = false;
    if (keys.has('KeyW') || keys.has('ArrowUp')) fwd += 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) fwd -= 1;
    if (keys.has('KeyD')) str += 1; if (keys.has('KeyA')) str -= 1;
    if (keys.has('ArrowLeft')) turnAcc -= 2.4 * dt; if (keys.has('ArrowRight')) turnAcc += 2.4 * dt;
    if (keys.has('ShiftLeft') || keys.has('ShiftRight')) run = true;
    if (stick.L) {
      const dx = stick.L.x - stick.L.x0, dy = stick.L.y - stick.L.y0, d = Math.hypot(dx, dy);
      if (d > 8) { fwd = clamp(-dy / STICK_R, -1, 1); str = clamp(dx / STICK_R, -1, 1); run = d > STICK_R * 1.05 && -dy > Math.abs(dx) * 0.6; }
    }
    if (me.alive) me.a += turnAcc;
    turnAcc = 0;
    const mgM = me.mount != null ? WLD.MGS[me.mount] : null;
    if (mgM) { fwd = 0; str = 0; me.a = mgM.a + clamp(angDiff(me.a, mgM.a), -1.3, 1.3); }   // yuvada: yürünmez, ±75° döner
    const W = mgM ? BB.MG : WEAPONS[(myP() || {}).w || 'tufek'];
    const len = Math.hypot(fwd, str);
    me.moving = canMove && len > 0.05; me.running = me.moving && run && fwd > 0.3;
    if (me.moving) {
      const sp = (me.running ? SPEED.run : SPEED.walk) * W.speed * dt / Math.max(1, len);
      const ca = Math.cos(me.a), sa = Math.sin(me.a);
      WLD.move(me, (ca * fwd - sa * str) * sp, (sa * fwd + ca * str) * sp);
      me.bob += dt * (me.running ? 13 : 9);
    }
    let hold = false;
    if (W.auto) for (const lk of looks.values()) if (lk.fire && lk.moved < 14 && now - lk.t0 > 140) hold = true;
    const tap = now - tapFireAt < 260 || hold;
    if ((firing || tap) && me.alive && phase === 'playing' && now - me.lastAtk >= W.cd) {
      me.lastAtk = now; me.atkT = now; tapFireAt = -1e9;
      const shotA = aimAssist((isTouch ? 1 : 0.35) * (W.auto ? 0.45 : 1));
      socket.emit('fire', { x: Math.round(me.x * 100) / 100, y: Math.round(me.y * 100) / 100, a: Math.round(shotA * 1000) / 1000 });
      const pw = mgM ? 'mitralyoz' : (myP() || {}).w || 'tufek';
      (SFX[pw] || SFX.tabanca)(1); if (pw === 'tufek') setTimeout(SFX.bolt, 380); if (pw === 'tekatim') setTimeout(SFX.bolt, 900);
      shake = Math.max(shake, pw === 'tufek' || pw === 'tekatim' ? 3 : pw === 'makineli' || pw === 'mitralyoz' ? 1.2 : pw === 'tabanca' ? 1.5 : 0);
    }
    if (me.alive && now - lastSend > 50) { lastSend = now; socket.volatile.emit('st', { x: Math.round(me.x * 100) / 100, y: Math.round(me.y * 100) / 100, a: Math.round(me.a * 1000) / 1000, mv: me.moving ? 1 : 0 }); }
    for (const p of players.values()) {
      if (p.id === myId || p.dead) continue;
      const k = clamp((now - p.t0) / 60, 0, 1);
      p.rx = p.px + (p.tx - p.px) * k; p.ry = p.py + (p.ty - p.py) * k; p.ra = p.pa + angDiff(p.ta, p.pa) * k;
    }
    for (let i = puffs.length - 1; i >= 0; i--) if (now - puffs[i].t > 350) puffs.splice(i, 1);
    shake = Math.max(0, shake - dt * 20); hurt = Math.max(0, hurt - dt * 2.5);
    { const tz0 = WLD.floorAt(me.x, me.y) + BB.EYE; me.eyeZ = me.eyeZ == null ? tz0 : me.eyeZ + (tz0 - me.eyeZ) * Math.min(1, dt * (tz0 < me.eyeZ ? 14 : 6)); }   // siper/basamakta göz yüksekliği (tırmanış biraz yavaş)
    if (phase === 'countdown') { const s = Math.ceil(phaseLeft / 1000); if (s !== lastBeep && s > 0 && s <= 3) { lastBeep = s; SFX.beep(false); } }
    phaseLeft = Math.max(0, phaseLeft - dt * 1000); roundLeft = Math.max(0, roundLeft - dt * 1000);
    // mitralyöz yuvası: yakınındaysan "Mitralyöz" düğmesi, yuvadaysan "Bırak"
    nearMG = -1;
    if (me.alive && me.mount == null && (phase === 'playing' || phase === 'countdown')) WLD.MGS.forEach((m, i) => { if (Math.hypot(me.x - m.x, me.y - m.y) < 1.4) nearMG = i; });
    const mgTxt = me.mount != null ? '✋ Bırak' : nearMG >= 0 ? '🔫 Mitralyöz' : '';
    if ($('btnMG').textContent !== mgTxt) $('btnMG').textContent = mgTxt;
    $('btnMG').hidden = !mgTxt;
    $('btnBot').hidden = !(WLD.liveBots && lobby && lobby.adminId === myId && (phase === 'playing' || phase === 'countdown'));
  }
  let nearMG = -1;
  function toggleMG() {
    if (me.mount != null) { me.mount = null; socket.emit('unmount'); return; }
    if (nearMG < 0) return;
    const i = nearMG;
    socket.emit('mount', { i }, (r) => { if (r && r.ok) { me.mount = i; me.x = r.x; me.y = r.y; me.a = r.a; } });
  }
  $('btnMG').onclick = (e) => { e.stopPropagation(); toggleMG(); };
  $('btnBot').onclick = (e) => { e.stopPropagation(); socket.emit('liveBot'); };
  addEventListener('keydown', (e) => { if (e.code === 'KeyE' && document.activeElement !== $('nick')) toggleMG(); });

  // ============ ÇİZİM ============
  const HAZE = hex('#e6cfa2');
  function camera() {
    const meZ = me.eyeZ != null ? me.eyeZ : WLD.floorAt(me.x, me.y) + BB.EYE;
    if (me.alive || !me.inRound) return { x: me.x, y: me.y, a: me.a, z: meZ, spec: null };
    const mt = myP() && myP().team;
    const mate = [...players.values()].find((p) => p.id !== myId && p.team === mt && p.alive && p.inRound);
    return mate ? { x: mate.rx, y: mate.ry, a: mate.ra, z: WLD.floorAt(mate.rx, mate.ry) + BB.EYE, spec: mate } : { x: me.x, y: me.y, a: me.a, z: meZ, spec: null };
  }
  // ============ ÇADIRLAR: duvar değil, eğimli damlı alçak kıl çadırlar (yükseklik alanı olarak çizilir) ============
  const EAVE = 0.55; let TBK = [];
  function buildTents() { TBK = GRID.map((r) => r.map(() => null));
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    if (GRID[y][x] !== 'T' || TBK[y][x]) continue;
    const st = [[x, y]], cells = [], B = {}; TBK[y][x] = B;
    while (st.length) {
      const [a, b] = st.pop(); cells.push([a, b]);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = a + dx, ny = b + dy; if (nx >= 0 && ny >= 0 && nx < N && ny < N && GRID[ny][nx] === 'T' && !TBK[ny][nx]) { TBK[ny][nx] = B; st.push([nx, ny]); } }
    }
    B.x0 = Math.min(...cells.map((c) => c[0])); B.x1 = Math.max(...cells.map((c) => c[0])) + 1;
    B.y0 = Math.min(...cells.map((c) => c[1])); B.y1 = Math.max(...cells.map((c) => c[1])) + 1;
    B.cx = (B.x0 + B.x1) / 2; B.cy = (B.y0 + B.y1) / 2; B.hx = (B.x1 - B.x0) / 2; B.hy = (B.y1 - B.y0) / 2;
    B.ax = (B.x1 - B.x0) > (B.y1 - B.y0) ? 1 : (B.y1 - B.y0) > (B.x1 - B.x0) ? 0 : ((B.x0 + B.y0) % 4 < 2 ? 1 : 0); // mahya yönü
  } }
  buildTents();
  function setWorld(id) {
    const w = BB.WORLDS[id] || BB.WORLDS.kamp; if (w === WLD) return;
    WLD = w; N = WLD.N; GRID = WLD.GRID; DECOR = WLD.DECOR; buildTents(); buildDuneColors(); miniC = null; puffs.length = 0; me.eyeZ = null;
  }
  function tentH(B, qx, qy) {           // 0..1 (duvar yüksekliği 1): kenarlarda saçak, ortada direklerle yükselen dam
    let s = (qx - B.cx) / B.hx, t = (qy - B.cy) / B.hy, L = 2 * B.hx;
    if (!B.ax) { s = (qy - B.cy) / B.hy; t = (qx - B.cx) / B.hx; L = 2 * B.hy; }
    const along = (s + 1) * L / 2, ridge = 0.86 + 0.12 * Math.cos(2 * Math.PI * (along - 0.5));
    return EAVE + (ridge - EAVE) * Math.min(1, (1 - Math.abs(t)) * 1.15) * Math.min(1, (1 - Math.abs(s)) * L * 1.2);
  }
  const ROOF = [pack(58, 47, 41), pack(70, 57, 48), pack(40, 32, 28)];
  function roofPx(B, qx, qy, dd) {
    const t = B.ax ? (qy - B.cy) / B.hy : (qx - B.cx) / B.hx, w = B.ax ? qy : qx;
    const c = Math.abs(t) < 0.06 ? ROOF[2] : ROOF[((w * 5) | 0) & 1];
    return shadePx(c, t < 0 ? 1.18 : 0.78, Math.min(0.8, Math.pow(dd / 20, 1.3)), false);
  }
  const tz = new Float32Array(RW), ttop = new Float32Array(RW), tD = [0, 0], tS = [0, 0], tB = [null, null];

  // ============ YÜKSEKLİKLİ ARAZİ (Siper Hattı) ============
  // Sütun sütun, önden arkaya: her karenin zemini kendi yüksekliğinde, yükselen kenarlarda dikey yüz.
  // Ekranın alttan dolan kısmı (ylim) bir sonraki şeyi örter; sprite'lar bu örtme profiline göre kırpılır.
  const FOGT = new Float32Array(1024); for (let i = 0; i < 1024; i++) FOGT[i] = Math.min(0.8, Math.pow(i / 16 / 20, 1.3));
  const fogOf = (d) => FOGT[Math.min(1023, (d * 16) | 0)];
  const OCC = 24, occD = new Float32Array(RW * OCC), occY = new Float32Array(RW * OCC), occN = new Uint8Array(RW);
  const ylimAt = (x, d) => { let y = RH; const o = x * OCC; for (let i = 0, n = occN[x]; i < n && occD[o + i] <= d; i++) y = occY[o + i]; return y; };
  function renderTerrainH(cam, eyeZ, hor, dirX, dirY, plX, plY) {
    const FH = WLD.FH, FT = { S: T.duck, a: T.duck, F: T.plank, 1: T.duck, 2: T.floorRamp, c: T.crater, K: T.bagTop };
    for (let x = 0; x < RW; x++) {
      const cx = 2 * x / RW - 1, rdx = dirX + plX * cx, rdy = dirY + plY * cx;
      let mx = cam.x | 0, my = cam.y | 0;
      const ddx = Math.abs(1 / (rdx || 1e-9)), ddy = Math.abs(1 / (rdy || 1e-9));
      let sx, sy, tdx, tdy;
      if (rdx < 0) { sx = -1; tdx = (cam.x - mx) * ddx; } else { sx = 1; tdx = (mx + 1 - cam.x) * ddx; }
      if (rdy < 0) { sy = -1; tdy = (cam.y - my) * ddy; } else { sy = 1; tdy = (my + 1 - cam.y) * ddy; }
      let ylim = RH, curH = FH[my * N + mx], curC = GRID[my][mx], dPrev = 1e-3, side = 0, n = 0;
      zbuf[x] = 64; tz[x] = 1e9; ttop[x] = RH;
      for (let i = 0; i < 96 && ylim > 0; i++) {
        let dOut;
        if (tdx < tdy) { dOut = tdx; tdx += ddx; mx += sx; side = 0; } else { dOut = tdy; tdy += ddy; my += sy; side = 1; }
        // bu karenin zemini (gözün altındaysa görünür)
        if (curH < eyeZ - 1e-4) {
          const k = (eyeZ - curH) * RH, ya = Math.max(0, Math.ceil(hor + k / dOut)), yb = Math.min(ylim, Math.ceil(hor + k / dPrev));
          if (yb > ya) {
            const tex = FT[curC] || T.floorSand, kk = curH < -0.6 ? 0.8 : curH < -0.1 ? 0.9 : 1;
            for (let y = ya; y < yb; y++) {
              const rd = k / (y - hor), fx = cam.x + rdx * rd, fy = cam.y + rdy * rd;
              buf[y * RW + x] = shadePx(tex.d[(((fy - Math.floor(fy)) * 32) & 31) * 32 + (((fx - Math.floor(fx)) * 32) & 31)], kk, fogOf(rd), false);
            }
            ylim = ya;
          }
        }
        const c = mx < 0 || my < 0 || mx >= N || my >= N ? '#' : GRID[my][mx];
        let wx = side === 0 ? cam.y + dOut * rdy : cam.x + dOut * rdx; wx -= Math.floor(wx);
        let tx = (wx * 32) | 0; if ((side === 0 && rdx > 0) || (side === 1 && rdy < 0)) tx = 31 - tx;
        const unit = RH / dOut, fog = fogOf(dOut), kS = side ? 0.78 : 1;
        if (c === '#' || c === 'R' || c === 'D' || c === 'M' || c === 'T') {   // duvar: yer seviyesinde durur (boyu 1); altı toprak
          const wt = c === 'R' ? T.rock : T.sand, ya = Math.max(0, Math.ceil(hor + (eyeZ - 1) * unit)), yb = Math.min(ylim, Math.ceil(hor + (eyeZ - curH) * unit));
          for (let y = ya; y < yb; y++) {
            const z = eyeZ - (y - hor) / unit;
            buf[y * RW + x] = z >= 0 ? shadePx(wt.d[(((1 - z) * 32) & 31) * 32 + tx], kS, fog, false) : shadePx(T.revet.d[(clamp((-z / 0.9 * 32) | 0, 8, 31)) * 32 + tx], kS * 0.85, fog, false);
          }
          if (yb > ya) ylim = ya;
          zbuf[x] = dOut;
          if (n < OCC) { occD[x * OCC + n] = dOut; occY[x * OCC + n] = ylim; n++; }
          break;
        }
        const nh = FH[my * N + mx];
        if (nh > curH + 1e-4 && c === 'K') {   // kum torbası duvarı: üst kenar torbaların yuvarlağını izler
          const topH = nh - 0.07 * (1 - Math.sqrt(Math.sin(Math.PI * ((wx * 2) % 1)))), kH = nh;
          const ya = Math.max(0, Math.ceil(hor + (eyeZ - topH) * unit)), yb = Math.min(ylim, Math.ceil(hor + (eyeZ - curH) * unit));
          const txb = ((wx * 32) | 0) & 31;
          for (let y = ya; y < yb; y++) {
            const z = eyeZ - (y - hor) / unit;
            buf[y * RW + x] = z >= 0 ? shadePx(T.bagFace.d[clamp(((kH - z) / kH * 32) | 0, 0, 31) * 32 + txb], kS, fog, false)
              : shadePx(T.revet.d[clamp((-z / 0.9 * 32) | 0, 8, 31) * 32 + tx], kS * 0.85, fog, false);
          }
          if (yb > ya) ylim = ya;
        } else if (nh > curH + 1e-4) {   // yükselen kenar: siper duvarı / basamak yüzü / çukur kenarı
          const ya = Math.max(0, Math.ceil(hor + (eyeZ - nh) * unit)), yb = Math.min(ylim, Math.ceil(hor + (eyeZ - curH) * unit));
          const tex = c === 'F' ? T.plank : (c === 'c' || curC === 'c') ? T.crater : nh >= -0.05 ? T.revet : T.plank;
          for (let y = ya; y < yb; y++) {
            const z = eyeZ - (y - hor) / unit, ty = clamp(((nh - z) / 0.9 * 32) | 0, 0, 31);
            buf[y * RW + x] = shadePx(tex.d[ty * 32 + tx], kS * 0.9, fog, false);
          }
          if (yb > ya) ylim = ya;
        }
        if (n < OCC) { occD[x * OCC + n] = dOut; occY[x * OCC + n] = ylim; n++; }
        curH = nh; curC = c; dPrev = dOut;
        if (dOut > 48) break;
      }
      occN[x] = n;
    }
  }

  // ============ YUMUŞAK ARAZİ (Deneme Alanı): kum tepeleri sütun sütun yükseklik alanı olarak ============
  let DC = null, DCW = 0; const DCR = 8;
  function buildDuneColors() {
    if (!WLD.smooth) { DC = null; return; }
    DCW = WLD.N * DCR; DC = new Uint32Array(DCW * DCW);
    const f = WLD.floorAt, base = hex('#d6a05c'), sl = Math.hypot(-0.5, -0.35, 0.8), S0 = -0.5 / sl, S1 = -0.35 / sl, S2 = 0.8 / sl;
    for (let j = 0; j < DCW; j++) for (let i = 0; i < DCW; i++) {
      const qx = (i + 0.5) / DCR, qy = (j + 0.5) / DCR;
      const gx = (f(qx + 0.06, qy) - f(qx - 0.06, qy)) / 0.12, gy = (f(qx, qy + 0.06) - f(qx, qy - 0.06)) / 0.12, l = Math.hypot(gx, gy, 1);
      let k = 0.6 + 0.58 * Math.max(0, (-gx * S0 - gy * S1 + S2) / l);
      if (Math.sin((qx * 0.6 + qy) * 5 + Math.sin(qx * 0.8) * 2) > 0.82) k *= 0.93;          // rüzgâr dalgacığı
      k *= 0.965 + 0.07 * (((i * 73856093) ^ (j * 19349663)) % 97) / 97;                      // kum taneciği
      DC[j * DCW + i] = pack(Math.min(255, base[0] * k) | 0, Math.min(255, base[1] * k) | 0, Math.min(255, base[2] * k) | 0);
    }
  }
  const OB = 48, obD = new Float32Array(OB), occB = new Float32Array(RW * OB);   // örtme: sütun başına uzaklık kutuları
  for (let k = 0; k < OB; k++) obD[k] = 0.25 * Math.pow(1.12, k);
  const ylimB = (x, d) => { let k = 0; while (k < OB - 1 && obD[k + 1] <= d) k++; return d < obD[0] ? RH : occB[x * OB + k]; };
  function renderSmooth(cam, eyeZ, hor, dirX, dirY, plX, plY) {
    const f = WLD.floorAt;
    for (let x = 0; x < RW; x++) {
      const cx = 2 * x / RW - 1, rdx = dirX + plX * cx, rdy = dirY + plY * cx;
      let ylim = RH, d = 0.06, b = 0;
      while (d < 46 && ylim > 0) {
        const qx = cam.x + rdx * d, qy = cam.y + rdy * d;
        while (b < OB && obD[b] <= d) occB[x * OB + b++] = ylim;
        const yy = hor + (eyeZ - f(qx, qy)) * RH / d;
        if (yy < ylim) {
          const ya = Math.max(0, Math.ceil(yy));
          if (ya < ylim) {
            const col = shadePx(DC[clamp((qy * DCR) | 0, 0, DCW - 1) * DCW + clamp((qx * DCR) | 0, 0, DCW - 1)], 1, fogOf(d), false);
            for (let y = ya; y < ylim; y++) buf[y * RW + x] = col;
            ylim = ya;
          }
        }
        d += 0.015 + d * 0.012;
      }
      while (b < OB) occB[x * OB + b++] = ylim;
      zbuf[x] = 64; tz[x] = 1e9; ttop[x] = RH;
    }
  }

  function shadePx(c, k, fogF, under) {
    let r = c & 255, g = (c >> 8) & 255, b = (c >> 16) & 255;
    if (under) { r = r * k; g = g * k * 0.92; b = b * k * 0.8; }
    else { r = r * k + (HAZE[0] - r * k) * fogF; g = g * k + (HAZE[1] - g * k) * fogF; b = b * k + (HAZE[2] - b * k) * fogF; }
    return pack(r | 0, g | 0, b | 0);
  }
  const visible = [];
  function render(now) {
    const inGame = !!myId && phase !== 'lobby';
    const cam = inGame ? camera() : { x: 16 + Math.cos(now / 9000) * 9, y: 16 + Math.sin(now / 9000) * 9, a: now / 9000 + Math.PI * 0.75, spec: null };
    const camCell = WLD.cell(cam.x, cam.y);
    const dirX = Math.cos(cam.a), dirY = Math.sin(cam.a), plX = -dirY * PLANE, plY = dirX * PLANE;
    const bobY = cam === null ? 0 : (me.moving && !cam.spec ? Math.abs(Math.sin(me.bob)) * (me.running ? 3 : 2) : 0);
    const dip = camCell === 'r' ? -4 : 0;
    const hor = (RH / 2 + bobY + dip + (shake > 0.3 ? (Math.random() - 0.5) * shake : 0)) | 0;
    // gökyüzü
    for (let x = 0; x < RW; x++) {
      const ra = cam.a + Math.atan((2 * x / RW - 1) * PLANE);
      const sx = ((((ra / (2 * Math.PI)) % 1) + 1) % 1 * SKY_W) | 0;
      for (let y = 0; y <= hor && y < RH; y++) { const sy = clamp(y + SKY_HOR - hor, 0, SKY_H - 1); buf[y * RW + x] = SKY.d[sy * SKY_W + sx]; }
    }
    const eyeZ = cam.z != null ? cam.z : 0.5;
    if (WLD.smooth) renderSmooth(cam, eyeZ, hor, dirX, dirY, plX, plY);
    else if (WLD.heights) renderTerrainH(cam, eyeZ, hor, dirX, dirY, plX, plY);
    else {
    // zemin + tavan
    const rx0 = dirX - plX, ry0 = dirY - plY, rx1 = dirX + plX, ry1 = dirY + plY;
    for (let y = hor + 1; y < RH; y++) {
      const rd = (0.5 * RH) / (y - hor);
      let fx = cam.x + rd * rx0, fy = cam.y + rd * ry0;
      const stx = rd * (rx1 - rx0) / RW, sty = rd * (ry1 - ry0) / RW;
      const fog = Math.min(0.8, Math.pow(rd / 20, 1.3)), uk = Math.max(0.12, 0.9 - rd * 0.1);
      const cy = 2 * hor - y;
      for (let x = 0; x < RW; x++, fx += stx, fy += sty) {
        const ix = fx | 0, iy = fy | 0;
        const c = ix >= 0 && iy >= 0 && ix < N && iy < N ? GRID[iy][ix] : '#';
        const tx = ((fx - ix) * 32) & 31, ty = ((fy - iy) * 32) & 31;
        if (c === 'u') {
          buf[y * RW + x] = shadePx(T.floorEarth.d[ty * 32 + tx], uk, 0, true);
          if (cy >= 0) buf[cy * RW + x] = shadePx(T.ceil.d[ty * 32 + tx], uk * 0.9, 0, true);
        } else buf[y * RW + x] = shadePx((c === 'r' ? T.floorRamp : T.floorSand).d[ty * 32 + tx], 1, fog, false);
      }
    }
    // duvarlar
    for (let x = 0; x < RW; x++) {
      const cx = 2 * x / RW - 1, rdx = dirX + plX * cx, rdy = dirY + plY * cx;
      let mx = cam.x | 0, my = cam.y | 0;
      const ddx = Math.abs(1 / (rdx || 1e-9)), ddy = Math.abs(1 / (rdy || 1e-9));
      let sx, sy, tdx, tdy;
      if (rdx < 0) { sx = -1; tdx = (cam.x - mx) * ddx; } else { sx = 1; tdx = (mx + 1 - cam.x) * ddx; }
      if (rdy < 0) { sy = -1; tdy = (cam.y - my) * ddy; } else { sy = 1; tdy = (my + 1 - cam.y) * ddy; }
      let side = 0, c = '.', from = camCell, hit = false, nT = 0;
      for (let i = 0; i < 64; i++) {
        from = mx >= 0 && my >= 0 && mx < N && my < N ? GRID[my][mx] : '#';
        if (tdx < tdy) { tdx += ddx; mx += sx; side = 0; } else { tdy += ddy; my += sy; side = 1; }
        c = mx >= 0 && my >= 0 && mx < N && my < N ? GRID[my][mx] : '#';
        if (c === 'T') {   // çadır alçak: arkası görünür, ışın devam eder
          const B = TBK[my][mx];
          if (nT < 2 && (nT === 0 || tB[nT - 1] !== B)) { tD[nT] = side === 0 ? tdx - ddx : tdy - ddy; tS[nT] = side; tB[nT] = B; nT++; }
          continue;
        }
        if (c === '#' || c === 'D' || c === 'R' || c === 'M') { hit = true; break; }
      }
      const pd = hit ? (side === 0 ? tdx - ddx : tdy - ddy) : 64;
      zbuf[x] = pd; tz[x] = 1e9; ttop[x] = RH;
      if (hit) {
        let wx = side === 0 ? cam.y + pd * rdy : cam.x + pd * rdx; wx -= Math.floor(wx);
        let tx = (wx * 32) | 0; if ((side === 0 && rdx > 0) || (side === 1 && rdy < 0)) tx = 31 - tx;
        const under = c === 'M' && from === 'u';
        const tex = c === 'R' ? T.rock : c === 'M' ? (under ? T.earth : T.mound) : T.sand;
        const lh = RH / pd, top = hor - lh / 2, y0 = Math.max(0, top | 0), y1 = Math.min(RH, (hor + lh / 2) | 0);
        const k = (side ? 0.78 : 1) * (under ? Math.max(0.12, 0.9 - pd * 0.1) : 1), fog = under ? 0 : Math.min(0.8, Math.pow(pd / 20, 1.3));
        for (let y = y0; y < y1; y++) { const ty = (((y - top) / lh) * 32) & 31; buf[y * RW + x] = shadePx(tex.d[ty * 32 + tx], k, fog, under); }
      }
      for (let n = nT - 1; n >= 0; n--) {
        const B = tB[n], d0 = tD[n], sd = tS[n];
        // yan perde: zeminden saçağa
        const ex = cam.x + rdx * d0, ey = cam.y + rdy * d0, fog0 = Math.min(0.8, Math.pow(d0 / 20, 1.3));
        let wx = sd === 0 ? ey : ex; wx -= Math.floor(wx);
        let tx = (wx * 32) | 0; if ((sd === 0 && rdx > 0) || (sd === 1 && rdy < 0)) tx = 31 - tx;
        const unit = RH / d0, yb = hor + 0.5 * unit, ye = yb - EAVE * unit;
        for (let y = Math.max(0, Math.ceil(ye)), yEnd = Math.min(RH, Math.ceil(yb)); y < yEnd; y++) {
          const ty = clamp(((yb - y) / (EAVE * unit) * 32) | 0, 0, 31);
          buf[y * RW + x] = shadePx(T.tentSide.d[(31 - ty) * 32 + tx], sd ? 0.72 : 0.92, fog0, false);
        }
        // dam: çadırın içinden yürüyerek önden arkaya, görünür en üst sınırı yükselterek
        let topY = ye; const stp = 0.025;
        for (let dd = d0 + stp, lim = d0 + 4; dd < lim; dd += stp) {
          const qx = cam.x + rdx * dd, qy = cam.y + rdy * dd;
          if (qx < B.x0 || qx >= B.x1 || qy < B.y0 || qy >= B.y1) break;
          const yy = hor + (0.5 - tentH(B, qx, qy)) * RH / dd;
          if (yy < topY) {
            const col = roofPx(B, qx, qy, dd);
            for (let y = Math.max(0, Math.ceil(yy)), yEnd = Math.min(RH, Math.ceil(topY)); y < yEnd; y++) buf[y * RW + x] = col;
            topY = yy;
          }
        }
        if (n === 0) { tz[x] = d0; ttop[x] = Math.max(0, Math.ceil(topY)); }
      }
    }
    }
    // sprite'lar
    const sprites = [];
    for (const d of DECOR) sprites.push({ x: d.x, y: d.y, t: DEC[d.k].t, h: DEC[d.k].h, glow: DEC[d.k].glow });
    WLD.MGS.forEach((m, i) => { if (!(me.mount === i && me.alive && !cam.spec)) sprites.push({ x: m.x, y: m.y, t: DEC.maxim.t, h: DEC.maxim.h }); });
    visible.length = 0;
    if (inGame) {
      for (const p of players.values()) {
        if (!p.inRound) continue;
        const isMe = p.id === myId; if (isMe && (me.alive || !cam.spec)) continue;
        if (cam.spec === p) continue;
        const px = isMe ? me.x : p.rx, py = isMe ? me.y : p.ry, pa = isMe ? me.a : p.ra;
        const fx = Math.cos(pa), fy = Math.sin(pa), tcx = cam.x - px, tcy = cam.y - py, tl = Math.hypot(tcx, tcy) || 1;
        const facing = (fx * tcx + fy * tcy) / tl;
        const dir = facing > 0.7 ? 'front' : facing < -0.7 ? 'back' : 'side';
        const flip = dir === 'side' && (fx * plX + fy * plY) < 0;
        let fr = 'idle';
        if (!p.alive) fr = 'dead'; else if (now - p.atkT < 180) fr = 'atk'; else if (p.mv) fr = Math.floor(now / 160) % 2 ? 'walk1' : 'walk2';
        sprites.push({ x: px, y: py, t: doll(lookOf(p), p.w, dir, fr), h: 0.82, flip, p });
      }
      for (const f of puffs) sprites.push({ x: f.x, y: f.y, t: PUFF[f.k], h: 0.16, z: f.z, glow: true });
    }
    const invDet = 1 / (plX * dirY - dirX * plY);
    for (const s of sprites) { const sx = s.x - cam.x, sy = s.y - cam.y; s.tx = invDet * (dirY * sx - dirX * sy); s.ty = invDet * (-plY * sx + plX * sy); }
    sprites.sort((a, b) => b.ty - a.ty);
    for (const s of sprites) {
      if (s.ty <= 0.15) continue;
      const scx = (RW / 2) * (1 + s.tx / s.ty / PLANE);
      const sh = (RH * s.h) / s.ty, sw = sh * s.t.w / s.t.h;
      const bottom = hor + (eyeZ - (WLD.heights ? WLD.floorAt(s.x, s.y) : 0) - (s.z || 0)) * RH / s.ty, top = bottom - sh;
      const x0 = Math.max(0, (scx - sw / 2) | 0), x1 = Math.min(RW, (scx + sw / 2) | 0);
      const y0 = Math.max(0, top | 0), y1 = Math.min(RH, bottom | 0);
      const under = WLD.cell(s.x, s.y) === 'u';
      const k = s.glow ? 1 : under ? Math.max(0.15, 0.95 - s.ty * 0.1) : 1, fog = s.glow || under ? 0 : Math.min(0.75, Math.pow(s.ty / 20, 1.3));
      let seen = false;
      for (let x = x0; x < x1; x++) {
        if (s.ty >= zbuf[x]) continue;
        const yLim = WLD.smooth ? Math.min(y1, ylimB(x, s.ty)) : WLD.heights ? Math.min(y1, ylimAt(x, s.ty)) : s.ty > tz[x] ? Math.min(y1, ttop[x]) : y1;
        if (yLim <= y0) continue;
        seen = true;
        let tx = (((x - (scx - sw / 2)) / sw) * s.t.w) | 0; if (s.flip) tx = s.t.w - 1 - tx;
        for (let y = y0; y < yLim; y++) {
          const ty = (((y - top) / sh) * s.t.h) | 0, c = s.t.d[ty * s.t.w + tx];
          if ((c >>> 24) > 128) buf[y * RW + x] = shadePx(c, k, fog, under && !s.glow);
        }
      }
      if (s.p && seen && s.p.alive && s.ty < 16) visible.push({ p: s.p, x: scx, y: top, d: s.ty });
    }
    vctx.putImageData(img, 0, 0);
    if (inGame && me.alive) drawWeapon(now);
    if (hurt > 0) { vctx.fillStyle = 'rgba(180,20,20,' + (hurt * 0.3).toFixed(2) + ')'; vctx.fillRect(0, 0, RW, RH); }
    drawUI(now, inGame, cam);
  }

  // Birinci şahıs silah: 3B modelden çizilmiş piksel sprite'lar (karakter başına bir şerit, yarım çözünürlük, kenarlarda pay)
  const FP = { W: 180, H: 110, M: 10, idx: { tabanca: 0, tufek: 1, makineli: 2, tekatim: 3, kilic: 4, mitralyoz: 7 },
    muzzle: { A: { tabanca: [96.3, 57.0], tufek: [94.2, 58.9], makineli: [93.6, 60.9], tekatim: [93.0, 57.4], mitralyoz: [89.6, 64.9] },
              B: { tabanca: [95.8, 56.5], tufek: [94.1, 58.8], makineli: [94.4, 57.6], tekatim: [92.9, 57.4], mitralyoz: [89.6, 64.9] } },
    img: {} };
  for (const k of ['lawrence', 'bedeviA', 'kuscubasi', 'bedeviB']) { const im = new Image(); im.src = 'fp/fp_' + k + '.png?v=3'; FP.img[k] = im; }
  function drawWeaponSprite(p, now) {
    const im = FP.img[lookOf(p)]; if (!im || !im.complete || !im.naturalWidth) return false;
    const w = me.mount != null ? 'mitralyoz' : p.w, team = p.team === 'B' ? 'B' : 'A', g = vctx, t = now - me.atkT;
    const bx = me.moving ? Math.sin(me.bob) * 4 : 0, by = me.moving ? Math.abs(Math.cos(me.bob)) * 4 : 0;
    let fi = FP.idx[w] != null ? FP.idx[w] : 0, dx = 0, dy = 0, flash = 0;
    if (w === 'kilic') {
      if (t < 70) fi = 5; else if (t < 190) fi = 6; else if (t < 320) dy = 34 * (1 - (t - 190) / 130);
    } else if (w === 'makineli' || w === 'mitralyoz') {
      if (t < 90) { dy = 3 * (1 - t / 90) + Math.random() * 2; dx = (Math.random() - 0.5) * 2; }
      flash = t < 55 ? 7 : 0;
    } else if (w === 'tufek') {
      const cyc = t > 300 && t < 900 ? Math.sin((t - 300) / 600 * Math.PI) : 0;
      dy = (t < 120 ? 10 * (1 - t / 120) : 0) + cyc * 16; dx = cyc * 6; flash = t < 70 ? 9 : 0;
    } else if (w === 'tekatim') {
      const lev = t > 500 && t < 1700 ? Math.sin((t - 500) / 1200 * Math.PI) : 0;
      dy = (t < 140 ? 12 * (1 - t / 140) : 0) + lev * 20; dx = lev * 8; flash = t < 80 ? 11 : 0;
    } else {
      dy = t < 110 ? 8 * (1 - t / 110) : 0; flash = t < 70 ? 7 : 0;
    }
    const ox = Math.round(bx + dx) - FP.M * 2, oy = Math.round(by + dy) - FP.M * 2;
    g.imageSmoothingEnabled = false;
    g.drawImage(im, fi * FP.W, 0, FP.W, FP.H, ox, oy, FP.W * 2, FP.H * 2);
    if (flash) {
      const m = FP.muzzle[team][w] || [95, 57], fx = ox + m[0] * 2, fy = oy + m[1] * 2 - 2;
      g.fillStyle = '#ffb840'; g.beginPath(); g.arc(fx, fy, flash + 2, 0, 7); g.fill();
      g.fillStyle = '#fff3a0'; g.beginPath(); g.arc(fx, fy, flash, 0, 7); g.fill();
      g.fillStyle = '#ffffff'; g.beginPath(); g.arc(fx, fy, flash * 0.45, 0, 7); g.fill();
    }
    if (w === 'kilic' && t > 40 && t < 220) {   // savurma izi
      const k = (t - 40) / 180; g.strokeStyle = 'rgba(255,255,255,' + (0.5 * (1 - k)).toFixed(2) + ')'; g.lineWidth = 3;
      g.beginPath(); g.arc(150, 190, 120, -1.25, -1.25 - 1.5 * Math.min(1, k * 1.6), true); g.stroke();
    }
    return true;
  }
  function drawWeapon(now) {
    const p = myP(); if (!p) return;
    if (drawWeaponSprite(p, now)) return;
    const w = p.w, side = p.team === 'B' ? 1 : 0, L = LOOKS[lookOf(p)];
    const g = vctx, t = now - me.atkT;
    const bx = me.moving ? Math.sin(me.bob) * 4 : 0, by = me.moving ? Math.abs(Math.cos(me.bob)) * 4 : 0;
    const sleeve = L.officer ? L.robe : L.cloak, skin = L.skin;
    const P2 = (pts, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (const q of pts.slice(1)) g.lineTo(q[0], q[1]); g.closePath(); g.fill(); };
    g.save(); g.translate(Math.round(bx), Math.round(by));
    if (w === 'makineli') {
      const rec = t < 90 ? 4 * (1 - t / 90) + Math.random() * 2 : 0;
      g.translate((Math.random() - 0.5) * (t < 90 ? 2 : 0), rec);
      P2([[196, 180], [246, 180], [204, 122], [182, 122]], '#4a3a2a');
      if (side === 0) { // Lewis: kalın soğutma kılıfı + üstte düz tambur şarjör
        P2([[180, 124], [204, 124], [184, 86], [172, 86]], '#3a3a42'); g.fillStyle = '#2a2a30'; for (let i = 0; i < 5; i++) g.fillRect(176 + i * 2, 92 + i * 6, 18 - i * 2, 1);
        g.fillStyle = '#2e2e36'; g.beginPath(); g.ellipse(190, 116, 16, 5, 0, 0, 7); g.fill(); g.fillStyle = '#55555f'; g.beginPath(); g.ellipse(190, 115, 10, 3, 0, 0, 7); g.fill();
        g.fillStyle = '#2a2a30'; g.fillRect(175, 80, 5, 7);
      } else { // MG 08/15: delikli su ceketi
        P2([[178, 124], [204, 124], [188, 84], [174, 84]], '#4a4a3e'); g.fillStyle = '#1e1e1a'; for (let i = 0; i < 5; i++) g.fillRect(183 + i, 92 + i * 6, 3, 3);
        g.fillStyle = '#2a2a30'; g.fillRect(177, 76, 6, 9); g.fillStyle = '#3a3a30'; g.fillRect(200, 140, 10, 16);
      }
      P2([[140, 180], [170, 180], [192, 128], [178, 122]], sleeve); g.fillStyle = skin; g.fillRect(176, 120, 16, 10);
      P2([[228, 180], [262, 180], [222, 150], [208, 152]], sleeve); g.fillStyle = skin; g.fillRect(206, 144, 14, 10);
      if (t < 60) { g.fillStyle = '#fff3a0'; g.beginPath(); g.arc(179, 72, 8, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(179, 72, 3, 0, 7); g.fill(); }
    } else if (w === 'tekatim') {
      const rec = t < 140 ? 12 * (1 - t / 140) : 0, lev = t > 500 && t < 1700 ? Math.sin((t - 500) / 1200 * Math.PI) : 0;
      g.translate(0, rec);
      P2([[202, 180], [240, 180], [202, 122], [188, 122]], '#7a4422'); P2([[208, 180], [216, 180], [196, 124], [192, 124]], '#9a5c30');
      g.fillStyle = '#5a5a64'; g.fillRect(186, 116, 16, 9);
      P2([[188, 122], [200, 122], [184, 104], [178, 104]], '#7a4422');
      P2([[178, 104], [184, 104], [174, 78], [171, 78]], '#3a3a42'); g.fillStyle = '#2a2a30'; g.fillRect(170, 74, 3, 5);
      g.save(); g.translate(204, 128); g.rotate(lev * 0.9); g.fillStyle = '#4a4a52'; g.fillRect(-2, 0, 4, 18); g.restore(); // Martini manivelası
      P2([[140, 180], [170, 180], [190, 116], [176, 110]], sleeve); P2([[174, 108], [192, 114], [190, 124], [172, 118]], skin);
      P2([[226, 180], [262, 180], [218, 146], [206, 148]], sleeve); g.fillStyle = skin; g.fillRect(204, 140, 14, 10);
      if (t < 80) { g.fillStyle = '#fff3a0'; g.beginPath(); g.arc(172, 70, 11, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(172, 70, 5, 0, 7); g.fill(); }
    } else if (w === 'tufek') {
      const rec = t < 120 ? 10 * (1 - t / 120) : 0, cyc = t > 300 && t < 900 ? Math.sin((t - 300) / 600 * Math.PI) : 0;
      g.translate(0, rec);
      P2([[200, 180], [238, 180], [200, 120], [186, 120]], '#6a3e1e'); P2([[206, 180], [214, 180], [194, 122], [190, 122]], '#8a5430');
      g.fillStyle = '#3a3a42'; g.fillRect(185, 116, 15, 9); g.fillStyle = '#5a5a64'; g.fillRect(187, 113, 4, 4);
      if (side === 0) { P2([[186, 120], [200, 120], [182, 96], [175, 96]], '#7a4a24'); P2([[175, 96], [182, 96], [179, 88], [176, 88]], '#3a3a42'); g.fillStyle = '#2a2a30'; g.fillRect(176, 84, 3, 4); }
      else { P2([[186, 120], [200, 120], [188, 106], [180, 106]], '#7a4a24'); P2([[180, 106], [187, 106], [178, 82], [175, 82]], '#3a3a42'); g.fillStyle = '#2a2a30'; g.fillRect(175, 78, 3, 4); }
      g.fillStyle = '#9aa0aa'; g.fillRect(200 + cyc * 8, 122 - cyc * 6, 7, 3); g.fillStyle = '#c8ccd4'; g.fillRect(206 + cyc * 8, 121 - cyc * 6, 3, 4);
      P2([[140, 180], [170, 180], [190, 116], [176, 110]], sleeve); P2([[174, 108], [192, 114], [190, 124], [172, 118]], skin);
      P2([[226, 180], [262, 180], [218 + cyc * 8, 140 - cyc * 6], [204 + cyc * 8, 142 - cyc * 6]], sleeve); g.fillStyle = skin; g.fillRect(202 + cyc * 8, 132 - cyc * 6, 14, 10);
      if (t < 70) { const fx = side ? 176 : 177, fy = side ? 74 : 80; g.fillStyle = '#fff3a0'; g.beginPath(); g.arc(fx, fy, 9, 0, 7); g.fill(); g.fillStyle = '#ffffff'; g.beginPath(); g.arc(fx, fy, 4, 0, 7); g.fill(); }
    } else if (w === 'tabanca') {
      const rec = t < 110 ? 8 * (1 - t / 110) : 0;
      g.translate(0, rec);
      P2([[160, 180], [196, 180], [196, 150], [168, 148]], sleeve);
      g.fillStyle = skin; g.fillRect(170, 140, 22, 14);
      if (side === 0) { g.fillStyle = '#3a3a42'; g.fillRect(174, 116, 10, 26); g.fillStyle = '#4c4c56'; g.fillRect(171, 126, 16, 10); g.fillStyle = '#2a2a30'; g.fillRect(177, 104, 4, 14); g.fillStyle = '#5a3a1e'; g.fillRect(175, 140, 8, 6); }
      else { g.fillStyle = '#3a3a42'; g.fillRect(174, 120, 10, 22); g.fillStyle = '#2a2a30'; g.fillRect(172, 126, 14, 10); g.fillRect(177, 96, 4, 26); g.fillStyle = '#6a3e1e'; g.fillRect(174, 140, 10, 10); }
      if (t < 70) { const fy = side ? 92 : 100; g.fillStyle = '#fff3a0'; g.beginPath(); g.arc(179, fy, 7, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(179, fy, 3, 0, 7); g.fill(); }
    } else {
      const sw = t < 260 ? t / 260 : 1, ang = t < 260 ? 0.35 - sw * 1.9 : 0.35;
      g.translate(226, 176); g.rotate(ang);
      const curve = side ? 14 : 8;
      P2([[-4, 0], [4, 0], [6 - curve * 0.2, -60], [2 - curve, -108], [-2 - curve * 1.1, -112], [-4 - curve * 0.3, -60]], '#d4d8e0');
      P2([[2, 0], [4, 0], [6 - curve * 0.2, -60], [2 - curve, -108], [0 - curve, -106], [3 - curve * 0.2, -60]], '#f4f6fa');
      if (side) P2([[2 - curve, -96], [6 - curve, -100], [2 - curve, -110]], '#d4d8e0');
      g.fillStyle = '#c99a2e'; g.fillRect(-12, -2, 24, 4); g.fillStyle = '#5a3a1e'; g.fillRect(-4, 2, 8, 16);
      g.rotate(-ang); g.translate(-226, -176);
      P2([[210, 180], [246, 180], [234, 166], [214, 168]], sleeve); g.fillStyle = skin; g.fillRect(216, 166, 16, 10);
      if (t < 200) { g.strokeStyle = 'rgba(255,255,255,' + (0.6 * (1 - t / 200)).toFixed(2) + ')'; g.lineWidth = 3; g.beginPath(); g.arc(226, 176, 100, -1.9, -1.9 + sw * 1.6); g.stroke(); }
    }
    g.restore();
  }

  // ============ ARAYÜZ ============
  let scale = 1, offX = 0, offY = 0, dpr = 1;
  let miniC = null;
  function minimapBase() {
    const c = document.createElement('canvas'); c.width = N; c.height = N; const g = c.getContext('2d');
    const col = { '#': '#a8783e', D: '#c9925a', R: '#7a5c46', T: '#2f2622', M: '#9a7040', u: '#4a3020', r: '#b08850', '.': '#e0b070', S: '#5a4430', F: '#7e6242', 1: '#8a6a48', 2: '#a07a52', c: '#c8955a', K: '#b49c6c' };
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { g.fillStyle = col[GRID[y][x]] || '#e0b070'; g.fillRect(x, y, 1, 1); }
    return c;
  }
  function txt(s, x, y, size, color, align = 'center') {
    const g = uctx; g.font = '700 ' + Math.round(size) + "px 'Pixelify Sans', ui-monospace, monospace"; g.textAlign = align; g.textBaseline = 'middle';
    g.lineWidth = Math.max(2, size / 5); g.strokeStyle = '#1a120c'; g.lineJoin = 'round'; g.strokeText(s, x, y); g.fillStyle = color; g.fillText(s, x, y);
  }
  // Kim kimi vurdu: sağ üstte, düğmelerin hemen altında
  function drawFeed(fs) {
    const g = uctx, hb = $('hud').getBoundingClientRect();
    let y = Math.max(46 * dpr, (hb.bottom - offY + 8) * dpr) + fs * 0.5;
    const size = fs * 0.8, right = ui.width - 10 * dpr;
    g.font = '700 ' + Math.round(size) + "px 'Pixelify Sans', ui-monospace, monospace";
    for (const f of feed) {
      if (f.text) { txt(f.text, right, y, size, f.color, 'right'); y += size * 1.35; continue; }
      const parts = [[f.k, f.kc], [' ⚔ ', '#f6e7c8'], [f.v, f.vc], [f.w ? '  ' + f.w : '', '#d9b98a']];
      let x = right;
      for (const [t] of parts) if (t) x -= g.measureText(t).width;
      g.fillStyle = 'rgba(26,18,12,.45)'; g.fillRect(x - 6 * dpr, y - size * 0.65, right - x + 12 * dpr, size * 1.3);
      x = right; for (let i = parts.length - 1; i >= 0; i--) { const [t, c] = parts[i]; if (!t) continue; txt(t, x, y, size, c, 'right'); x -= g.measureText(t).width; }
      y += size * 1.35;
    }
  }
  function drawUI(now, inGame, cam) {
    const g = uctx, s = scale * dpr; g.clearRect(0, 0, ui.width, ui.height);
    if (!inGame) return;
    const fs = Math.max(11 * dpr, 5.5 * s), cx = ui.width / 2, cy = ui.height / 2;
    for (const v of visible) { txt(v.p.nick, v.x * s, (v.y - 2) * s, fs * 0.75, TEAMS[v.p.team].color); }
    if (me.alive && now - hitT < 220) { g.strokeStyle = '#ff4a3a'; g.lineWidth = 2 * dpr; const r = 6 * s / 2; g.beginPath(); g.moveTo(cx - r, cy - r); g.lineTo(cx + r, cy + r); g.moveTo(cx + r, cy - r); g.lineTo(cx - r, cy + r); g.stroke(); }
    else if (me.alive) { g.strokeStyle = 'rgba(255,248,220,.85)'; g.lineWidth = Math.max(1, dpr); const r = 4 * s / 2; g.beginPath(); g.moveTo(cx - r * 2, cy); g.lineTo(cx - r, cy); g.moveTo(cx + r, cy); g.lineTo(cx + r * 2, cy); g.moveTo(cx, cy - r * 2); g.lineTo(cx, cy - r); g.moveTo(cx, cy + r); g.lineTo(cx, cy + r * 2); g.stroke(); }
    // can + silah
    const mp = myP();
    if (mp && me.inRound) {
      const bw = 60 * s, bh = 5 * s, bx = 8 * dpr, by = ui.height - bh - 26 * dpr;
      g.fillStyle = '#1a120c'; g.fillRect(bx - 2 * dpr, by - 2 * dpr, bw + 4 * dpr, bh + 4 * dpr); g.fillStyle = '#4a2a1a'; g.fillRect(bx, by, bw, bh);
      g.fillStyle = me.hp > 35 ? '#6ad06a' : '#ff5a4e'; g.fillRect(bx, by, bw * clamp(me.hp, 0, 100) / 100, bh);
      const W = WEAPONS[mp.w]; txt(W.models[mp.team === 'B' ? 1 : 0] + ' · ' + CHARS[mp.ch].name, bx, by - fs * 0.8, fs * 0.85, '#f6e7c8', 'left');
    }
    // skor + süre
    const mm = Math.floor(roundLeft / 60000), ss = Math.floor((roundLeft % 60000) / 1000);
    txt(TEAMS.A.name + ' ' + score.A, cx - fs * 1.2, 12 * dpr + fs * 0.4, fs * 0.9, TEAMS.A.color, 'right');
    txt(score.B + ' ' + TEAMS.B.name, cx + fs * 1.2, 12 * dpr + fs * 0.4, fs * 0.9, TEAMS.B.color, 'left');
    txt('–', cx, 12 * dpr + fs * 0.4, fs * 0.9, '#f6e7c8');
    if (phase === 'playing') txt(mm + ':' + String(ss).padStart(2, '0'), cx, 12 * dpr + fs * 1.5, fs * 0.8, '#f6e7c8');
    const alive = (t) => [...players.values()].filter((p) => p.team === t && p.alive && p.inRound).length;
    txt('●'.repeat(alive('A')), cx - fs * 1.2, 12 * dpr + fs * 2.5, fs * 0.6, TEAMS.A.color, 'right');
    txt('●'.repeat(alive('B')), cx + fs * 1.2, 12 * dpr + fs * 2.5, fs * 0.6, TEAMS.B.color, 'left');
    // küçük harita (sadece takım arkadaşları)
    if (!miniC) miniC = minimapBase();
    const ms = Math.round(Math.min(ui.width, ui.height) * 0.22), mx = 8 * dpr, my = 8 * dpr, k = ms / N;
    g.globalAlpha = 0.85; g.imageSmoothingEnabled = false; g.drawImage(miniC, mx, my, ms, ms); g.globalAlpha = 1;
    for (const p of players.values()) {
      if (!p.inRound || !p.alive || !mp || p.team !== mp.team) continue;
      const px = p.id === myId ? me.x : p.rx, py = p.id === myId ? me.y : p.ry;
      g.fillStyle = p.id === myId ? '#ffffff' : TEAMS[p.team].color; g.fillRect(mx + px * k - 2 * dpr, my + py * k - 2 * dpr, 4 * dpr, 4 * dpr);
    }
    if (me.alive) { g.strokeStyle = '#fff'; g.lineWidth = dpr; g.beginPath(); g.moveTo(mx + me.x * k, my + me.y * k); g.lineTo(mx + (me.x + Math.cos(me.a) * 2) * k, my + (me.y + Math.sin(me.a) * 2) * k); g.stroke(); }
    feed = feed.filter((f) => f.until > now);
    drawFeed(fs);
    const my2 = ui.height * 0.36;
    if (phase === 'countdown') { txt('TUR ' + round, cx, my2 - fs * 2, fs * 1.6, '#f3c76b'); txt(String(Math.max(1, Math.ceil(phaseLeft / 1000))), cx, my2 + fs * 0.5, fs * 3.6, '#f6e7c8'); }
    else if (now < fightUntil) txt('SALDIR!', cx, my2, fs * 3, '#e0523e');
    if (cam.spec) txt('İzleniyor: ' + cam.spec.nick, cx, ui.height - 30 * dpr, fs * 0.9, TEAMS[cam.spec.team].color);
    if (msg && msg.until > now) { const size = msg.big ? fs * 2.8 : fs * 2.1; txt(msg.text, cx, my2, size, msg.color); if (msg.sub) txt(msg.sub, cx, my2 + size, fs, '#f6e7c8'); }
    if (isTouch) {
      const L = stick.L;
      if (L) {
        const dx = L.x - L.x0, dy = L.y - L.y0, run = Math.hypot(dx, dy) > STICK_R * 1.05 && -dy > Math.abs(dx) * 0.6;
        g.strokeStyle = run ? 'rgba(243,199,107,.9)' : 'rgba(246,231,200,.5)'; g.lineWidth = 3 * dpr;
        g.beginPath(); g.arc((L.x0 - offX) * dpr, (L.y0 - offY) * dpr, STICK_R * dpr, 0, 7); g.stroke();
        g.fillStyle = run ? 'rgba(243,199,107,.7)' : 'rgba(246,231,200,.45)'; g.beginPath(); g.arc((L.x - offX) * dpr, (L.y - offY) * dpr, 22 * dpr, 0, 7); g.fill();
        if (run) txt('KOŞ', (L.x0 - offX) * dpr, (L.y0 - offY - STICK_R - 12) * dpr, fs * 0.8, '#f3c76b');
      }
      if (phase === 'countdown' && round === 1) txt('Sol: yürü (sonuna kadar it = koş) · Kaydır: dön · Sağ yarıya dokun: ateş', cx, ui.height * 0.85, fs * 0.8, '#f6e7c8');
    } else if (document.pointerLockElement !== view && me.alive) txt('Fareyle nişan için ekrana tıkla', cx, ui.height * 0.85, fs * 0.8, '#f6e7c8');
  }

  // Telefonda gezinme çubuğu (geri/ana ekran/son uygulamalar) kısa süre açılınca pencere biraz daralır;
  // aynı yönde küçük daralmalarda en büyük boyutu koru (çubuk oyunun kenarını örter, oyun küçülmez).
  let keepW = 0, keepH = 0;
  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    let vw = innerWidth, vh = innerHeight;
    if (isTouch) {
      const land = vw > vh, kland = keepW > keepH;
      if (land === kland && vw >= keepW * 0.8 && vh >= keepH * 0.8) { keepW = Math.max(keepW, vw); keepH = Math.max(keepH, vh); }
      else { keepW = vw; keepH = vh; }
      vw = keepW; vh = keepH;
    }
    $('stage').style.width = vw + 'px'; $('stage').style.height = vh + 'px';
    scale = Math.min(vw / RW, vh / RH);
    const cw = Math.floor(RW * scale), ch = Math.floor(RH * scale);
    offX = Math.floor((vw - cw) / 2); offY = Math.floor((vh - ch) / 2);
    view.style.width = cw + 'px'; view.style.height = ch + 'px';
    Object.assign(ui.style, { width: cw + 'px', height: ch + 'px', left: offX + 'px', top: offY + 'px' });
    ui.width = Math.round(cw * dpr); ui.height = Math.round(ch * dpr);
    $('rotate').classList.toggle('need', innerHeight > innerWidth);
  }
  addEventListener('resize', resize); addEventListener('orientationchange', () => setTimeout(resize, 200)); resize();

  function frame(now) {
    const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
    update(dt, now); render(now);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  window.__bb = { me, players, get phase() { return phase; } };
})();
