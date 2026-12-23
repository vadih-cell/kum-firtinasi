(() => {
  const MYVER = ((document.currentScript && document.currentScript.src.match(/[?&]v=([^&]+)/)) || [])[1] || '';
  const { TEAMS, CHARS, SPEED } = BB, WEAPONS = new Proxy(BB.WEAPONS, { get: (o, k) => o[k] || o.tufek });   // bilinmeyen silah adı oyunu çökertmesin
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
  const pack = (r, g, b) => (255 << 24) | (b << 16) | (g << 8) | r;   // işaretli tamsayı: küçük tamsayı olarak kalır (çöp toplayıcıya yük yok)

  // ============ DOKULAR ============
  function canvasTex(w, h, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'); draw(g, w, h);
    const d = g.getImageData(0, 0, w, h).data;
    return { w, h, d: new Int32Array(d.buffer.slice(0)), c };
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

    // ---- Cephe: onaylanan malzeme kataloğundan (sadece Cephe dünyasında kullanılır) ----
    beton: canvasTex(32, 32, (g) => { g.fillStyle = '#a49c8c'; g.fillRect(0, 0, 32, 32);
      for (let y = 0; y < 32; y += 8) { g.fillStyle = '#aca494'; g.fillRect(0, y, 32, 4); g.fillStyle = '#968e7e'; g.fillRect(0, y + 7, 32, 1); }   // kalıp tahtası izleri
      for (const [x, y] of [[7, 3], [23, 3], [7, 19], [23, 19]]) { g.fillStyle = '#6e6658'; g.fillRect(x, y, 2, 2); g.fillStyle = '#bcb4a4'; g.fillRect(x, y + 2, 2, 1); }   // kalıp delikleri
      g.fillStyle = 'rgba(110,96,76,0.18)'; g.fillRect(0, 28, 32, 4); noise(g, 32, 32, ['#9a9282', '#b0a898'], 60); }),
    betonTop: canvasTex(32, 32, (g) => { g.fillStyle = '#9a9284'; g.fillRect(0, 0, 32, 32); noise(g, 32, 32, ['#8e8678', '#a8a092', '#847c6e'], 120);
      g.fillStyle = '#7c7466'; g.fillRect(0, 15, 32, 1); g.fillRect(15, 0, 1, 32); g.fillStyle = '#b4ac9e'; g.fillRect(0, 16, 32, 1); g.fillRect(16, 0, 1, 32); }),
    betonZemin: canvasTex(32, 32, (g) => { g.fillStyle = '#7e786c'; g.fillRect(0, 0, 32, 32); noise(g, 32, 32, ['#746e62', '#888276', '#6a6458'], 140);
      g.fillStyle = '#625c52'; g.fillRect(0, 0, 32, 1); g.fillRect(0, 0, 1, 32); }),
    tavanBeton: canvasTex(32, 32, (g) => { g.fillStyle = '#6a645a'; g.fillRect(0, 0, 32, 32); noise(g, 32, 32, ['#5e584e', '#767066'], 80);
      g.fillStyle = '#4a453e'; g.fillRect(0, 0, 32, 3); g.fillRect(0, 16, 32, 3); g.fillStyle = '#7e786e'; g.fillRect(0, 3, 32, 1); g.fillRect(0, 19, 32, 1); }),
    palm: canvasTex(32, 32, (g) => { g.fillStyle = '#241e12'; g.fillRect(0, 0, 32, 32);
      const W = (v) => ((v % 32) + 32) % 32, P = (c, x, y) => { g.fillStyle = c; g.fillRect(x, y, 1, 1); };
      const frond = (y0, c, cd, cr) => { for (let x = 0; x < 32; x++) { const y = Math.round(y0 + x * 0.5);
        if (x % 3 === 0) for (let k = 1; k <= 6; k++) { const col = k > 4 ? cd : c; P(col, W(x + Math.round(k * 0.6)), W(y - k)); P(col, W(x + Math.round(k * 0.6)), W(y + k)); }
        P(cr, x, W(y)); } };
      frond(2, '#748440', '#56622e', '#b0a064'); frond(18, '#b4a464', '#8a7c4a', '#d2c488'); }),
    tahta: canvasTex(32, 32, (g) => { g.fillStyle = '#7a5a38'; g.fillRect(0, 0, 32, 32);
      for (let y = 0; y < 32; y += 6) { g.fillStyle = '#8e6a44'; g.fillRect(0, y, 32, 1); g.fillStyle = '#5a4026'; g.fillRect(0, y + 5, 32, 1); }
      for (const x of [2, 18]) { g.fillStyle = '#5a4026'; g.fillRect(x, 0, 4, 32); g.fillStyle = '#6e5032'; g.fillRect(x + 1, 0, 2, 32); g.fillStyle = '#3e2c1a'; g.fillRect(x + 4, 0, 1, 32); }
      g.fillStyle = '#3a2a1a'; for (const x of [11, 27]) for (let y = 2; y < 32; y += 6) g.fillRect(x, y, 1, 1);
      noise(g, 32, 32, ['#6e5032', '#86643e'], 40); }),
    celik: canvasTex(32, 32, (g) => { g.fillStyle = '#5a5e54'; g.fillRect(0, 0, 32, 32);
      for (const y of [0, 16]) { g.fillStyle = '#6c7066'; g.fillRect(0, y, 32, 1); g.fillStyle = '#3e4238'; g.fillRect(0, y + 15, 32, 1); }
      for (const x of [0, 16]) { g.fillStyle = '#6c7066'; g.fillRect(x, 0, 1, 32); g.fillStyle = '#3e4238'; g.fillRect(x + 15, 0, 1, 32); }
      for (const y of [3, 12, 19, 28]) for (let x = 3; x < 32; x += 4) { if (x % 16 === 15) continue; g.fillStyle = '#7c8076'; g.fillRect(x, y, 1, 1); g.fillStyle = '#34382f'; g.fillRect(x + 1, y + 1, 1, 1); }
      noise(g, 32, 32, ['#545850', '#62665c'], 50); }),
    bagR: canvasTex(32, 32, (g) => { g.fillStyle = '#3e3020'; g.fillRect(0, 0, 32, 32);   // retro kum torbası: düz sıralar, az renk
      const rows = [[3, 10, '#c6b084'], [1, 14, '#c6b084'], [0, 16, '#aa9269'], [0, 16, '#aa9269'], [0, 16, '#aa9269'], [0, 16, '#8c7650'], [1, 14, '#8c7650'], [3, 10, '#8c7650']];
      for (let r = 3; r >= 0; r--) { const y = r * 8, off = (r % 2) * 8;
        for (let x = -16 + off; x < 32; x += 16) { rows.forEach(([o, w, c], k) => { g.fillStyle = c; g.fillRect(x + o, y + k, w, 1); });
          g.fillStyle = '#6e5a3a'; g.fillRect(x, y + 3, 1, 2); g.fillRect(x + 15, y + 3, 1, 2); g.fillStyle = '#d8c498'; g.fillRect(x + 5, y + 1, 4, 1); } }
      noise(g, 32, 32, ['#9c8460', '#b6a078', '#7e6a46'], 45); }),
    palmTop: canvasTex(32, 32, (g) => { g.fillStyle = '#6a5a34'; g.fillRect(0, 0, 32, 32);
      const W = (v) => ((v % 32) + 32) % 32, P = (c, x, y) => { g.fillStyle = c; g.fillRect(x, y, 1, 1); };
      const frond = (y0, c, cd, cr) => { for (let x = 0; x < 32; x++) { const y = Math.round(y0 + x * 0.5);
        if (x % 2 === 0) for (let k = 1; k <= 7; k++) { const col = k > 5 ? cd : c; P(col, W(x + Math.round(k * 0.6)), W(y - k)); P(col, W(x + Math.round(k * 0.6)), W(y + k)); }
        P(cr, x, W(y)); } };
      frond(2, '#8e9a52', '#6e7a3c', '#c8b878'); frond(18, '#c2b070', '#9a8a54', '#e0d098'); }),
    kasa: canvasTex(32, 32, (g) => { g.fillStyle = '#6e5032'; g.fillRect(0, 0, 32, 32);   // giriş yanı: dikey tahta kaplama, iki uçta kalın direk
      for (let x = 0; x < 32; x += 5) { g.fillStyle = '#82603c'; g.fillRect(x, 0, 1, 32); g.fillStyle = '#4e3620'; g.fillRect(x + 4, 0, 1, 32); }
      for (const x of [0, 26]) { g.fillStyle = '#4a321c'; g.fillRect(x, 0, 6, 32); g.fillStyle = '#6a4a2a'; g.fillRect(x + 1, 0, 3, 32); g.fillStyle = '#2e1e10'; g.fillRect(x + 5, 0, 1, 32); }
      noise(g, 32, 32, ['#5e4228', '#76573a'], 40); }),
    kiris: canvasTex(32, 32, (g) => { g.fillStyle = '#5a3e24'; g.fillRect(0, 0, 32, 32);   // lento: yatay kalın kiriş
      for (let y = 2; y < 32; y += 5) { g.fillStyle = '#6e4e2e'; g.fillRect(0, y, 32, 1); }
      g.fillStyle = '#3a2614'; g.fillRect(0, 31, 32, 1); g.fillRect(0, 0, 32, 1); g.fillStyle = '#2a1a0c'; g.fillRect(5, 14, 2, 2); g.fillRect(25, 14, 2, 2);
      noise(g, 32, 32, ['#4e341e', '#664628'], 40); }),
    basamak: canvasTex(32, 32, (g) => { for (let y = 0; y < 32; y += 8) { g.fillStyle = '#3a2a1a'; g.fillRect(0, y, 32, 8); g.fillStyle = '#7a5a38'; g.fillRect(0, y, 32, 5); g.fillStyle = '#9a7a50'; g.fillRect(0, y, 32, 1); }
      g.fillStyle = '#4a3420'; g.fillRect(0, 0, 2, 32); g.fillRect(30, 0, 2, 32); }),
    kumOrtu: canvasTex(32, 32, (g) => { g.fillStyle = '#ccA066'; g.fillRect(0, 0, 32, 32); noise(g, 32, 32, ['#c09258', '#d8ac70', '#b48650'], 160);
      g.fillStyle = '#b08250'; for (let x = 2; x < 32; x += 7) g.fillRect(x, 3 + (x % 5), 3, 1); }),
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

    // ---- Cephe süsleri ----
    top: { h: 0.78, t: canvasTex(48, 30, (g) => {   // sahra topu (Krupp 7,5 cm / 18 librelik), yandan
      const R = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
      R('#4a3a26', 2, 25, 16, 2); for (let i = 0; i < 14; i++) R('#4a3a26', 4 + i, 26 - (i >> 2), 1, 2);      // kundak
      R('#4a4e44', 13, 9, 12, 7); R('#5e6656', 18, 3, 7, 15); R('#7a826e', 18, 3, 7, 1);                     // gövde ve kalkan
      R('#3a3e36', 23, 9, 23, 3); R('#565a50', 23, 9, 23, 1); R('#2a2e26', 44, 8, 3, 5);                       // namlu
      g.fillStyle = '#2e2218'; g.beginPath(); g.arc(17, 21, 8, 0, 7); g.fill(); g.fillStyle = '#6a4a2c'; g.beginPath(); g.arc(17, 21, 6.5, 0, 7); g.fill();
      g.fillStyle = '#2e2218'; for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; for (let r = 1; r < 6.5; r++) g.fillRect(Math.round(17 + Math.cos(a) * r), Math.round(21 + Math.sin(a) * r), 1, 1); }
      R('#222', 16, 20, 2, 2); }) },
    tank: { h: 1.3, t: canvasTex(96, 44, (g) => {   // İngiliz Mark IV (eşkenar dörtgen gövde, yanda top kulesi), yandan
      const poly = (c, pts) => { g.fillStyle = c; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (const q of pts.slice(1)) g.lineTo(q[0], q[1]); g.closePath(); g.fill(); };
      poly('#2c2a22', [[1, 30], [16, 4], [80, 4], [95, 30], [86, 43], [10, 43]]);                               // palet
      poly('#6e6446', [[8, 30], [20, 9], [76, 9], [88, 30], [82, 39], [14, 39]]);                               // gövde yanı
      g.fillStyle = '#4a4430'; for (let x = 12; x < 86; x += 5) { g.fillRect(x, 40, 2, 3); g.fillRect(x + 3, 5, 2, 3); }   // palet plakaları
      g.fillStyle = '#857a56'; g.fillRect(22, 10, 52, 1);
      poly('#625a3e', [[38, 17], [58, 17], [62, 33], [34, 33]]); g.fillStyle = '#7a7050'; g.fillRect(38, 17, 20, 1);   // yan kule
      g.fillStyle = '#2a2a24'; g.fillRect(58, 23, 16, 3); g.fillStyle = '#4a4a40'; g.fillRect(58, 23, 16, 1);         // 6 librelik top
      g.fillStyle = '#5a5236'; g.fillRect(30, 0, 22, 5); g.fillStyle = '#7a7050'; g.fillRect(30, 0, 22, 1);            // sürücü kabini
      g.fillStyle = '#3e3a2a'; for (let x = 14; x < 84; x += 6) for (const y of [12, 36]) g.fillRect(x, y, 1, 1);      // perçinler
      g.fillStyle = '#1a1a16'; g.fillRect(44, 22, 6, 4); }) },
    yatak: { h: 0.34, t: canvasTex(32, 13, (g) => { const R = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
      R('#3e3e3a', 0, 2, 2, 11); R('#3e3e3a', 30, 4, 2, 9); R('#3e3e3a', 0, 8, 32, 1);                       // demir karyola
      R('#d8d0c0', 2, 5, 28, 3); R('#efe8da', 2, 3, 7, 3); R('#6e6248', 9, 4, 21, 4); R('#857858', 9, 4, 21, 1); }) },
    yarali: { h: 0.42, t: canvasTex(32, 16, (g) => { const R = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
      R('#3e3e3a', 0, 5, 2, 11); R('#3e3e3a', 30, 7, 2, 9); R('#3e3e3a', 0, 11, 32, 1);
      R('#d8d0c0', 2, 8, 28, 3); R('#efe8da', 2, 6, 7, 3);
      R('#c08a60', 3, 2, 5, 5); R('#f4f0e4', 3, 1, 5, 3); R('#a82a2a', 5, 2, 2, 1);                           // sargılı baş
      R('#6e6248', 8, 5, 22, 4); R('#857858', 9, 4, 18, 1); R('#6e6248', 13, 3, 8, 2); R('#f4f0e4', 14, 3, 3, 2); }) },   // battaniye, sargılı kol
    hemsireZ: { h: 0.8, t: canvasTex(24, 40, (g) => { const R = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };   // Hilal-i Ahmer hemşiresi
      R('#ece8dc', 7, 12, 10, 26); R('#d4cebe', 15, 12, 2, 26); R('#f8f6ee', 9, 16, 6, 18); R('#3a2a1e', 9, 37, 3, 3); R('#3a2a1e', 13, 37, 3, 3);
      R('#ece8dc', 5, 13, 2, 11); R('#ece8dc', 17, 13, 2, 11); R('#d2a07a', 5, 24, 2, 2); R('#d2a07a', 17, 24, 2, 2);
      R('#f4f2ea', 7, 1, 10, 12); R('#d2a07a', 9, 4, 6, 7); R('#2a2a30', 10, 6, 1, 1); R('#2a2a30', 13, 6, 1, 1);
      R('#c0392b', 11, 18, 2, 3); R('#c0392b', 10, 19, 1, 1); R('#c0392b', 11, 2, 2, 1); }) },
    hemsireB: { h: 0.8, t: canvasTex(24, 40, (g) => { const R = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };   // Kızılhaç hemşiresi
      R('#7a8a9a', 7, 12, 10, 26); R('#66768a', 15, 12, 2, 26); R('#f4f2ea', 9, 15, 6, 20); R('#3a2a1e', 9, 37, 3, 3); R('#3a2a1e', 13, 37, 3, 3);
      R('#7a8a9a', 5, 13, 2, 11); R('#7a8a9a', 17, 13, 2, 11); R('#e0b090', 5, 24, 2, 2); R('#e0b090', 17, 24, 2, 2);
      R('#f4f2ea', 7, 1, 10, 6); R('#f4f2ea', 7, 7, 2, 6); R('#f4f2ea', 15, 7, 2, 6); R('#e0b090', 9, 4, 6, 7); R('#2a2a30', 10, 6, 1, 1); R('#2a2a30', 13, 6, 1, 1);
      R('#c0392b', 11, 17, 2, 6); R('#c0392b', 9, 19, 6, 2); R('#c0392b', 11, 2, 2, 3); R('#c0392b', 10, 3, 4, 1); }) },
    mermi: { h: 0.42, t: canvasTex(26, 16, (g) => { const R = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };   // dikili top mermileri
      for (let i = 0; i < 6; i++) { const x = 1 + i * 4; R('#a8822e', x, 7, 3, 9); R('#d4ae52', x, 7, 1, 9); R('#6e706a', x, 2, 3, 5); R('#8e908a', x, 2, 1, 5); R('#5a5c56', x + 1, 0, 1, 2); }
      R('#5a3a1e', 0, 14, 26, 2); }) },
    tufekler: { h: 0.75, t: canvasTex(28, 26, (g) => { const R = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };   // tüfek sehpası
      R('#5a3a1e', 0, 24, 28, 2); R('#5a3a1e', 0, 8, 28, 2); R('#4a3018', 1, 8, 2, 18); R('#4a3018', 25, 8, 2, 18);
      for (let i = 0; i < 5; i++) { const x = 4 + i * 5; R('#2a2a30', x + 1, 0, 1, 12); R('#7a4a24', x, 12, 3, 12); R('#5a3418', x, 20, 3, 4); } }) },
    kiliclar: { h: 0.6, t: canvasTex(24, 24, (g) => { const R = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };   // kılıç askısı
      R('#5a3a1e', 0, 2, 24, 2); R('#4a3018', 1, 2, 2, 22); R('#4a3018', 21, 2, 2, 22);
      for (let i = 0; i < 4; i++) { const x = 5 + i * 4; R('#c99a2e', x - 1, 4, 3, 1); R('#6a4a2c', x, 1, 1, 3); for (let k = 0; k < 17; k++) R(k < 14 ? '#c8ccd4' : '#a0a4ac', x + Math.round(k * k / 90), 5 + k, 1, 1); } }) },
    masa: { h: 0.45, t: canvasTex(28, 16, (g) => { const R = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };   // harita masası
      R('#5a3a1e', 2, 6, 2, 10); R('#5a3a1e', 24, 6, 2, 10); R('#7a5230', 0, 4, 28, 3); R('#946a40', 0, 4, 28, 1);
      R('#e8dcb8', 5, 2, 15, 3); R('#a8946c', 8, 3, 6, 1); R('#c0392b', 12, 2, 1, 1); R('#3a6a9a', 16, 3, 2, 1); R('#ffd27a', 22, 0, 3, 4); }) },
    hela: { h: 0.3, t: canvasTex(16, 12, (g) => { const R = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };   // tahta hela oturağı ve kova
      R('#6a4a2c', 0, 4, 11, 8); R('#8e6a44', 0, 4, 11, 1); R('#1a120c', 3, 5, 5, 1); R('#4a3018', 0, 4, 1, 8);
      R('#5a5c56', 12, 6, 4, 6); R('#7a7c76', 12, 6, 4, 1); }) },
    direk: { h: 0.96, t: canvasTex(4, 40, (g) => { g.fillStyle = '#5a4026'; g.fillRect(1, 0, 2, 40); g.fillStyle = '#7a5a38'; g.fillRect(1, 0, 1, 40); g.fillStyle = '#3e2c1a'; g.fillRect(0, 0, 4, 2); }) },
    lamba: { h: 0.3, glow: true, t: canvasTex(16, 24, (g) => { const R = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };   // asılı gaz lambası
      R('#3a3028', 7, 0, 2, 3); R('#4a3c30', 4, 3, 8, 2); R('rgba(255,214,120,0.55)', 3, 5, 10, 11); R('#fff2b0', 7, 9, 2, 4); R('#ffc860', 6, 10, 4, 2);
      R('#4a3c30', 3, 5, 1, 11); R('#4a3c30', 12, 5, 1, 11); R('#5a4a3a', 2, 16, 12, 4); R('#7a6650', 2, 16, 12, 1); R('#3a3028', 2, 20, 12, 1); }) },
  };
  // Sahra topu: mermi, patlama ateşi, yerde yanan alev, duman (yarı saydamlık piksel piksel seyreltmeyle)
  const BOOM = {
    shell: canvasTex(6, 4, (g) => { g.fillStyle = '#2a2420'; g.fillRect(0, 1, 6, 2); g.fillRect(1, 0, 4, 4); g.fillStyle = '#6a5a4a'; g.fillRect(1, 1, 2, 1); }),
    fire: [0, 1, 2].map((f) => canvasTex(24, 24, (g) => {
      for (let i = 0; i < 90; i++) { const a = rand() * 6.3, r = rand() * (8 + f * 1.5), x = 12 + Math.cos(a) * r, y = 13 + Math.sin(a) * r * 0.85; g.fillStyle = r < 4 ? '#fff6c0' : r < 7 ? '#ffc040' : r < 9.5 ? '#f07020' : '#b03a10'; g.fillRect(x | 0, y | 0, 2, 2); }
    })),
    flame: [0, 1].map((f) => canvasTex(10, 14, (g) => {
      const P = (c, pts) => { g.fillStyle = c; g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.closePath(); g.fill(); };
      P('#d0401a', [1, 14, 9, 14, 8, 6, 6 + f, 1, 4, 5, 2 - f, 2]); P('#ffa030', [3, 14, 8, 14, 7, 8, 5, 3 + f, 3, 8]); P('#fff0a0', [4, 14, 6, 14, 6, 10, 5, 7]);
    })),
    smoke: ['#5a5450', '#8a847c', '#b4aca0'].map((c) => canvasTex(20, 20, (g) => {
      for (let y = 0; y < 20; y++) for (let x = 0; x < 20; x++) { const d = Math.hypot(x - 10, y - 10) + rand() * 3; if (d < 9 && ((x + y) % 2 === 0 || d < 5)) { g.fillStyle = d < 4 ? c : c; g.fillRect(x, y, 1, 1); } }
    })),
    dirt: canvasTex(4, 4, (g) => { g.fillStyle = '#7a5a34'; g.fillRect(0, 0, 3, 3); g.fillStyle = '#a07a48'; g.fillRect(1, 1, 2, 2); }),
    mark: canvasTex(16, 16, (g) => { g.strokeStyle = '#ff3a2a'; g.lineWidth = 2; g.beginPath(); g.arc(8, 8, 6, 0, 7); g.stroke(); g.fillStyle = '#ff3a2a'; g.fillRect(7, 2, 2, 12); g.fillRect(2, 7, 12, 2); }),
  };
  const shells = [], blasts = [];
  // Mark IV: eşkenar dörtgen yan profil (paletler gövdeyi saran), iki yan kule (6 librelik), üstte kabin. X ileri, Y sol, Z yukarı (oyun birimi).
  const TANK_TEX = (() => {
    const PR = [[-1.8, 0.62], [-1.62, 0.18], [-1.3, 0], [0.7, 0], [1.6, 0.68], [1.82, 1.0], [1.6, 1.14], [-1.4, 1.14], [-1.8, 0.86]], YW = 0.78;
    const PI_ = PR.map(([x, z]) => [0.05 + (x - 0.05) * 0.84, 0.56 + (z - 0.56) * 0.66]);   // yan panelin içi (çevresi palet şeridi)
    const faces = [];   // [noktalar, renk anahtarı]
    faces.push([PR.map(([x, z]) => [x, YW, z]), 'band'], [PR.map(([x, z]) => [x, -YW, z]).reverse(), 'band']);
    for (let i = 0; i < PR.length; i++) { const a = PR[i], b = PR[(i + 1) % PR.length]; faces.push([[[a[0], -YW, a[1]], [b[0], -YW, b[1]], [b[0], YW, b[1]], [a[0], YW, a[1]]], 'track']); }
    const box = (x0, x1, y0, y1, z0, z1, k) => {
      const v = (x, y, z) => [x, y, z];
      faces.push([[v(x0, y0, z1), v(x1, y0, z1), v(x1, y1, z1), v(x0, y1, z1)], k], [[v(x0, y0, z0), v(x0, y1, z0), v(x1, y1, z0), v(x1, y0, z0)], k],
        [[v(x1, y0, z0), v(x1, y1, z0), v(x1, y1, z1), v(x1, y0, z1)], k], [[v(x0, y0, z0), v(x0, y0, z1), v(x0, y1, z1), v(x0, y1, z0)], k],
        [[v(x0, y1, z0), v(x0, y1, z1), v(x1, y1, z1), v(x1, y1, z0)], k], [[v(x0, y0, z0), v(x1, y0, z0), v(x1, y0, z1), v(x0, y0, z1)], k]);
    };
    box(-0.35, 0.45, YW, 1.06, 0.3, 0.82, 'spon'); box(-0.35, 0.45, -1.06, -YW, 0.3, 0.82, 'spon');   // yan kuleler
    box(0.45, 1.05, 0.93, 1.0, 0.52, 0.6, 'gun'); box(0.45, 1.05, -1.0, -0.93, 0.52, 0.6, 'gun');     // 6 librelik namlular
    box(0.45, 1.15, -0.42, 0.42, 1.02, 1.32, 'cab'); box(-0.7, 0.2, 0.08, 0.2, 1.02, 1.1, 'pipe');   // kabin, egzoz
    const norm = (f) => { const [a, b, c] = f; const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n) || 1; return n.map((q) => q / l); };
    const COLS = [
      { side: [164, 148, 100], band: [86, 74, 56], track: [70, 60, 46], spon: [150, 134, 90], gun: [52, 50, 44], cab: [156, 140, 94], pipe: [60, 54, 46], stripe: true },
      { side: [126, 130, 106], band: [74, 72, 58], track: [64, 62, 50], spon: [116, 120, 98], gun: [50, 50, 46], cab: [120, 124, 102], pipe: [56, 54, 48] },
      { side: [62, 56, 50], band: [40, 36, 32], track: [36, 32, 28], spon: [56, 50, 44], gun: [30, 28, 26], cab: [58, 52, 46], pipe: [34, 30, 28] },
    ];
    const S = 18, W = 80, H = 46, GY = 8, PITCH = 0.2, cp = Math.cos(PITCH), sp = Math.sin(PITCH);
    return COLS.map((C) => Array.from({ length: 16 }, (_, k) => canvasTex(W, H, (g) => {
      const ph = k / 16 * Math.PI * 2, cx = Math.cos(ph), cy = Math.sin(ph), rx = -cy, ry = cx;   // kamera tankın önüne göre ph açısında
      const L0 = [rx * -0.5 + cx * 0.45, ry * -0.5 + cy * 0.45, 0.75];
      const prj = (q) => [W / 2 + (q[0] * rx + q[1] * ry) * S, H - GY - (q[2] * cp - (q[0] * cx + q[1] * cy) * sp) * S, -(q[0] * cx + q[1] * cy)];
      const list = [];
      for (const [pts, key] of faces) {
        const n = norm(pts); if (n[0] * cx * cp + n[1] * cy * cp + n[2] * sp <= 0.001) continue;   // arka yüzler çizilmez
        const P = pts.map(prj), depth = P.reduce((a, q) => a + q[2], 0) / P.length;
        const lit = 0.55 + 0.45 * Math.max(0, n[0] * L0[0] + n[1] * L0[1] + n[2] * L0[2]);
        list.push({ P, depth, col: C[key].map((v) => Math.min(255, Math.round(v * lit))), key, n });
      }
      list.sort((a, b) => b.depth - a.depth);
      for (const f of list) {
        g.fillStyle = 'rgb(' + f.col.join(',') + ')'; g.beginPath(); g.moveTo(f.P[0][0], f.P[0][1]); for (const q of f.P.slice(1)) g.lineTo(q[0], q[1]); g.closePath(); g.fill();
        if (f.key === 'band') {   // yan yüz: çevresi palet şeridi (baklalar), içi gövde rengi
          const sgn = f.n[1] > 0 ? 1 : -1, lit = f.col[0] / C.band[0];
          g.fillStyle = 'rgba(24,20,14,0.7)';
          for (let i = 0; i < PR.length; i++) { const a = PR[i], b = PR[(i + 1) % PR.length], L2 = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let t = 0; t < L2; t += 0.16) { const q = prj([a[0] + (b[0] - a[0]) * t / L2, sgn * YW, a[1] + (b[1] - a[1]) * t / L2]); g.fillRect(q[0] | 0, q[1] | 0, 1, 1); } }
          const IP = PI_.map(([x, z]) => prj([x, sgn * (YW + 0.01), z]));
          g.fillStyle = 'rgb(' + C.side.map((v) => Math.min(255, Math.round(v * lit))).join(',') + ')'; g.beginPath(); g.moveTo(IP[0][0], IP[0][1]); for (const q of IP.slice(1)) g.lineTo(q[0], q[1]); g.closePath(); g.fill();
          g.fillStyle = 'rgba(40,32,24,0.5)'; for (const [x, z] of [[-1.0, 0.8], [-0.4, 0.8], [0.9, 0.8], [-1.0, 0.35], [0.9, 0.35]]) { const q = prj([x, sgn * (YW + 0.01), z]); g.fillRect(q[0] | 0, q[1] | 0, 1, 1); }
          if (C.stripe) { for (const [zz, c] of [[0.86, '#c8302a'], [0.8, '#f0ece0'], [0.74, '#c8302a']]) { const q0 = prj([1.45, sgn * YW, zz]), q1 = prj([1.7, sgn * YW, zz]); g.fillStyle = c; g.fillRect(Math.min(q0[0], q1[0]) | 0, q0[1] | 0, Math.max(1, Math.abs(q1[0] - q0[0])) | 0, 1); } }
        }
      }
    })));
  })();
  const TANK_TH = 46 / 18, TANK_TZ = -8 / 18;
  const tanksS = [];   // sunucudan gelen tank durumları (kendi sürdüğün tank yerelde)
  const PUFF = { sand: canvasTex(8, 8, (g) => { g.fillStyle = '#e8c890'; g.beginPath(); g.arc(4, 4, 3.5, 0, 7); g.fill(); g.fillStyle = '#f6e0b0'; g.fillRect(2, 2, 2, 2); }),
    blood: canvasTex(8, 8, (g) => { g.fillStyle = '#a82a2a'; g.beginPath(); g.arc(4, 4, 3, 0, 7); g.fill(); g.fillStyle = '#d84a3a'; g.fillRect(3, 2, 2, 2); }) };

  // ============ KARAKTERLER (piksel bebekler) ============
  const LOOKS = {
    lawrence: { kef: '#f4efe4', agal: '#d8b040', skin: '#e2b088', robe: '#f0ebe0', shade: '#cfc7b4', cloak: '#e2d6bc', trim: '#d8b040', sash: '#d8b040', feet: '#6a4a2a', beard: null },
    kuscubasi: { officer: true, hat: '#2a2420', skin: '#d29c70', must: '#1a1410', robe: '#8f8356', shade: '#6f6440', belt: '#5a3a1e', boots: '#2e2218' },
    bedeviA: { kef: '#ece4d4', check: '#c0392b', agal: '#1a1414', skin: '#b07445', robe: '#a88a62', shade: '#8a6e4a', cloak: '#4a2c1c', trim: '#c99a2e', sash: '#e0523e', feet: '#3a2414', beard: '#2a1a12' },
    bedeviB: { kef: '#efe8da', agal: '#1a1414', skin: '#a86a40', robe: '#ddd0b4', shade: '#b8aa8c', cloak: '#3a2a20', trim: '#8a7a5a', sash: '#4fb35a', feet: '#3a2414', beard: '#2a1a12' },
    // Cephe 30'a 30 rolleri
    ingiliz: { officer: true, hatType: 'pith', hat: '#cdb98e', band: '#8a7450', hatSh: '#a8946a', skin: '#e8b896', must: '#8a5a3a', robe: '#b39a68', shade: '#94804f', belt: '#6e5c3a', boots: '#4a3420', puttee: '#9a8458' },
    hintli: { officer: true, hatType: 'turban', hat: '#d2c296', hatSh: '#b0a074', skin: '#8f5a34', must: '#161010', beardFull: '#161010', robe: '#a8925e', shade: '#88744a', belt: '#5a4a30', boots: '#3a2818', puttee: '#8a7448' },
    osmanli: { officer: true, hatType: 'kabalak', hat: '#8e8254', hatSh: '#6e6440', skin: '#c8946a', must: '#2a1a10', robe: '#7f7448', shade: '#625a36', belt: '#4a3a22', boots: '#2e2218', puttee: '#6a6040' },
    cerkes: { officer: true, hatType: 'papakha', hat: '#1e1a16', hatSh: '#3e3832', skin: '#d8a47a', must: '#2a1a10', robe: '#2c2826', shade: '#1c1a18', belt: '#b8b8c0', boots: '#141010', long: true, gazyr: '#d8d8e0' },
    seyh: { kef: '#f6f2e8', agal: '#141010', skin: '#a8703f', robe: '#efe6d2', shade: '#cabda0', cloak: '#3a2614', trim: '#d8b040', sash: '#5a3a1e', feet: '#3a2414', beard: '#7a746c' },
  };
  // Başlık çeşitleri (subay/asker gövdesi): kalpak (Kuşçubaşı), mantar miğfer (İngiliz), sarık (Sih), kabalak (Osmanlı), papak (Çerkes)
  function hatOf(R, L, v) {
    const t = L.hatType || 'kalpak', c = L.hat, h = L.hatSh || '#4a403a', x = v === 'side' ? 10 : 9;
    if (t === 'pith') { R(c, x + 1, 0, 5, 1); R(c, x, 1, 7, 3); R(L.band, x, 3, 7, 1); R(c, x - 2, 4, 11, 1); R(h, x - 1, 5, 9, 1); }
    else if (t === 'turban') { R(c, x + 1, 0, 4, 1); R(c, x, 1, 6, 5); R(h, x, 2, 6, 1); R(h, x + 1, 4, 4, 1); if (v !== 'back') R(h, x + 2, 1, 2, 1); }
    else if (t === 'kabalak') { R(c, x + 1, 1, 4, 1); R(c, x, 2, 6, 4); R(h, x, 3, 6, 1); R(h, x, 5, 6, 1); }
    else if (t === 'papakha') { R(c, x - 1, 0, 8, 6); for (let i = 0; i < 4; i++) R(h, x + (i * 2) % 7, 1 + (i % 2) * 2, 1, 1); }
    else { R(c, x, 1, 6, 5); if (v === 'front') R(h, x + 1, 1, 4, 1); }
  }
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
      if (L.officer) { R(L.shade, 9, 24, 3, 9 + lf); R(L.shade, 12, 24, 3, 9 - lf); if (L.puttee) { R(L.puttee, 9, 29, 3, 4 + lf); R(L.puttee, 12, 29, 3, 4 - lf); } R(L.boots, 9, 33 + lf, 3, 6 - lf); R(L.boots, 12, 33 - lf, 3, 6 + lf); }
      else { R(L.feet, 9, 37 + lf, 3, 3 - lf); R(L.feet, 13, 37 - lf, 3, 3 + lf); }
      if (dir === 'back') {
        if (L.officer) { R(L.robe, 7, 12, 10, L.long ? 20 : 13); R(L.belt, 7, 21, 10, 1); R(L.hatType === 'turban' ? L.hat : '#2a1a12', 10, 6, 4, 4); hatOf(R, L, 'back'); R(L.robe, 5, 13, 2, 10); R(L.robe, 17, 13, 2, 10); }
        else { R(L.cloak, 6, 12, 12, 25); R(L.robe, 9, 34, 6, 3); R(L.kef, 8, 2, 8, 14); R(L.agal, 9, 5, 6, 1); if (L.check) for (let y = 3; y < 15; y += 2) for (let x = 9; x < 16; x += 2) R(L.check, x, y, 1, 1); }
        if (w === 'tufek') { R(dark, 16, 4, 1, 12); R(wood, 16, 16, 1, 10); }
        if (w === 'kilic') R(steel, 17, 22, 1, 11);
        return;
      }
      if (L.officer) {
        if (L.long) { R(L.robe, 8, 12, 8, 21); R(L.robe, 7, 26, 10, 7); R(L.shade, 15, 12, 1, 21); R(L.shade, 11, 22, 2, 11); }   // Çerkes: dize kadar çerkeska
        else { R(L.robe, 8, 12, 8, 13); R(L.shade, 15, 12, 1, 13); }
        R(L.belt, 8, 21, 8, 1);
        if (L.gazyr) { for (let i = 0; i < 4; i++) { R(L.gazyr, 8, 13 + i, 2, 1); R(L.gazyr, 14, 13 + i, 2, 1); } R(L.gazyr, 11, 22, 2, 3); }   // fişeklikler, kama
        else for (let i = 0; i < 8; i++) R(L.belt, 8 + i, 12 + i, 1, 1);
        R(L.robe, 6, 13, 2, 10); R(L.robe, 16, 13, 2, 10); R(L.skin, 6, 23, 2, 2); R(L.skin, 16, 23, 2, 2);
        R(L.skin, 10, 6, 4, 6); R(dark, 10, 8, 1, 1); R(dark, 13, 8, 1, 1); R(L.must, 9, 10, 6, 1);
        if (L.beardFull) { R(L.beardFull, 9, 9, 1, 3); R(L.beardFull, 14, 9, 1, 3); R(L.beardFull, 10, 10, 4, 3); }
        hatOf(R, L, 'front');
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
    if (L.officer) { R(L.shade, 10, 24, 4, 9); if (L.puttee) R(L.puttee, 10, 29, 4, 4); R(L.boots, st[0][0], 33, 3, 6); R(L.boots, st[1][0], 33, 3, 6); R(L.robe, 10, 12, 5, L.long ? 21 : 13); if (L.long) R(L.robe, 9, 26, 7, 7); R(L.belt, 10, 21, 5, 1); if (L.gazyr) for (let i = 0; i < 4; i++) R(L.gazyr, 13, 13 + i, 2, 1); }
    else { R(L.feet, st[0][0], 37, 3, 3); R(L.feet, st[1][0], 37, 3, 3); R(L.cloak, 8, 12, 3, 24); R(L.robe, 10, 12, 5, 25); R(L.sash, 10, 21, 5, 2); }
    if (L.officer) { R(L.skin, 11, 6, 5, 6); R(L.skin, 16, 8, 1, 1); R(dark, 14, 8, 1, 1); R(L.must, 14, 10, 3, 1); R(L.hatType === 'turban' ? L.hat : '#2a1a12', 10, 6, 2, 4); if (L.beardFull) R(L.beardFull, 12, 9, 4, 3); hatOf(R, L, 'side'); }
    else { R(L.kef, 8, 3, 8, 12); R(L.skin, 13, 6, 3, 6); R(L.skin, 16, 8, 1, 1); R(dark, 14, 8, 1, 1); if (L.beard) R(L.beard, 13, 10, 3, 2); R(L.agal, 10, 4, 6, 1); if (L.check) for (let y = 3; y < 15; y += 2) for (let x = 8; x < 13; x += 2) R(L.check, x, y, 1, 1); }
    const arm = L.officer ? L.robe : L.cloak;
    if (w === 'tufek') { const y = atk ? 16 : 19; R(arm, 12, 13, 3, y - 12); R(wood, 9, y + 1, 8, 2); R(dark, 16, y, 7, 1); R(L.skin, 15, y, 2, 2); if (atk) { R(flash, 22, y - 2, 2, 5); R(flash, 21, y - 1, 1, 3); } }
    else if (w === 'tabanca') { const ex = atk ? 4 : 0; R(arm, 12, 13, 3, 7); R(arm, 14, 18, 2 + ex, 2); R(L.skin, 16 + ex, 18, 2, 2); R(dark, 17 + ex, 17, 4, 2); if (atk) R(flash, 21 + ex, 16, 2, 3); }
    else { R(arm, 12, 13, 3, 7); R(L.skin, 14, 19, 2, 2); if (atk) { for (let i = 0; i < 9; i++) R(steel, 15 + i, 18 - Math.round(i * 0.3), 1, 1); } else { for (let i = 0; i < 9; i++) R(steel, 16 + Math.round(i * 0.4), 18 - i, 1, 1); } R('#c99a2e', 14, 18, 1, 3); }
  }
  const DOLL = {};
  function doll(look, w, dir, fr) {
    const k = look + w + dir + fr;
    return DOLL[k] || (DOLL[k] = canvasTex(24, 40, (g) => drawDoll(g, LOOKS[look], w === 'makineli' || w === 'tekatim' || w === 'cifte' ? 'tufek' : w, dir, fr)));
  }
  const lookOf = (p) => (LOOKS[p.ch] ? p.ch : p.team === 'A' ? 'bedeviA' : 'bedeviB');
  const FP_SHEET = { ingiliz: 'kuscubasi', hintli: 'kuscubasi', osmanli: 'kuscubasi', cerkes: 'kuscubasi', seyh: 'bedeviA' };   // birinci şahıs kol/el çizimi: en yakın kıyafet

  // ============ SES ============
  let ac = null, nb = null, muted = store.get('bb_mute') === '1';
  function audio() {
    if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } catch (e) { ac = null; } }
    if (ac && ac.state === 'suspended') ac.resume();
  }
  function snd(dur, f, type, vol, f2) { if (muted || !ac) return; const t = ac.currentTime, s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = nb; fl.type = type; fl.frequency.setValueAtTime(f, t); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); s.connect(fl).connect(g).connect(ac.destination); s.start(t); s.stop(t + dur + 0.02); }
  function tone(f0, f1, dur, type, vol) { if (muted || !ac) return; const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dur + 0.02); }
  const SFX = {
    top: (v) => { snd(1.3, 700, 'lowpass', 0.95 * v, 50); tone(90, 28, 0.7, 'sine', 0.55 * v); },
    patla: (v) => { snd(1.8, 1100, 'lowpass', 1.0 * v, 45); tone(70, 22, 1.0, 'sine', 0.65 * v); snd(0.5, 3000, 'highpass', 0.25 * v, 900); },
    tufek: (v) => { snd(0.5, 2200, 'lowpass', 0.6 * v, 180); tone(200, 50, 0.2, 'sawtooth', 0.1 * v); },
    tabanca: (v) => { snd(0.2, 2600, 'lowpass', 0.4 * v, 400); tone(170, 60, 0.08, 'square', 0.08 * v); },
    kilic: (v) => snd(0.16, 1200, 'bandpass', 0.4 * v, 5000),
    cifte: (v) => { snd(0.6, 1500, 'lowpass', 0.85 * v, 80); tone(110, 32, 0.28, 'sawtooth', 0.15 * v); },   // kalın, boğuk patlama
    kir: () => { snd(0.04, 2800, 'highpass', 0.16); setTimeout(() => snd(0.03, 1800, 'bandpass', 0.12), 70); },   // namlu kırılır / kapanır
    makineli: (v) => { snd(0.09, 2400, 'lowpass', 0.32 * v, 500); tone(150, 60, 0.05, 'square', 0.06 * v); },
    tekatim: (v) => { snd(0.7, 1800, 'lowpass', 0.75 * v, 120); tone(140, 40, 0.3, 'sawtooth', 0.12 * v); },
    hit: () => tone(190, 70, 0.09, 'square', 0.12), die: () => tone(320, 50, 0.4, 'sawtooth', 0.12),
    beep: (hi) => tone(hi ? 880 : 520, hi ? 1100 : 520, 0.14, 'square', 0.08),
    win: () => [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, f, 0.16, 'square', 0.08), i * 120)),
    mitralyoz: (v) => { snd(0.1, 2000, 'lowpass', 0.42 * v, 260); tone(120, 45, 0.07, 'square', 0.09 * v); },
    bolt: () => { snd(0.05, 3000, 'highpass', 0.15); setTimeout(() => snd(0.05, 2500, 'highpass', 0.15), 160); },
  };

  // ============ DURUM + AĞ ============
  // İki yol: online oda sunucuyla (socket.io); botlu oyun telefonda, ayrı iş parçacığında (bworker.js) — internet gerekmez, gecikme yok
  const net = typeof io === 'function' ? io('/bunker', { transports: ['websocket', 'polling'], reconnectionDelay: 400, reconnectionDelayMax: 2000 }) : null;
  let loc = null, ackN = 0, needReload = '';
  const HND = new Map(), ACKS = new Map();
  const socket = {
    get connected() { return loc ? true : !!(net && net.connected); },
    on(ev, fn) {
      if (!HND.has(ev)) HND.set(ev, []); HND.get(ev).push(fn);
      if (net) net.on(ev, (...a) => { if (!loc) fn(...a); });   // botlu oyundayken sunucudan gelenler (bağlantı koptu vb.) oyuna karışmaz
    },
    emit(ev, d, cb) {
      if (loc) { const m = { ev, d }; if (cb) { m.ack = ++ackN; ACKS.set(m.ack, cb); } loc.postMessage(m); }
      else if (net) { if (cb) net.emit(ev, d, cb); else net.emit(ev, d); }
    },
    volatile: { emit(ev, d) { if (loc) loc.postMessage({ ev, d }); else if (net) net.volatile.emit(ev, d); } },
    connect() { if (net) net.connect(); },
  };
  function startLocal(boss) {
    stopLocal();
    loc = new Worker('bworker.js' + (MYVER ? '?v=' + MYVER : ''));
    loc.onmessage = (e) => {
      const m = e.data || {};
      if (m.ack) { const f = ACKS.get(m.ack); ACKS.delete(m.ack); if (f) f(m.r); }
      else if (m.stats) addPend(m.stats);
      else for (const f of HND.get(m.ev) || []) f(m.d);
    };
    loc.onerror = (e) => console.error('botlu oyun:', e.message);
    loc.postMessage({ init: 1, boss: !!boss });
  }
  function stopLocal() { if (loc) { loc.terminate(); loc = null; ACKS.clear(); } }
  // İnternetsiz oynanan maçların süre/öldürme/ölüm sayıları telefonda birikir, internet gelince sunucuya gider
  const PEND = 'bb_pend', PK = ['ms', 'k', 'd', 'm'];
  const getPend = () => { let p = null; try { p = JSON.parse(store.get(PEND) || 'null'); } catch (e) {} return p && typeof p === 'object' ? p : { ms: 0, k: 0, d: 0, m: 0 }; };
  function addPend(s, sign = 1) { const p = getPend(); for (const k of PK) p[k] = Math.max(0, (p[k] || 0) + sign * (s[k] || 0)); store.set(PEND, JSON.stringify(p)); }
  function sendPend() {
    const nick = store.get('kf_nick'), p = getPend();
    if (!net || !net.connected || !nick || !PK.some((k) => p[k] > 0)) return;
    net.emit('soloStats', Object.assign({ nick, dev: DEVID }, p), (r) => { if (r && r.ok) addPend(p, -1); });
  }
  if (net) { net.on('connect', () => setTimeout(sendPend, 1500)); setInterval(sendPend, 30000); }
  // İnternetsiz açılış için oyunun dosyalarını telefona kaydet (servis çalışanı internet yokken bunları açar)
  if (net && 'caches' in window) setTimeout(() => {
    const v = MYVER ? '?v=' + MYVER : '';
    const urls = [location.pathname, 'bshared.js' + v, 'bunker.js' + v, 'bserver.js' + v, 'bworker.js' + v, '/socket.io/socket.io.js', '/app.js', '/manifest.webmanifest', '/icons/icon-192.png',
      ...['lawrence', 'bedeviA', 'kuscubasi', 'bedeviB'].map((k) => 'fp/fp_' + k + '.png?v=4')];
    caches.open('bb-oyun').then((c) => Promise.all(urls.map((u) => c.match(u).then((hit) => hit && u !== location.pathname ? null : fetch(u, { cache: 'no-cache' }).then((r) => (r.ok ? c.put(u, r) : null))).catch(() => {})))).catch(() => {});
  }, 4000);
  // Uygulama değiştirip dönünce: jetonla eski yerine geri oturur (sunucu 90 sn bekler)
  const RES = {
    get() { try { const r = JSON.parse(localStorage.getItem('bb_res') || 'null'); return r && Date.now() - r.t < 85000 ? r : null; } catch (e) { return null; } },
    set(token, online) { try { localStorage.setItem('bb_res', JSON.stringify({ token, online, t: Date.now() })); } catch (e) {} },
    touch() { const r = RES.get(); if (r) RES.set(r.token, r.online); },
    clear() { try { localStorage.removeItem('bb_res'); } catch (e) {} },
  };
  let paused = false;   // botlu oda duraklatıldı (sunucudan)
  let myId = null, roomCode = null, lobby = null, phase = 'lobby', phaseLeft = 0, roundLeft = 0, round = 0, score = { A: 0, B: 0 }, lastPhase = 'lobby';
  const players = new Map();
  const me = { x: 3.5, y: 8.5, a: 0, alive: false, hp: 100, inRound: false, lastAtk: 0, atkT: -1e9, bob: 0, moving: false, running: false };
  const puffs = [];
  let tremor = 0, tremorT = -1e9, bigMap = false;
  function quake(bx, by, s0, now) {
    const R = 13 * s0, L = me.L || 0; let d = 1e9;
    const N0 = WLD.N, ci = Math.floor(me.y) * N0 + Math.floor(me.x), rg = LY && LY.RG && ci >= 0 && ci < N0 * N0 ? LY.RG[L][ci] : -1;
    if (rg >= 0) { const c = LY.RC[rg]; for (let k = 0; k < c.length; k += 2) { const dd = Math.hypot(c[k] - bx, c[k + 1] - by); if (dd < d) d = dd; } }
    else if (L === 0) d = Math.hypot(me.x - bx, me.y - by);
    if (d > R) return;
    tremor = Math.max(tremor * Math.max(0, 1 - (now - tremorT) / 1100), (0.35 + 0.65 * (1 - d / R)) * Math.min(1, s0)); tremorT = now;
  }
  const tremorK = (now) => { const t = (now - tremorT) / 1100; return t >= 1 ? 0 : tremor * (1 - t) * (1 - t); };
  let msg = null, feed = [], hurt = 0, shake = 0, fightUntil = 0, lastBeep = -1, hitT = -1e9;
  const P = (id) => { let p = players.get(id); if (!p) { p = { id, nick: '?', team: 'A', ch: 'bedevi', w: 'tufek', x: 0, y: 0, a: 0, rx: 0, ry: 0, ra: 0, px: 0, py: 0, pa: 0, tx: 0, ty: 0, ta: 0, t0: 0, hp: 100, alive: false, inRound: false, mv: 0, atkT: -1e9 }; players.set(id, p); } return p; };
  const myP = () => players.get(myId);
  const nickOf = (id) => (players.get(id) || {}).nick || '?';
  const tcol = (id) => TEAMS[(players.get(id) || {}).team || 'A'].color;

  // ================= MENÜ: önce isim, sonra Online / Botlarla =================
  try { localStorage.removeItem('kf_admin'); } catch (e) {}
  const DEV = /[?&]dev\b/.test(location.search);
  if (location.search) history.replaceState(null, '', location.pathname); // tek link: eski davet/admin parametrelerini sil
  $('nick').value = store.get('kf_nick') || '';
  // Bu telefonun kimliği: ismi bu telefona bağlar (başka telefon aynı ismi alamaz). İsim bir kez yazılır, sonra hep onunla girilir.
  let DEVID = store.get('bb_dev');
  if (!DEVID || !/^[a-z0-9]{8,32}$/.test(DEVID)) { DEVID = Array.from({ length: 20 }, () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 36)]).join(''); store.set('bb_dev', DEVID); }
  const step = (n) => {
    $('step1').hidden = n !== 1; $('step2').hidden = n !== 2; $('err').textContent = '';
    const nm = store.get('kf_shown'); $('who').textContent = nm ? '👤 ' + nm : '';   // sunucunun onayladığı isim; yazılan ham metin (yönetici şifresi olabilir) asla gösterilmez
  };
  function next() {
    audio();
    const nick = $('nick').value.trim();
    if (!nick) { $('err').textContent = 'Önce bir isim yaz.'; $('nick').focus(); return; }
    if (nick !== store.get('kf_nick')) { store.del('kf_shown'); store.del('kf_boss'); }
    store.set('kf_nick', nick); $('nick').blur(); step(2);
    socket.emit('nickCheck', { nick, dev: DEVID }, (r) => {   // isim hemen sunucuda denetlenir: başka telefonunsa hemen söylenir
      if (store.get('kf_nick') !== nick) return;
      if (!r || r.err) { step(1); $('err').textContent = (r && r.err) || ''; return; }
      store.set('kf_shown', r.nick); if (r.boss) store.set('kf_boss', '1'); else store.del('kf_boss');
      if (!$('step2').hidden) step(2); paintBoss();
    });
  }
  let soloWorld = ['demo', 'cephe'].includes(store.get('kf_world')) ? store.get('kf_world') : 'kamp';
  const paintWorldPick = () => { for (const b of document.querySelectorAll('#worldPick button')) b.classList.toggle('sel', b.dataset.w === soloWorld); };
  for (const b of document.querySelectorAll('#worldPick button')) b.onclick = () => { soloWorld = b.dataset.w; store.set('kf_world', soloWorld); paintWorldPick(); };
  paintWorldPick();
  // Yönetici şifresi telefonda da tanınır (internetsizken): sadece özeti karşılaştırılır, şifre ekranda hiç görünmez
  const ADMIN_HASH = 'be1ddb345d6f237c0d5f9634044af59ef9439b05a569f631fe5785e28e591411';
  async function isAdminPass(n) {
    try {
      if (!n || n.length >= 60 || !(window.crypto && crypto.subtle)) return false;
      const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(n.trim().toLowerCase()));
      return Array.from(new Uint8Array(h), (b) => b.toString(16).padStart(2, '0')).join('') === ADMIN_HASH;
    } catch (e) { return false; }
  }
  async function localId(nick) {
    if ((store.get('kf_nick') === nick && store.get('kf_boss') === '1') || await isAdminPass(nick)) return { nick: 'Keserci', boss: true };   // sunucu daha önce yönetici dediyse ya da şifre tutuyorsa
    const shown = store.get('kf_nick') === nick && store.get('kf_shown');
    if (shown && shown !== 'Keserci') return { nick: shown, boss: false };
    const c = nick.replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 12) || 'Bedevi';
    return { nick: /^keserc[iı]/.test(c.toLocaleLowerCase('tr')) ? 'Bedevi' : c, boss: false };
  }
  let waitNet = false;
  async function go(solo) {
    audio();
    const nick = $('nick').value.trim();
    if (!solo && (!net || !net.connected)) {   // online oda internet ister; botlu oyun istemez
      if (waitNet) return;
      $('err').textContent = 'Sunucuya bağlanılıyor…';
      if (!net || navigator.onLine === false) { $('err').textContent = 'İnternet yok. Botlarla Oyna internetsiz de çalışır.'; return; }
      waitNet = true;
      const ok = () => { clearTimeout(t); waitNet = false; go(false); };
      const t = setTimeout(() => { net.off('connect', ok); waitNet = false; $('err').textContent = 'Sunucuya ulaşılamadı (internet yok ya da sunucu uyanıyor). Botlarla Oyna internetsiz de çalışır.'; }, 25000);
      net.once('connect', ok);
      return;
    }
    $('err').textContent = solo ? '' : 'Bağlanıyor…';
    snapOff = null;
    const done = (r) => {
      if (!r || r.err) { const m = (r && r.err) || 'Bağlanamadı, tekrar dene.'; if (r && r.name) step(1); $('err').textContent = m; if (solo) stopLocal(); return; }
      $('err').textContent = ''; myId = r.id; roomCode = r.code;
      if (!solo) { RES.set(r.token, true); if (r.nick) store.set('kf_shown', r.nick); }
      if (r.boss) store.set('kf_boss', '1'); else store.del('kf_boss'); paintBoss();
      if (solo) { tryFull(); socket.emit('world', { id: isBoss() && bossUI ? soloWorld : 'kamp' }); socket.emit('choose', { team: 'A' });   // botlu oda Çöl Kampı ile açılır (menüde harita seçimi sadece 🛡️ açıkken)   // kurulum ekranı: botları, karakteri, silahı seç, sonra Başlat
        for (let i = 0; i < BB.TEAM_MAX - 1; i++) socket.emit('addBot', { team: 'A' });   // 10'a 10: sen + 9 bot, karşıda 10 bot
        for (let i = 0; i < BB.TEAM_MAX; i++) socket.emit('addBot', { team: 'B' }); }
    };
    if (solo) { const id = await localId(nick); startLocal(id.boss); socket.emit('create', { nick: id.nick, dev: DEVID }, done); }
    else socket.emit('join', { code: 'ONLINE', nick, dev: DEVID }, done);
  }
  $('btnNext').onclick = next; $('btnBack').onclick = () => step(1);
  if (store.get('kf_nick')) step(2);   // bu telefonun ismi kayıtlı: isim sorulmaz, doğrudan oyun seçimine
  $('btnOnline').onclick = () => go(false); $('btnSolo').onclick = () => go(true);
  $('nick').addEventListener('keydown', (e) => { if (e.key === 'Enter') next(); });
  const inviteUrl = () => location.origin + location.pathname;
  const SHARE_TEXT = "Bedouins Bunker'da kapışalım! Bedouins mi Zabitans mı? 🏜️⚔️ Linke tıkla, ismini yaz, Online Odaya Katıl: ";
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
  const WORLD_ORDER = ['kamp', 'demo', 'cephe'];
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

  // Yönetici (Keserci) ekranı herkesinki gibi: fazladan özellikler sadece yandaki 🛡️ düğmesi açıkken (bu telefonda hatırlanır)
  let bossUI = store.get('kf_bossUI') === '1';
  const isBoss = () => store.get('kf_boss') === '1';
  const ctlOn = () => !!(lobby && lobby.adminId === myId && (!lobby.online || (isBoss() && bossUI)));   // botlu odada oda sahibi hep yönetir
  function paintBoss() {
    const inGame = !!myId && phase !== 'lobby';
    $('bossBtn').hidden = !isBoss() || inGame; $('bossBtn').classList.toggle('sel', bossUI);
    $('btnAdminApp').hidden = $('btnAdminMenu').hidden = !(isBoss() && bossUI);
    $('worldPick').hidden = $('btnStats').hidden = !(isBoss() && bossUI);   // ana menüde harita seçimi ve İstatistikler: normal oyuncuda yok (İstatistikler lobide herkese açık)
  }
  $('bossBtn').onclick = () => { bossUI = !bossUI; store.set('kf_bossUI', bossUI ? '1' : '0'); paintBoss(); renderLobby(); updateScreens(); };
  const openAdmin = () => { store.set('bba_pass', store.get('kf_nick') || ''); $('adminFrame').src = '/admin/'; $('adminScr').hidden = false; };   // oyunun içinde açılır (uygulamadan çıkmadan)
  $('btnAdminApp').onclick = openAdmin; $('btnAdminMenu').onclick = openAdmin;
  $('btnAdminClose').onclick = () => { $('adminScr').hidden = true; $('adminFrame').src = 'about:blank'; };
  paintBoss();   // açılışta da: normal oyuncuda yönetici parçaları baştan gizli
  // Herkes için istatistikler: süre, öldürme, ölüm (kendin + tüm oyuncular)
  const durTxt = (ms) => { const m = Math.floor(ms / 60000), h = Math.floor(m / 60); return h ? h + ' sa ' + (m % 60) + ' dk' : m + ' dk'; };
  async function openStats() {
    $('statsScr').hidden = false; $('stNote').textContent = 'Yükleniyor…'; $('stMe').textContent = ''; $('stList').textContent = '';
    try {
      const r = await fetch('/api/bunker/stats/public?dev=' + encodeURIComponent(DEVID), { cache: 'no-store' }), d = await r.json();
      const me = Object.assign({ ms: 0, kills: 0, deaths: 0 }, d.me), pd = getPend();   // henüz gönderilmemiş internetsiz maçlar da sayılır
      me.ms += pd.ms || 0; me.kills += pd.k || 0; me.deaths += pd.d || 0; sendPend();
      for (const [v, k] of [[durTxt(me.ms), '⏱ oynama'], [me.kills, '⚔ öldürme'], [me.deaths, '☠ ölüm']]) { const c = document.createElement('div'), b = document.createElement('b'), s = document.createElement('small'); b.textContent = v; s.textContent = k; c.append(b, s); $('stMe').append(c); }
      const row = (cells, cls) => { const r0 = document.createElement('div'); r0.className = 'strow' + (cls ? ' ' + cls : ''); for (const t of cells) { const sp = document.createElement('span'); sp.textContent = t; r0.append(sp); } $('stList').append(r0); };
      row(['', 'İsim', 'Süre', '⚔', '☠'], 'head');
      d.players.forEach((p, i) => row([i + 1, p.nick, durTxt(p.ms), p.kills, p.deaths], p.mine ? 'mine' : ''));
      $('stNote').textContent = (d.players.length ? 'Maçta geçen süre sayılır; botlarla oynanan maçlar da dahil.' : 'Henüz kimse maç oynamadı.') + (d.persistent ? '' : ' (Sunucu yeniden başlayınca sıfırlanır.)');
    } catch (e) { $('stNote').textContent = 'İnternet yok. İnternetsiz oynadığın maçlar internet gelince eklenir.'; }
  }
  $('btnStats').onclick = openStats; $('btnStats2').onclick = openStats; $('btnStatsClose').onclick = () => { $('statsScr').hidden = true; };
  function renderLobby() {
    if (!lobby) return;
    $('code').textContent = lobby.online ? 'ONLINE ODA' : 'BOTLU ODA';
    const mine = lobby.players.find((p) => p.id === myId) || {};
    const admin = ctlOn(), big = !!lobby.big, cap = lobby.cap || BB.TEAM_MAX;
    for (const t of ['A', 'B']) {
      const box = $('list' + t); box.textContent = '';
      const ps = lobby.players.filter((p) => p.team === t);
      for (const p of big ? ps.filter((q) => !q.bot) : ps) {
        const row = document.createElement('div'); row.className = 'pl';
        const s = document.createElement('span');
        s.textContent = (p.bot ? '🤖 ' : p.away ? '⏳ ' : '') + p.nick + (p.ch !== 'bedevi' ? ' · ' + CHARS[p.ch].name : '');
        if (p.id === myId) s.style.color = '#f3c76b';
        const w = document.createElement('small'); w.textContent = WEAPONS[p.w].name;
        row.append(s, w);
        if (p.bot && admin) { const x = document.createElement('button'); x.className = 'x'; x.textContent = '✕'; x.onclick = () => socket.emit('removeBot', { id: p.id }); row.append(x); }
        box.append(row);
      }
      if (big) { const row = document.createElement('div'); row.className = 'pl'; const sp = document.createElement('span'); sp.textContent = '🤖 ' + ps.filter((q) => q.bot).length + ' bot · toplam ' + ps.length; row.append(sp); box.append(row); }
      $('join' + t).hidden = mine.team === t || (!big && ps.length >= cap);   // 30'a 30'da taraf değişince bir bot yer değiştirir
    }
    $('pickBox').hidden = big; $('bigNote').hidden = !big;
    const chars = $('chars'); chars.textContent = '';
    for (const [k, C] of Object.entries(CHARS)) {
      if (C.role || (C.team && C.team !== mine.team)) continue;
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
    $('botCtl').hidden = !admin; $('botLbl').textContent = lobby.online ? '🛡️ Admin · botlar' : '🤖 Botlar';
    $('botLv').textContent = 'Bot: ' + ['Kolay', 'Normal', 'Zor'][lobby.botLevel != null ? lobby.botLevel : 1];
    $('worldBtn').textContent = 'Dünya: ' + WLD.name; $('worldName').textContent = '🗺️ ' + WLD.name + (big ? ' · 30\'a 30' : '');
    $('worldBtn').hidden = !(isBoss() && bossUI);
    const host = admin, ready = lobby.players.length >= 2;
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
    $('touch').hidden = !(inGame && isTouch); $('hud').hidden = !inGame; $('mapHit').hidden = !inGame; if (!inGame) bigMap = false;
    const host = ctlOn(); paintBoss();
    if (paused && !(myId && (phase === 'countdown' || phase === 'playing' || phase === 'roundEnd'))) setPaused(false);   // lobiye/menüye dönünce duraklatma kalkar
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
  let snapOff = null;   // sunucu saati → bu cihazın saati (en kısa gecikme): konumlar geliş anına göre değil sunucuda alındığı ana göre sıralanır
  socket.on('snap', (s) => {
    const recv = performance.now();
    if (s.st) snapOff = snapOff === null || Math.abs(recv - s.st - snapOff) > 5000 ? recv - s.st : Math.min(snapOff + 0.02, recv - s.st);
    const now = s.st ? s.st + snapOff : recv;   // paketler toplu gelse de 50 ms arayla dizilir: botlar fırlamaz
    phase = s.ph; phaseLeft = s.pe; roundLeft = s.rt; if (!!s.pz !== paused) setPaused(!!s.pz);
    if (s.tk) { s.tk.forEach(([x, y, ta, hp, dead, occ], i) => { const T = tanksS[i] || (tanksS[i] = { rx: x, ry: y, rta: ta }); Object.assign(T, { x, y, ta, hp, dead: !!dead, occ: !!occ }); if (Math.hypot(T.rx - x, T.ry - y) > 3) { T.rx = x; T.ry = y; T.rta = ta; } }); tanksS.length = s.tk.length; }
    else if (tanksS.length) tanksS.length = 0;
    for (const [id, x, y, a, hp, alive, inR, mv, L, tk] of s.pl) {
      const p = P(id);
      p.hp = hp; p.alive = !!alive; p.inRound = !!inR; p.mv = mv; p.L = L || 0; p.inTank = !!tk;
      if (id === myId) { me.hp = hp; me.alive = !!alive; me.inRound = !!inR; if (me.needSync) { me.x = x; me.y = y; me.a = a; me.L = L || 0; me.needSync = false; } continue; }
      if (!alive && p.dead) continue;
      p.dead = !alive;
      if (!p.t0 || Math.hypot(x - p.rx, y - p.ry) > 3) { p.rx = p.px = p.tx = x; p.ry = p.py = p.ty = y; p.ra = p.pa = p.ta = a; p.hb = [now, x, y, a]; }
      else { p.px = p.rx; p.py = p.ry; p.pa = p.ra; p.tx = x; p.ty = y; p.ta = a; const hb = p.hb || (p.hb = []); hb.push(now, x, y, a); if (hb.length > 48) hb.splice(0, hb.length - 48); }
      p.t0 = now;
    }
    if (phase !== lastPhase) { if (phase === 'playing' && lastPhase === 'countdown') { fightUntil = recv + 900; SFX.beep(true); } lastPhase = phase; updateScreens(); }
  });
  socket.on('round', (r) => {
    round = r.round; score = r.score || score; msg = null; lastBeep = -1; puffs.length = 0; me.shots = 0; shells.length = 0; blasts.length = 0; gunLast = -1e9; tankLast = -1e9; tanksS.length = 0;
    for (const [id, s] of Object.entries(r.spawns)) {
      const p = P(id); p.dead = false; p.alive = true; p.inRound = true;
      p.L = s.L || 0;
      if (id === myId) Object.assign(me, { x: s.x, y: s.y, a: s.a, L: s.L || 0, alive: true, inRound: true, hp: 100, mount: null, gun: null, tank: null, eyeZ: null });
      else { p.rx = p.px = p.tx = s.x; p.ry = p.py = p.ty = s.y; p.ra = p.pa = p.ta = s.a; p.t0 = performance.now(); p.hb = []; }
    }
    if (!r.spawns[myId]) { me.alive = false; me.inRound = false; }
    phase = 'countdown'; updateScreens();
  });
  socket.on('roundEnd', (r) => {
    score = r.score;
    msg = r.winner ? { text: TEAMS[r.winner].name + ' turu aldı!', color: TEAMS[r.winner].color, until: performance.now() + 3200 } : { text: 'Berabere!', color: '#f3c76b', until: performance.now() + 3200 };
    if (r.winner && myP() && myP().team === r.winner) SFX.win();
  });
  // Botlu odada duraklatma: ⏸ düğmesi / P tuşu; uygulama arka plana geçince (telefon çaldı, başka uygulama) kendiliğinden durur
  const canPause = () => !!(lobby && !lobby.online && lobby.adminId === myId && (phase === 'countdown' || phase === 'playing' || phase === 'roundEnd'));
  function setPaused(on) {
    paused = on; $('pauseScr').hidden = !on; $('btnPause').textContent = on ? '▶' : '⏸';
    $('btnResume').hidden = !canPause(); $('pauseMsg').textContent = canPause() ? 'Botlar ve süre bekliyor.' : 'Oyunu kuran kişi durdurdu.';
    if (on) { keys.clear(); firing = false; if (document.pointerLockElement) document.exitPointerLock(); }
  }
  const askPause = (on) => { if (canPause()) socket.emit('pause', { on }); };
  socket.on('paused', (r) => setPaused(!!r.on));
  $('btnPause').onclick = () => askPause(!paused); $('btnResume').onclick = () => askPause(false);
  addEventListener('keydown', (e) => { if (e.code === 'KeyP' && document.activeElement !== $('nick')) askPause(!paused); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && !paused) askPause(true); });
  socket.on('matchEnd', (r) => { score = r.score; msg = { text: TEAMS[r.winner].name.toUpperCase() + ' KAZANDI!', color: TEAMS[r.winner].color, until: Infinity, big: true }; phase = 'matchEnd'; SFX.win(); updateScreens(); });
  socket.on('fx', (e) => {
    const now = performance.now();
    if (e.t === 'shot') {
      if (e.id !== myId) { const p = players.get(e.id); if (p) p.atkT = now; const d = p ? Math.hypot(p.rx - me.x, p.ry - me.y) : 10; (SFX[e.w] || SFX.tabanca)(clamp(1.2 - d / 25, 0.15, 1) * ((e.L || 0) === (me.L || 0) ? 1 : 0.35)); }
      for (const q of e.pel || [[e.ex, e.ey, e.hit ? 1 : 0]]) {   // saçmalı atışta her tanenin izi
        const ang = Math.atan2(q[1] - e.y, q[0] - e.x);
        puffs.push({ L: e.L || 0, x: q[0] - Math.cos(ang) * 0.05, y: q[1] - Math.sin(ang) * 0.05, z: (e.pel ? 0.3 + Math.random() * 0.35 : 0.45 + Math.random() * 0.1), t: now, k: q[2] ? 'blood' : 'sand' });
      }
    } else if (e.t === 'gun') {   // sahra topu ateşlendi: mermi kavis çizerek uçar
      shells.push({ x0: e.x, y0: e.y, x1: e.ex, y1: e.ey, t0: now, T: e.T });
      { const dl = Math.hypot(e.ex - e.x, e.ey - e.y) || 1; if (e.id !== myId) blasts.push({ x: e.x + (e.ex - e.x) / dl * 1.6, y: e.y + (e.ey - e.y) / dl * 1.6, t0: now, muzzle: true }); }   // kendi topunda ağız ateşi birinci şahıs çiziminde
      if (e.id !== myId) SFX.top(clamp(1.3 - Math.hypot(e.x - me.x, e.y - me.y) / 60, 0.25, 1));
    } else if (e.t === 'tshot') {   // tankın 6 librelik topu
      if (e.id !== myId) { SFX.top(clamp(1.1 - Math.hypot(e.x - me.x, e.y - me.y) / 50, 0.2, 0.8)); blasts.push({ x: e.x, y: e.y, t0: now, muzzle: true }); }
    } else if (e.t === 'tankDie') {
      blasts.push({ x: e.x, y: e.y, t0: now, seed: Math.random() * 100, s: 1.3 }); SFX.patla(clamp(1.3 - Math.hypot(e.x - me.x, e.y - me.y) / 50, 0.3, 1)); quake(e.x, e.y, 1, now);
    } else if (e.t === 'boom') {   // mermi düştü: ateş, toz, duman (arazi zarar görmez)
      const d = Math.hypot(e.x - me.x, e.y - me.y);
      blasts.push({ x: e.x, y: e.y, t0: now, seed: Math.random() * 100, s: e.s || 1 });
      for (let i = shells.length - 1; i >= 0; i--) if (Math.hypot(shells[i].x1 - e.x, shells[i].y1 - e.y) < 0.6) { shells.splice(i, 1); break; }
      SFX.patla(clamp(1.25 - d / 50, 0.2, 1) * ((me.L || 0) === 0 ? 1 : 0.4)); quake(e.x, e.y, e.s || 1, now);
    } else if (e.t === 'slash') { if (e.id !== myId) { const p = players.get(e.id); if (p) p.atkT = now; SFX.kilic(0.7); } }
    else if (e.t === 'hit') { if (e.id === myId) { hurt = 1; shake = 4; SFX.hit(); } if (e.by === myId) { hitT = now; tone(1400, 1800, 0.05, 'square', 0.06); } }
    else if (e.t === 'die') {
      const p = P(e.id); p.alive = false;
      if (e.id === myId) { me.alive = false; me.mount = null; me.gun = null; me.tank = null; msg = { text: 'Vuruldun!', sub: 'Takım arkadaşını izliyorsun', color: '#ff8a7a', until: now + 2500 }; }
      SFX.die();
      const kp = players.get(e.by), w = BB.WEAPONS[e.w] || (e.w === 'mitralyoz' ? BB.MG : e.w === 'sahra' ? BB.GUN : e.w === 'tanktop' ? BB.TANK : {});
      const model = kp ? w.models && w.models[kp.team === 'B' ? 1 : 0] : '';
      feed.push({ k: nickOf(e.by), kc: tcol(e.by), v: nickOf(e.id), vc: tcol(e.id), w: model, until: now + 6000 }); if (feed.length > 5) feed.shift();
    } else if (e.t === 'left') feed.push({ text: e.nick + ' çıktı', color: '#c9a98a', until: now + 4000 });
  });
  socket.on('disconnect', () => { if (myId) { RES.touch(); msg = { text: 'Bağlantı koptu', sub: 'Yeniden bağlanılıyor…', color: '#ff8a7a', until: Infinity }; } });
  // Yeni sürüm yayınlandıysa açık kalmış eski uygulama yeni sunucuyla çalışmaya çalışıp bozulmasın: bir kez kendini yenile
  const reloadFor = (v) => {
    let done = ''; try { done = sessionStorage.getItem('bb_reload') || ''; } catch (e) {}
    if (done === v) return;
    try { sessionStorage.setItem('bb_reload', v); } catch (e) {}
    location.reload();
  };
  if (net) net.on('ver', (v) => { if (!MYVER || v === MYVER) return; if (loc) needReload = v; else reloadFor(v); });   // botlu oyun bitince yenilenir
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
    stopLocal(); snapOff = null; paused = false; $('pauseScr').hidden = true;
    if (needReload) { const v = needReload; needReload = ''; reloadFor(v); }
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
      if (d > 26 || !WLD.sees(me.x, me.y, p.rx, p.ry, me.L || 0, p.L || 0)) continue;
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
  let lastT = performance.now(), lastSend = 0, lastL = 0, layerFade = -1e9;
  function update(dt, now) {
    const canMove = !paused && me.alive && (phase === 'playing' || phase === 'roundEnd');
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
    if (me.alive && !paused) me.a += turnAcc;
    turnAcc = 0;
    const mgM = me.mount != null ? WLD.MGS[me.mount] : null;
    if (mgM) { fwd = 0; str = 0; me.a = mgM.a + clamp(angDiff(me.a, mgM.a), -1.3, 1.3); }   // yuvada: yürünmez, ±75° döner
    const tankM = me.tank != null ? tanksS[me.tank] : null;
    if (tankM && me.alive && !paused) {   // tankta: ileri/geri sür, sağ/sol gövdeyi döndür (nişan da onunla döner), nişan ekranı kaydırarak
      const T = BB.TANK, dTa = str * T.turn * dt * (fwd < -0.2 ? -1 : 1); me.tta += dTa; me.a += dTa;
      const v = fwd > 0 ? fwd * T.speed : fwd * T.back, nx = me.x + Math.cos(me.tta) * v * dt, ny = me.y + Math.sin(me.tta) * v * dt;
      if (Math.abs(v) > 0.05 && tankFree(nx, ny, me.tta)) { me.x = nx; me.y = ny; if (now - motorT > 380) { motorT = now; snd(0.42, 160, 'lowpass', 0.1, 90); } }
      me.a = me.tta + clamp(angDiff(me.a, me.tta), -T.arc, T.arc);
      Object.assign(tankM, { x: me.x, y: me.y, ta: me.tta, rx: me.x, ry: me.y, rta: me.tta });
    }
    if (tankM) { fwd = 0; str = 0; }
    const gunM = me.gun != null && WLD.GUNS ? WLD.GUNS[me.gun] : null;
    if (gunM) {   // sahra topunda: ileri/geri = menzil, sağ/sol = yön (±40°)
      if (!paused) { gunR = clamp(gunR + fwd * 16 * dt, BB.GUN.minR, BB.GUN.maxR); me.a += str * 0.7 * dt; }
      fwd = 0; str = 0; me.a = gunM.a + clamp(angDiff(me.a, gunM.a), -BB.GUN.trav, BB.GUN.trav);
    }
    const W = mgM ? BB.MG : WEAPONS[(myP() || {}).w || 'tufek'];
    const len = Math.hypot(fwd, str);
    me.moving = canMove && len > 0.05; me.running = me.moving && run && fwd > 0.3;
    if (me.moving) {
      const sp = (me.running ? SPEED.run : SPEED.walk) * W.speed * dt / Math.max(1, len);
      const ca = Math.cos(me.a), sa = Math.sin(me.a), ox0 = me.x, oy0 = me.y;
      WLD.move(me, (ca * fwd - sa * str) * sp, (sa * fwd + ca * str) * sp);
      if (!(me.L || 0)) for (const T of tanksS) if (Math.hypot(me.x - T.rx, me.y - T.ry) < BB.TANK.r && Math.hypot(ox0 - T.rx, oy0 - T.ry) >= BB.TANK.r - 0.05) { me.x = ox0; me.y = oy0; break; }   // tanktan geçilmez
      me.bob += dt * (me.running ? 13 : 9);
    }
    let hold = false;
    if (W.auto) for (const lk of looks.values()) if (lk.fire && lk.moved < 14 && now - lk.t0 > 140) hold = true;
    const tap = now - tapFireAt < 260 || hold;
    if (W.mag && now - me.lastAtk >= W.reload) me.shots = 0;   // çifte: doldurma bitti
    if (tankM) {
      if ((firing || tap) && !paused && me.alive && phase === 'playing' && now - tankLast >= BB.TANK.cd && !tankM.dead) {
        tankLast = now; me.atkT = now; tapFireAt = -1e9;
        socket.emit('tankFire', { a: Math.round(me.a * 1000) / 1000 }); SFX.top(0.85); quake(me.x, me.y, 0.5, now);
      }
    } else if (gunM) {
      if ((firing || tap) && !paused && me.alive && phase === 'playing' && now - gunLast >= BB.GUN.cd) {
        gunLast = now; me.atkT = now; tapFireAt = -1e9;
        socket.emit('gunFire', { a: Math.round(me.a * 1000) / 1000, r: Math.round(gunR * 10) / 10 });
        SFX.top(1); quake(me.x, me.y, 0.6, now);
      }
    } else if ((firing || tap) && !paused && me.alive && phase === 'playing' && now - me.lastAtk >= W.cd && !(W.mag && (me.shots || 0) >= W.mag)) {
      me.lastAtk = now; me.atkT = now; tapFireAt = -1e9;
      if (W.mag) { me.shots = (me.shots || 0) + 1; if (me.shots >= W.mag) { setTimeout(SFX.kir, 330); setTimeout(SFX.kir, W.reload - 250); } }
      const shotA = aimAssist((isTouch ? 1 : 0.35) * (W.auto ? 0.45 : 1));
      socket.emit('fire', { x: Math.round(me.x * 100) / 100, y: Math.round(me.y * 100) / 100, a: Math.round(shotA * 1000) / 1000, vt: snapOff === null ? undefined : Math.round(performance.now() - 100 - snapOff) });   // vt: ekranda gördüğün an (sunucu hedefleri oraya geri sarar)
      const pw = mgM ? 'mitralyoz' : (myP() || {}).w || 'tufek';
      (SFX[pw] || SFX.tabanca)(1); if (pw === 'tufek') setTimeout(SFX.bolt, 380); if (pw === 'tekatim') setTimeout(SFX.bolt, 900);
      shake = Math.max(shake, pw === 'tufek' || pw === 'tekatim' ? 3 : pw === 'makineli' || pw === 'mitralyoz' ? 1.2 : pw === 'tabanca' ? 1.5 : 0);
    }
    if ((me.L || 0) !== lastL) { lastL = me.L || 0; layerFade = now; me.eyeZ = null; }   // merdivenden kat değişti: kısa karartma
    if (me.alive && !paused && now - lastSend > 50) { lastSend = now; socket.volatile.emit('st', { x: Math.round(me.x * 100) / 100, y: Math.round(me.y * 100) / 100, a: Math.round(me.a * 1000) / 1000, mv: me.moving ? 1 : 0, L: me.L || 0, ta: me.tank != null ? Math.round(me.tta * 1000) / 1000 : undefined }); }
    for (const p of players.values()) {
      if (p.id === myId || p.dead) continue;
      const hb = p.hb, n = hb ? hb.length : 0;
      if (n >= 8) {   // diğer oyuncular 100 ms geriden, sunucu saatine göre dizilmiş konumların arasından gösterilir: paket gecikse/toplu gelse de akıcı
        const rt = now - 100;
        if (rt <= hb[0]) { p.rx = hb[1]; p.ry = hb[2]; p.ra = hb[3]; }
        else if (rt >= hb[n - 4]) {   // en yeni konumdan da yeni: kısa süre aynı hızla sür, sonra dur
          const e = Math.min(rt - hb[n - 4], 60) / (hb[n - 4] - hb[n - 8] || 1);
          p.rx = hb[n - 3] + (hb[n - 3] - hb[n - 7]) * e; p.ry = hb[n - 2] + (hb[n - 2] - hb[n - 6]) * e; p.ra = hb[n - 1];
          if (WLD.solid(p.rx, p.ry, p.L || 0)) { p.rx = hb[n - 3]; p.ry = hb[n - 2]; }
        } else {
          let i = n - 8; while (i > 0 && hb[i] > rt) i -= 4;
          const t = (rt - hb[i]) / (hb[i + 4] - hb[i] || 1);
          p.rx = hb[i + 1] + (hb[i + 5] - hb[i + 1]) * t; p.ry = hb[i + 2] + (hb[i + 6] - hb[i + 2]) * t; p.ra = hb[i + 3] + angDiff(hb[i + 7], hb[i + 3]) * t;
        }
      } else {
        const k = clamp((now - p.t0) / 60, 0, 1);
        p.rx = p.px + (p.tx - p.px) * k; p.ry = p.py + (p.ty - p.py) * k; p.ra = p.pa + angDiff(p.ta, p.pa) * k;
      }
    }
    for (let i = puffs.length - 1; i >= 0; i--) if (now - puffs[i].t > 350) puffs.splice(i, 1);
    for (let i = shells.length - 1; i >= 0; i--) if (now - shells[i].t0 > shells[i].T + 300) shells.splice(i, 1);
    tanksS.forEach((T, i) => { if (i === me.tank) return; const k = Math.min(1, dt * 8); T.rx += (T.x - T.rx) * k; T.ry += (T.y - T.ry) * k; T.rta += angDiff(T.ta, T.rta) * k; });
    for (let i = blasts.length - 1; i >= 0; i--) if (now - blasts[i].t0 > (blasts[i].muzzle ? 1500 : 5000)) blasts.splice(i, 1);
    shake = Math.max(0, shake - dt * 20); hurt = Math.max(0, hurt - dt * 2.5);
    { const tz0 = (me.tank != null && me.alive ? tankFloor(me.x, me.y, me.tta) + 0.55 : WLD.floorAt(me.x, me.y, me.L || 0) + (me.gun != null && me.alive ? 0.4 : 0)) + BB.EYE; me.eyeZ = me.eyeZ == null ? tz0 : me.eyeZ + (tz0 - me.eyeZ) * Math.min(1, dt * (tz0 < me.eyeZ ? 14 : 6)); }   // siper/basamakta göz yüksekliği (tırmanış biraz yavaş)
    if (phase === 'countdown') { const s = Math.ceil(phaseLeft / 1000); if (s !== lastBeep && s > 0 && s <= 3) { lastBeep = s; SFX.beep(false); } }
    if (!paused) { phaseLeft = Math.max(0, phaseLeft - dt * 1000); roundLeft = Math.max(0, roundLeft - dt * 1000); }
    // mitralyöz yuvası: yakınındaysan "Mitralyöz" düğmesi, yuvadaysan "Bırak"
    nearMG = -1; nearGun = -1; nearTank = -1;
    if (me.alive && me.mount == null && me.gun == null && me.tank == null && (phase === 'playing' || phase === 'countdown')) {
      if (lobby && lobby.big && !(me.L || 0)) tanksS.forEach((T, i) => { if (!T.dead && !T.occ && Math.hypot(me.x - T.rx, me.y - T.ry) < 2.4) nearTank = i; });
      WLD.MGS.forEach((m, i) => { if (Math.hypot(me.x - m.x, me.y - m.y) < 1.4 && (m.L || 0) === (me.L || 0)) nearMG = i; });
      if (lobby && lobby.big && WLD.GUNS) WLD.GUNS.forEach((g, i) => { if (Math.hypot(me.x - g.x, me.y - g.y) < 1.7 && (g.L || 0) === (me.L || 0)) nearGun = i; });
    }
    const mgTxt = me.tank != null ? '✋ Tanktan in' : me.mount != null || me.gun != null ? '✋ Bırak' : nearTank >= 0 ? '🛞 Tanka bin' : nearGun >= 0 ? '💥 Sahra topu' : nearMG >= 0 ? '🔫 Mitralyöz' : '';
    if ($('btnMG').textContent !== mgTxt) $('btnMG').textContent = mgTxt;
    $('btnMG').hidden = !mgTxt;
    $('btnBot').hidden = !(WLD.liveBots && ctlOn() && (phase === 'playing' || phase === 'countdown'));
    $('btnPause').hidden = !canPause();
  }
  let nearMG = -1, nearGun = -1, gunR = 35, gunLast = -1e9, nearTank = -1, tankLast = -1e9, motorT = 0;
  // Tank paletleri gövde boyunca uzanır: dar siperin üstünden köprü gibi geçer (yükseklik = palet altındaki en yüksek zemin), dikenli teli ezer.
  function tankFloor(x, y, ta) {
    const c = Math.cos(ta), s0 = Math.sin(ta); let h = -9;
    for (const u of [-1.5, -0.5, 0.5, 1.5]) for (const v of [-0.7, 0.7]) h = Math.max(h, WLD.floorAt(x + c * u - s0 * v, y + s0 * u + c * v, 0));
    return h;
  }
  const tankSolid = (px, py) => WLD.solid(px, py, 0) && WLD.cell(px, py, 0) !== 'w';
  function tankFree(x, y, ta) {   // tank gövdesi (3,4 × 1,6) duvara girmez, 0,55'ten yüksek basamağa çıkmaz, öbür tanka çarpmaz
    const c = Math.cos(ta), s0 = Math.sin(ta);
    if (Math.abs(tankFloor(x, y, ta) - tankFloor(me.x, me.y, me.tta)) > 0.55) return false;
    for (const u of [-1.6, 0, 1.6]) for (const v of [-0.75, 0, 0.75]) if (tankSolid(x + c * u - s0 * v, y + s0 * u + c * v)) return false;
    for (let i = 0; i < tanksS.length; i++) if (i !== me.tank && Math.hypot(tanksS[i].rx - x, tanksS[i].ry - y) < 2.3) return false;
    return true;
  }
  function toggleMG() {
    if (me.tank != null) { socket.emit('tankOut', {}, (r) => { if (r) { me.x = r.x; me.y = r.y; } }); me.tank = null; return; }
    if (nearTank >= 0) { const i = nearTank; socket.emit('tankIn', { i }, (r) => { if (r && r.ok) { me.tank = i; me.x = r.x; me.y = r.y; me.tta = r.ta; me.a = r.ta; me.mount = null; me.gun = null; } }); return; }
    if (me.gun != null) { me.gun = null; socket.emit('gunLeave'); return; }
    if (me.mount != null) { me.mount = null; socket.emit('unmount'); return; }
    if (nearGun >= 0) { const i = nearGun; socket.emit('gunMount', { i }, (r) => { if (r && r.ok) { me.gun = i; me.x = r.x; me.y = r.y; me.a = r.a; } }); return; }
    if (nearMG < 0) return;
    const i = nearMG;
    socket.emit('mount', { i }, (r) => { if (r && r.ok) { me.mount = i; me.x = r.x; me.y = r.y; me.a = r.a; } });
  }
  $('btnMG').onclick = (e) => { e.stopPropagation(); toggleMG(); };
  $('btnBot').onclick = (e) => { e.stopPropagation(); socket.emit('liveBot'); };
  addEventListener('keydown', (e) => { if (e.code === 'KeyE' && document.activeElement !== $('nick')) toggleMG(); });
  $('mapHit').onclick = (e) => { e.preventDefault(); bigMap = !bigMap; };
  addEventListener('keydown', (e) => { if (e.code === 'KeyM' && document.activeElement !== $('nick')) bigMap = !bigMap; });

  // ============ ÇİZİM ============
  const HAZE = hex('#e6cfa2');
  function camera() {
    const meZ = me.eyeZ != null ? me.eyeZ : WLD.floorAt(me.x, me.y, me.L || 0) + BB.EYE;
    if (me.alive || !me.inRound) return { x: me.x, y: me.y, a: me.a, z: meZ, L: me.L || 0, spec: null };
    const mt = myP() && myP().team;
    const mate = [...players.values()].find((p) => p.id !== myId && p.team === mt && p.alive && p.inRound);
    return mate ? { x: mate.rx, y: mate.ry, a: mate.ra, z: WLD.floorAt(mate.rx, mate.ry, mate.L || 0) + BB.EYE, L: mate.L || 0, spec: mate } : { x: me.x, y: me.y, a: me.a, z: meZ, L: me.L || 0, spec: null };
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
    WLD = w; N = WLD.N; GRID = WLD.GRID; DECOR = WLD.DECOR; buildTents(); buildDuneColors(); miniC = null; puffs.length = 0; me.eyeZ = null; me.L = 0; prepLayered();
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
    return shadeQ(c, (t < 0 ? 1.18 : 0.78) * 256 | 0, (Math.min(0.8, Math.pow(dd / 20, 1.3))) * 256 | 0, false);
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
              buf[y * RW + x] = shadeQ(tex.d[(((fy - Math.floor(fy)) * 32) & 31) * 32 + (((fx - Math.floor(fx)) * 32) & 31)], (kk) * 256 | 0, (fogOf(rd)) * 256 | 0, false);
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
            buf[y * RW + x] = z >= 0 ? shadeQ(wt.d[(((1 - z) * 32) & 31) * 32 + tx], (kS) * 256 | 0, (fog) * 256 | 0, false) : shadeQ(T.revet.d[(clamp((-z / 0.9 * 32) | 0, 8, 31)) * 32 + tx], (kS * 0.85) * 256 | 0, (fog) * 256 | 0, false);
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
            buf[y * RW + x] = z >= 0 ? shadeQ(T.bagFace.d[clamp(((kH - z) / kH * 32) | 0, 0, 31) * 32 + txb], (kS) * 256 | 0, (fog) * 256 | 0, false)
              : shadeQ(T.revet.d[clamp((-z / 0.9 * 32) | 0, 8, 31) * 32 + tx], (kS * 0.85) * 256 | 0, (fog) * 256 | 0, false);
          }
          if (yb > ya) ylim = ya;
        } else if (nh > curH + 1e-4) {   // yükselen kenar: siper duvarı / basamak yüzü / çukur kenarı
          const ya = Math.max(0, Math.ceil(hor + (eyeZ - nh) * unit)), yb = Math.min(ylim, Math.ceil(hor + (eyeZ - curH) * unit));
          const tex = c === 'F' ? T.plank : (c === 'c' || curC === 'c') ? T.crater : nh >= -0.05 ? T.revet : T.plank;
          for (let y = ya; y < yb; y++) {
            const z = eyeZ - (y - hor) / unit, ty = clamp(((nh - z) / 0.9 * 32) | 0, 0, 31);
            buf[y * RW + x] = shadeQ(tex.d[ty * 32 + tx], (kS * 0.9) * 256 | 0, (fog) * 256 | 0, false);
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
    if (!WLD.smooth && !WLD.dunes) { DC = null; return; }
    DCW = WLD.N * DCR; DC = new Int32Array(DCW * DCW);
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
  buildDuneColors();   // açılıştaki dünya (Çöl Kampı) için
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
            const col = shadeQ(DC[clamp((qy * DCR) | 0, 0, DCW - 1) * DCW + clamp((qx * DCR) | 0, 0, DCW - 1)], 256, (fogOf(d)) * 256 | 0, false);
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


  // ============ KATMANLI DÜNYA (Cephe): yer üstü + yer altı ============
  // Sütun sütun, önden arkaya. Her sütunda ekranın henüz boyanmamış aralıkları tutulur (lento, çatı, tavan yüzünden
  // aralık ikiye bölünebilir). Her piksele uzaklığı yazılır; sprite'lar bu derinliğe göre kesilir.
  const DEP = new Float32Array(RW * RH), DUN = new Float32Array(RW * RH);
  const IA = new Int16Array(48), IB = new Int16Array(48), VA = new Int16Array(48), VB = new Int16Array(48);
  let on = 0, vn = 0;
  function clip(y0, y1) {   // [y0,y1) aralığında hâlâ açık olan parçalar VA/VB'ye yazılır ve açık listeden düşülür
    vn = 0; if (y0 < 0) y0 = 0; if (y1 > RH) y1 = RH; if (y1 <= y0) return;
    for (let k = 0; k < on; k++) {
      const a = IA[k], b = IB[k];
      if (b <= y0 || a >= y1) continue;
      const c0 = a > y0 ? a : y0, c1 = b < y1 ? b : y1;
      VA[vn] = c0; VB[vn] = c1; vn++;
      if (c0 > a && c1 < b) {
        if (on >= 47) { IB[k] = c0; continue; }
        for (let j = on; j > k + 1; j--) { IA[j] = IA[j - 1]; IB[j] = IB[j - 1]; }
        IA[k + 1] = c1; IB[k + 1] = b; IB[k] = c0; on++; k++;
      } else if (c0 > a) IB[k] = c0;
      else if (c1 < b) IA[k] = c1;
      else { for (let j = k; j < on - 1; j++) { IA[j] = IA[j + 1]; IB[j] = IB[j + 1]; } on--; k--; }
    }
  }
  const FOGC = new Float32Array(1024); for (let i = 0; i < 1024; i++) FOGC[i] = Math.min(0.55, Math.pow(Math.max(0, i / 8 - 8) / 125, 1.1));
  const fogC = (d) => FOGC[Math.min(1023, (d * 8) | 0)];
  let LY = null;   // Cephe hazırlığı: kare dokuları, kum renk haritası, yer altı ışık haritası
  function prepLayered() {
    const W = WLD; if (!W.layered) { LY = null; return; }
    const N = W.N, NN = N * N, INF = W.INF;
    const FT = [new Array(NN), new Array(NN)], CT = [new Array(NN), new Array(NN)], RT = new Array(NN), KD = new Float32Array(NN);
    const FL0 = { S: T.duck, F: T.plank, K: T.bagTop, B: T.kumOrtu, b: T.betonZemin, o: T.betonZemin, P: T.floorRamp, C: T.floorRamp, M: T.plank, A: T.floorRamp, 1: T.floorRamp, 2: T.floorRamp, v: T.basamak, E: T.kumOrtu };
    for (let i = 0; i < NN; i++) {
      const y = (i / N) | 0, x = i % N, s = W.G[0][y][x], u = W.G[1][y][x], palm = W.C[0][i] > 0.5 && W.C[0][i] < 0.99;
      FT[0][i] = FL0[s] || T.floorSand; CT[0][i] = palm ? T.palm : T.tavanBeton; RT[i] = palm ? T.palmTop : T.kumOrtu;   // sığınak damı kumla örtülü
      KD[i] = W.C[0][i] < INF ? (palm ? 0.78 : 0.6) : 1;
      FT[1][i] = (u === 'G' || u === 'g' || u === 'Q') ? T.betonZemin : u === 'r' ? T.plank : u === '^' ? T.basamak : T.floorEarth;
      CT[1][i] = (u === 'G' || u === 'g' || u === 'Q') ? T.tavanBeton : T.ceil;
    }
    // kum renk haritası (sınırın ötesi dahil): eğime göre gölgeli, rüzgâr dalgacıklı
    const X0 = -34, DR = 4, DW = (N + 68) * DR, DCC = new Int32Array(DW * DW), base = hex('#d6a05c'), f = W.hmap;
    const sl = Math.hypot(-0.5, -0.35, 0.8), S0 = -0.5 / sl, S1 = -0.35 / sl, S2 = 0.8 / sl;
    for (let j = 0; j < DW; j++) for (let i = 0; i < DW; i++) {
      const qx = X0 + (i + 0.5) / DR, qy = X0 + (j + 0.5) / DR;
      const gx = (f(qx + 0.1, qy) - f(qx - 0.1, qy)) / 0.2, gy = (f(qx, qy + 0.1) - f(qx, qy - 0.1)) / 0.2, l = Math.hypot(gx, gy, 1);
      let k = 0.6 + 0.58 * Math.max(0, (-gx * S0 - gy * S1 + S2) / l);
      if (Math.sin((qx * 0.6 + qy) * 5 + Math.sin(qx * 0.8) * 2) > 0.82) k *= 0.94;
      k *= 0.965 + 0.07 * (((i * 73856093) ^ (j * 19349663)) % 97) / 97;
      DCC[j * DW + i] = pack(Math.min(255, base[0] * k) | 0, Math.min(255, base[1] * k) | 0, Math.min(255, base[2] * k) | 0);
    }
    // yer altı ışık haritası: gaz lambalarından (duvar arkasına geçmez) + çok az ortam ışığı
    const LR = 4, LW = N * LR, LM = new Float32Array(LW * LW).fill(0.08), OP = W.OPQ[1];
    const losU = (x0, y0, x1, y1) => { const d = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(d / 0.2); for (let s = 1; s < n; s++) { const t = s / n, cx = Math.floor(x0 + (x1 - x0) * t), cy = Math.floor(y0 + (y1 - y0) * t); if (OP[cy * N + cx]) return false; } return true; };
    for (const lp of W.LAMPS) {
      const R0 = 5.5;
      for (let j = Math.max(0, ((lp.y - R0) * LR) | 0); j < Math.min(LW, (lp.y + R0) * LR); j++) for (let i = Math.max(0, ((lp.x - R0) * LR) | 0); i < Math.min(LW, (lp.x + R0) * LR); i++) {
        const qx = (i + 0.5) / LR, qy = (j + 0.5) / LR, d = Math.hypot(qx - lp.x, qy - lp.y);
        if (d < R0 && losU(lp.x, lp.y, qx, qy)) LM[j * LW + i] += 1.15 * (1 - d / R0) * (1 - d / R0);
      }
    }
    const EW = (N + 68) * 2 + 1, EHF = new Float32Array(EW * EW);   // sınırın ötesi dahil yükseklik ızgarası (kare başına 2 örnek)
    for (let j = 0; j < EW; j++) for (let i = 0; i < EW; i++) EHF[j * EW + i] = f(X0 + i / 2, X0 + j / 2);
    const EN = N + 68, EMN = new Float32Array(EN * EN), EMX = new Float32Array(EN * EN), EAV = new Float32Array(EN * EN);
    for (let cy = 0; cy < EN; cy++) for (let cx = 0; cx < EN; cx++) {
      let mn = 1e9, mx = -1e9, s = 0;
      for (let j = 0; j <= 2; j++) for (let i = 0; i <= 2; i++) { const h = EHF[(cy * 2 + j) * EW + cx * 2 + i]; mn = Math.min(mn, h); mx = Math.max(mx, h); s += h; }
      EMN[cy * EN + cx] = mn; EMX[cy * EN + cx] = mx; EAV[cy * EN + cx] = s / 9;
    }
    const RG = [new Int16Array(NN).fill(-1), new Int16Array(NN).fill(-1)], RC = [];
    for (let L = 0; L < 2; L++) {
      const ok = (i) => (L === 0 ? W.C[0][i] < 0.5 || W.G[0][(i / N) | 0][i % N] === 'B' : W.G[1][(i / N) | 0][i % N] !== '#');
      for (let i0 = 0; i0 < NN; i0++) {
        if (RG[L][i0] >= 0 || !ok(i0)) continue;
        const id = RC.length, cells = [], q = [i0]; RG[L][i0] = id;
        for (let h = 0; h < q.length; h++) {
          const i = q[h], x = i % N, y = (i / N) | 0; cells.push(x + 0.5, y + 0.5);
          for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + ax, ny = y + ay, j = ny * N + nx; if (nx >= 0 && ny >= 0 && nx < N && ny < N && RG[L][j] < 0 && ok(j)) { RG[L][j] = id; q.push(j); } }
        }
        RC.push(new Float32Array(cells));
      }
    }
    LY = { FT, CT, RT, KD, DCC, X0, DR, DW, LM, LR, LW, EHF, EW, EN, EMN, EMX, EAV, RG, RC };
  }
  const dcAt = (x, y) => { const i = ((x - LY.X0) * LY.DR) | 0, j = ((y - LY.X0) * LY.DR) | 0; return LY.DCC[clamp(j, 0, LY.DW - 1) * LY.DW + clamp(i, 0, LY.DW - 1)]; };
  const lmAt = (x, y) => { const i = (x * LY.LR) | 0, j = (y * LY.LR) | 0; return i < 0 || j < 0 || i >= LY.LW || j >= LY.LW ? 0.08 : Math.min(1.25, LY.LM[j * LY.LW + i]); };
  function renderLayered(cam, eyeZ, hor, dirX, dirY, plX, plY, L) {
    const W = WLD, N = W.N, INF = W.INF, Fl = W.F[L], Cl = W.C[L], Rl = W.R[L], SMg = W.SM, G = W.G[L], under = L === 1;
    const FT = LY.FT[L], CT = LY.CT[L], RT = LY.RT, KD = LY.KD, flick = under ? 0.96 + 0.04 * Math.sin(performance.now() / 90) : 1;
    const EHF = LY.EHF, EW = LY.EW, X0 = LY.X0;
    const hS = (x, y) => {
      if (x >= 0 && y >= 0 && x < N && y < N) return W.hfAt(x, y);
      const fx = clamp((x - X0) * 2, 0, EW - 1.001), fy = clamp((y - X0) * 2, 0, EW - 1.001), ix = fx | 0, iy = fy | 0, ax = fx - ix, ay = fy - iy, o = iy * EW + ix;
      return (EHF[o] * (1 - ax) + EHF[o + 1] * ax) * (1 - ay) + (EHF[o + EW] * (1 - ax) + EHF[o + EW + 1] * ax) * ay;
    };
    const DMAX = 115;
    for (let x = 0; x < RW; x++) {
      const cx = 2 * x / RW - 1, rdx = dirX + plX * cx, rdy = dirY + plY * cx;
      on = 1; IA[0] = 0; IB[0] = RH; zbuf[x] = 1e9; tz[x] = 1e9; ttop[x] = RH;
      let mx = Math.floor(cam.x), my = Math.floor(cam.y);
      const ddx = Math.abs(1 / (rdx || 1e-9)), ddy = Math.abs(1 / (rdy || 1e-9));
      let sx, sy, tdx, tdy;
      if (rdx < 0) { sx = -1; tdx = (cam.x - mx) * ddx; } else { sx = 1; tdx = (mx + 1 - cam.x) * ddx; }
      if (rdy < 0) { sy = -1; tdy = (cam.y - my) * ddy; } else { sy = 1; tdy = (my + 1 - cam.y) * ddy; }
      let dPrev = 0.02, side = 0;
      for (let st = 0; st < 420 && on > 0; st++) {
        const inG = mx >= 0 && my >= 0 && mx < N && my < N, i = inG ? my * N + mx : -1;
        if (!inG && under) break;
        const dOut = tdx < tdy ? tdx : tdy, smooth = !under && (!inG || SMg[i] === 1);
        // ---- bu karenin yatay yüzeyleri (dPrev..dOut arası)
        const ei = smooth ? (my - X0) * LY.EN + (mx - X0) : -1, eOK = ei >= 0 && ei < LY.EMN.length, flatS = smooth && eOK && LY.EMX[ei] - LY.EMN[ei] < 0.08;
        // açık kalan en alt satır ufkun üstündeyse (yükselen ışınlar) ve bu karede o kadar yüksek bir şey yoksa yüzeyleri atla
        const yl = IB[on - 1], rising = yl <= hor, zlo = rising ? eyeZ + (hor - yl) * dPrev / RH : -1e9;
        if (rising && eyeZ + (hor - yl) * dOut / RH > 3.8) break;
        const cMax = smooth ? (eOK ? LY.EMX[ei] : 4) : (Cl[i] < INF ? Rl[i] : Fl[i]);
        if (cMax < zlo) { /* görünür bir şey yok */ }
        else if (flatS) {   // neredeyse düz çöl karesi: tek parça zemin
          const hc = LY.EAV[ei];
          if (eyeZ > hc) {
            const k = (eyeZ - hc) * RH; clip((Math.max(-1, Math.min(RH + 1, Math.ceil(hor + k / dOut))) | 0), (Math.max(-1, Math.min(RH + 1, Math.ceil(hor + k / dPrev))) | 0));
            for (let v = 0; v < vn; v++) for (let y = VA[v]; y < VB[v]; y++) { const rd = k / (y - hor); buf[y * RW + x] = shadeQ(dcAt(cam.x + rdx * rd, cam.y + rdy * rd), 256, (fogC(rd)) * 256 | 0, false); DEP[y * RW + x] = rd; }
          }
        } else if (smooth) {
          let d = dPrev < 0.05 ? 0.05 : dPrev;
          while (d < dOut && on > 0) {
            const qx = cam.x + rdx * d, qy = cam.y + rdy * d, yy = Math.ceil(hor + (eyeZ - hS(qx, qy)) * RH / d);
            if (yy < RH) {
              clip((Math.max(-1, Math.min(RH + 1, yy)) | 0), (Math.max(-1, Math.min(RH + 1, RH)) | 0));
              if (vn) { const col = shadeQ(dcAt(qx, qy), 256, (fogC(d)) * 256 | 0, false); for (let v = 0; v < vn; v++) for (let y = VA[v]; y < VB[v]; y++) { buf[y * RW + x] = col; DEP[y * RW + x] = d; } }
            }
            d += cam.q ? 0.015 + d * 0.006 : 0.025 + d * 0.013;
          }
        } else {
          const f = Fl[i], c = Cl[i], r = Rl[i], kd = under ? 1 : KD[i];
          if (c < INF && eyeZ > r) {   // çatı üstü (yukarıdan bakınca)
            const k = (eyeZ - r) * RH; clip((Math.max(-1, Math.min(RH + 1, Math.ceil(hor + k / dOut))) | 0), (Math.max(-1, Math.min(RH + 1, Math.ceil(hor + k / dPrev))) | 0));
            const tex = RT[i];
            for (let v = 0; v < vn; v++) for (let y = VA[v]; y < VB[v]; y++) { const rd = k / (y - hor), fx = cam.x + rdx * rd, fy = cam.y + rdy * rd;
              buf[y * RW + x] = shadeQ(tex.d[(((fy - Math.floor(fy)) * 32) & 31) * 32 + (((fx - Math.floor(fx)) * 32) & 31)], (0.95) * 256 | 0, (fogC(rd)) * 256 | 0, false); DEP[y * RW + x] = rd; }
          }
          if (c < INF && eyeZ < c) {   // tavan (alttan)
            const k = (c - eyeZ) * RH; clip((Math.max(-1, Math.min(RH + 1, Math.ceil(hor - k / dPrev))) | 0), (Math.max(-1, Math.min(RH + 1, Math.ceil(hor - k / dOut))) | 0));
            const tex = CT[i];
            for (let v = 0; v < vn; v++) for (let y = VA[v]; y < VB[v]; y++) { const rd = k / (hor - y), fx = cam.x + rdx * rd, fy = cam.y + rdy * rd;
              const t = tex.d[(((fy - Math.floor(fy)) * 32) & 31) * 32 + (((fx - Math.floor(fx)) * 32) & 31)];
              buf[y * RW + x] = under ? shadeQ(t, (lmAt(fx, fy) * 0.85 * flick) * 256 | 0, 0, true) : shadeQ(t, (tex === T.palm ? 1.15 : kd * 0.8) * 256 | 0, (fogC(rd)) * 256 | 0, false); DEP[y * RW + x] = rd; }
          }
          if (eyeZ > f) {   // zemin
            const k = (eyeZ - f) * RH; clip((Math.max(-1, Math.min(RH + 1, Math.ceil(hor + k / dOut))) | 0), (Math.max(-1, Math.min(RH + 1, Math.ceil(hor + k / dPrev))) | 0));
            const tex = FT[i], kk = kd * (f < -0.6 ? 0.86 : f < -0.1 ? 0.93 : 1);
            for (let v = 0; v < vn; v++) for (let y = VA[v]; y < VB[v]; y++) { const rd = k / (y - hor), fx = cam.x + rdx * rd, fy = cam.y + rdy * rd;
              const t = tex.d[(((fy - Math.floor(fy)) * 32) & 31) * 32 + (((fx - Math.floor(fx)) * 32) & 31)];
              buf[y * RW + x] = under ? shadeQ(t, (lmAt(fx, fy) * flick) * 256 | 0, 0, true) : shadeQ(t, (kk) * 256 | 0, (fogC(rd)) * 256 | 0, false); DEP[y * RW + x] = rd; }
          }
        }
        if (dOut > DMAX || on === 0) break;
        // ---- sonraki kareye geç; sınırdaki dikey yüzler: sonraki karenin dolu kısımlarının bu karenin boşluklarına bakan yüzü
        const pi = i, pSmooth = smooth;
        if (tdx < tdy) { tdx += ddx; mx += sx; side = 0; } else { tdy += ddy; my += sy; side = 1; }
        if (rising) {   // sonraki karenin en yüksek noktası açık ışınların altında kalıyorsa yüz çizilmez
          const zlo2 = eyeZ + (hor - yl) * dOut / RH, jj = mx >= 0 && my >= 0 && mx < N && my < N ? my * N + mx : -1;
          let nMax;
          if (under) nMax = 99; else if (jj < 0 || SMg[jj]) { const e2 = (my - X0) * LY.EN + (mx - X0); nMax = e2 >= 0 && e2 < LY.EMN.length ? LY.EMX[e2] : 4; } else nMax = Cl[jj] < INF ? Rl[jj] : Fl[jj];
          if (nMax < zlo2) { dPrev = dOut; continue; }
        }
        const bx = cam.x + rdx * dOut, by = cam.y + rdy * dOut;
        const jIn = mx >= 0 && my >= 0 && mx < N && my < N, j = jIn ? my * N + mx : -1;
        let aLo, aHi, a2 = INF;
        if (pSmooth) { aLo = flatS ? LY.EAV[ei] : hS(bx, by); aHi = INF; } else { aLo = Fl[pi]; aHi = Cl[pi]; if (aHi < INF) a2 = Rl[pi]; }
        let bF, bC = INF, bR = INF, bSm = false;
        if (under && !jIn) bF = 99;
        else if (!under && (!jIn || SMg[j])) {
          const ej = (my - X0) * LY.EN + (mx - X0), fj = ej >= 0 && ej < LY.EMN.length && LY.EMX[ej] - LY.EMN[ej] < 0.08;
          bF = fj ? LY.EAV[ej] : hS(bx, by); bSm = true;
          if (pSmooth && !flatS && !fj) { dPrev = dOut; continue; }
          if (pSmooth && Math.abs(bF - aLo) < 1e-3) { dPrev = dOut; continue; }
        }
        else { bF = Fl[j]; bC = Cl[j]; bR = Rl[j]; }
        let wx = side === 0 ? by : bx; wx -= Math.floor(wx);
        let tx = (wx * 32) | 0; if ((side === 0 && rdx > 0) || (side === 1 && rdy < 0)) tx = 31 - tx;
        const unit = RH / (dOut < 0.03 ? 0.03 : dOut), kS = side ? 0.78 : 1, fog = under ? 0 : fogC(dOut), lt = under ? lmAt(bx - rdx * 0.02, by - rdy * 0.02) * flick : 1;
        const bch = jIn ? G[my][mx] : ' ', ach = pi >= 0 ? G[(pi / N) | 0][pi % N] : ' ', kdA = under || pi < 0 ? 1 : KD[pi];
        for (let pass = 0; pass < 4; pass++) {
          let z0, z1, slab = pass >= 2;
          const lo = pass & 1 ? a2 : aLo, hi = pass & 1 ? INF : aHi;
          if (lo >= INF) continue;
          if (!slab) { z0 = lo; z1 = Math.min(hi, bF); } else { if (bC >= INF) continue; z0 = Math.max(lo, bC); z1 = Math.min(hi, bR); }
          if (!(z1 > z0 + 1e-4)) continue;
          const zTop = Math.min(z1, 60), ya = Math.ceil(hor + (eyeZ - zTop) * unit), yb = Math.ceil(hor + (eyeZ - z0) * unit);
          clip((Math.max(-1, Math.min(RH + 1, ya)) | 0), (Math.max(-1, Math.min(RH + 1, yb)) | 0)); if (!vn) continue;
          // doku seçimi
          let tex, mode = 0, k0 = kS * kdA;   // mode 0: yüz boyunca ger, 1: birim (32 px = 1), 2: kum torbası/siper
          if (under) { tex = bch === 'H' ? T.celik : (ach === 'G' || ach === 'g' || ach === 'Q') ? T.beton : ach === 'r' ? T.tahta : T.earth; z0 = lo; z1 = hi < INF ? hi : z1; }
          else if (slab) { if (bC > 0.5 && bC < 0.99) { tex = T.palm; mode = 1; } else { tex = T.beton; mode = 5; } }
          else if (bch === 'B') { tex = T.beton; z1 = bF; mode = 5; }   // gömülü sığınak: yer üstü kum, siper içi beton
          else if (bch === 'K') { tex = T.bagR; mode = 2; }
          else if (bSm) { tex = T.sand; mode = 4; }
          else if (bch === 'F' || bch === 'M' || bch === 'N') { tex = T.plank; mode = 1; k0 *= 0.9; }
          else if (bch === 'v') { tex = T.basamak; mode = 1; }
          else { tex = T.revet; mode = 3; k0 *= 0.9; }
          const span = Math.max(1e-3, z1 - z0);
          for (let v = 0; v < vn; v++) for (let y = VA[v]; y < VB[v]; y++) {
            const z = eyeZ - (y - hor) / unit;
            let tc, tt = tex;
            if (mode === 0) tc = tex.d[clamp(((z1 - z) / span * 32) | 0, 0, 31) * 32 + tx];
            else if (mode === 4) tc = dcAt(bx, by);
            else if (mode === 1) tc = tex.d[((((bF - z) * 32) | 0) & 31) * 32 + tx];
            else if (mode === 5) tc = z > 0.01 && aHi > 0.5 ? dcAt(bx, by) : tex.d[((((-z) * 32) | 0) & 31) * 32 + tx];
            else if (mode === 2) { if (z >= 0) tc = tex.d[((((bF - z) * 40) | 0) & 31) * 32 + tx]; else { tt = T.revet; tc = tt.d[clamp((-z / 0.9 * 32) | 0, 8, 31) * 32 + tx]; } }
            else tc = tex.d[clamp(((bF - z) / 0.9 * 32) | 0, 0, 31) * 32 + tx];
            buf[y * RW + x] = under ? shadeQ(tc, (lt * kS) * 256 | 0, 0, true) : shadeQ(tc, (k0) * 256 | 0, (fog) * 256 | 0, false); DEP[y * RW + x] = dOut;
          }
        }
        dPrev = dOut;
      }
      if (on) {
        const ra = cam.a + Math.atan(cx * PLANE), ssx = ((((ra / (2 * Math.PI)) % 1) + 1) % 1 * SKY_W) | 0;
        for (let v = 0; v < on; v++) for (let y = IA[v]; y < IB[v]; y++) { buf[y * RW + x] = under ? 0xff000000 : SKY.d[clamp(y + SKY_HOR - hor, 0, SKY_H - 1) * SKY_W + ssx]; DEP[y * RW + x] = 1e9; }
      }
    }
  }

  // shadePx'in tamsayı sürümü: k ve sis 256 ile çarpılmış tamsayı gelir (çağrıda ara sayı/çöp üretmez)
  const HZ0 = HAZE[0], HZ1 = HAZE[1], HZ2 = HAZE[2];
  function shadeQ(c, kq, fq, under) {
    let r = ((c & 255) * kq) >> 8, g = (((c >> 8) & 255) * kq) >> 8, b = (((c >> 16) & 255) * kq) >> 8;
    if (under) { g = (g * 236) >> 8; b = (b * 205) >> 8; }
    else if (fq) { r += ((HZ0 - r) * fq) >> 8; g += ((HZ1 - g) * fq) >> 8; b += ((HZ2 - b) * fq) >> 8; }
    return -16777216 | (b << 16) | (g << 8) | r;
  }
  function shadePx(c, k, fogF, under) {
    let r = c & 255, g = (c >> 8) & 255, b = (c >> 16) & 255;
    if (under) { r = r * k; g = g * k * 0.92; b = b * k * 0.8; }
    else { r = r * k + (HAZE[0] - r * k) * fogF; g = g * k + (HAZE[1] - g * k) * fogF; b = b * k + (HAZE[2] - b * k) * fogF; }
    return pack(r | 0, g | 0, b | 0);
  }

  // Kum tepeli kamp: tek arazi noktasını çizer (sütun dX, açık sınırlar dYL/dCT tamsayı)
  let dX = 0, dYL = 0, dCT = 0, ROCKL = null;
  const DV = new Float64Array(4);   // ışın x/y yönü, göz yüksekliği, örtüye giriş uzaklığı: ondalıklar ayrı dizide (değişken türü değişip kod yeniden derlenmesin)
  const sandMix = (fs, c, w) => pack((fs & 255) + ((c & 255) - (fs & 255)) * w | 0, ((fs >> 8) & 255) + (((c >> 8) & 255) - ((fs >> 8) & 255)) * w | 0, ((fs >> 16) & 255) + (((c >> 16) & 255) - ((fs >> 16) & 255)) * w | 0);
  const DSD = new Float64Array(2), GS = new Float64Array(4);   // duneSamp'e uzaklık ve yükseklik; eğim örnekleri (ara sayı üretmeden)
  function grad4(G, DWg, DRg, qx, qy) {   // G ızgarasında (qx±0,05, qy±0,05) dört çift doğrusal örnek → GS
    const DWm = DWg - 1.001;
    for (let k = 0; k < 4; k++) {
      let gx = (qx + (k === 0 ? 0.05 : k === 1 ? -0.05 : 0)) * DRg, gy = (qy + (k === 2 ? 0.05 : k === 3 ? -0.05 : 0)) * DRg;
      gx = gx < 0 ? 0 : gx > DWm ? DWm : gx; gy = gy < 0 ? 0 : gy > DWm ? DWm : gy;
      const ix = gx | 0, iy = gy | 0, ax = gx - ix, ay = gy - iy, o = iy * DWg + ix;
      GS[k] = (G[o] * (1 - ax) + G[o + 1] * ax) * (1 - ay) + (G[o + DWg] * (1 - ax) + G[o + DWg + 1] * ax) * ay;
    }
  }
  function duneSamp(cam, hor) {
    const d = DSD[0], h = DSD[1], x = dX, E = DV[2], qx = cam.x + DV[0] * d, qy = cam.y + DV[1] * d, yy = hor + (E - h) * RH / d, fog = FOGT[Math.min(1023, (d * 16) | 0)];
    const DWg = WLD.DW, DRg = WLD.DR, icx = qx | 0, icy = qy | 0, fl = icx >= 0 && icy >= 0 && icx < N && icy < N ? WLD.CF[icy * N + icx] : 0;   // kare bayrakları: 1 kaya, 2 çuval, 4 örtü
    const fa = 1 - fog, h0 = HAZE[0] * fog, h1 = HAZE[1] * fog, h2 = HAZE[2] * fog;   // sis (gölgeleme satır içinde)
    const gcx = Math.round(qx * DRg), gcy = Math.round(qy * DRg), cp = (fl & 4) ? WLD.HC[(gcy < 0 ? 0 : gcy > DWg - 1 ? DWg - 1 : gcy) * DWg + (gcx < 0 ? 0 : gcx > DWg - 1 ? DWg - 1 : gcx)] : 0;
    if (!(cp > 0)) DV[3] = 0;
    else {   // sığınağın kum örtüsü: sadece duvar boyunun (1) üstü; altı duvar/iç olarak kalır
      if (DV[3] === 0) DV[3] = d;   // örtüye girildi: yukarıdan bakarken alt sınır girişteki duvar ağzı
      const ya = Math.max(0, Math.ceil(hor + (E - cp) * RH / d)) | 0, yb = Math.min(dYL, dCT, Math.ceil(hor - (1 - E) * RH / (E < 1 ? d : DV[3]))) | 0;
      if (ya < yb) {
        const t = DC[clamp((qy * DCR) | 0, 0, DCW - 1) * DCW + clamp((qx * DCR) | 0, 0, DCW - 1)], ka = 0.97 * fa;
        const col = -16777216 | ((((t >> 16) & 255) * ka + h2) << 16) | ((((t >> 8) & 255) * ka + h1) << 8) | (((t & 255) * ka + h0) | 0);
        for (let y = ya; y < yb; y++) { const o = y * RW + x; if (d < DEP[o]) { buf[o] = col; DEP[o] = d; DUN[o] = d; } }
      }
      if (ya < dCT) dCT = ya;
    }
    if (!(yy < dYL)) return;
    const ya = Math.max(0, Math.ceil(yy)) | 0, ylim = dYL;
    dYL = ya;
    if (h <= 0.004 || ya >= ylim) return;
    const fs = T.floorSand.d[(((qy - Math.floor(qy)) * 32) & 31) * 32 + (((qx - Math.floor(qx)) * 32) & 31)];
    let rock = false;
    if (fl & 1) {   // kaya mı (mdAt'in aynısı: kaya yüksekliği arazinin tepesinde)
      let gx = qx * DRg, gy = qy * DRg; const DWm = DWg - 1.001; gx = gx < 0 ? 0 : gx > DWm ? DWm : gx; gy = gy < 0 ? 0 : gy > DWm ? DWm : gy;
      const ix = gx | 0, iy = gy | 0, ax = gx - ix, ay = gy - iy, o = iy * DWg + ix, RKg = WLD.RK;
      const r = (RKg[o] * (1 - ax) + RKg[o + 1] * ax) * (1 - ay) + (RKg[o + DWg] * (1 - ax) + RKg[o + DWg + 1] * ax) * ay;
      rock = r > 0.004 && r >= h - 1e-3;
    }
    if (rock) {   // kaya: eski kaya dokusu (katmanlar yüksekliğe göre), satır satır; eğime göre ışık
      if (!ROCKL) {   // 64 ışık seviyesinde hazır kaya renkleri
        ROCKL = new Int32Array(64 * 1024);
        for (let l = 0; l < 64; l++) { const k = 0.5 + l / 63 * 0.62; for (let i = 0; i < 1024; i++) { const t = T.rock.d[i]; ROCKL[l * 1024 + i] = pack(Math.min(255, (t & 255) * k) | 0, Math.min(255, ((t >> 8) & 255) * k) | 0, Math.min(255, ((t >> 16) & 255) * k) | 0); } }
      }
      grad4(WLD.HD, DWg, DRg, qx, qy);
      const gx = (GS[0] - GS[1]) / 0.1, gy = (GS[2] - GS[3]) / 0.1, l = Math.sqrt(gx * gx + gy * gy + 1);
      const kb = Math.round(Math.max(0, (gx * 0.5 + gy * 0.35 + 0.8) / l / 1.006) * 63) * 1024;
      const u = (((Math.abs(gx) > Math.abs(gy) ? qy : qx) * 1.3 * 32) | 0) & 31, dz = d / RH;
      const fr = fs & 255, fg = (fs >> 8) & 255, fb = (fs >> 16) & 255;
      for (let y = ya; y < ylim; y++) {
        const o = y * RW + x; if (d >= DEP[o]) continue;
        const z = E - (y - hor) * dz;
        const c = ROCKL[kb + ((((z * 1.7) * 32) | 0) & 31) * 32 + u];
        let r = c & 255, g = (c >> 8) & 255, b = (c >> 16) & 255;
        if (z < 0.1) { const w = (z > 0 ? z : 0) / 0.1; r = (fr + (r - fr) * w) | 0; g = (fg + (g - fg) * w) | 0; b = (fb + (b - fb) * w) | 0; }   // eteği zeminin kum dokusuna karışır
        buf[o] = -16777216 | ((b * fa + h2) << 16) | ((g * fa + h1) << 8) | ((r * fa + h0) | 0); DEP[o] = d; DUN[o] = d;
      }
    } else if ((fl & 2) && h > 0.04 && WLD.inBag(qx, qy)) {   // çuval: kutular olarak ayrıca çizildi; burada sadece arkasını örter
    } else {
      const c0 = DC[clamp((qy * DCR) | 0, 0, DCW - 1) * DCW + clamp((qx * DCR) | 0, 0, DCW - 1)];
      let r = c0 & 255, g = (c0 >> 8) & 255, b = (c0 >> 16) & 255;
      if (h < 0.25) { const w = h / 0.25, fr = fs & 255, fg = (fs >> 8) & 255, fb = (fs >> 16) & 255; r = (fr + (r - fr) * w) | 0; g = (fg + (g - fg) * w) | 0; b = (fb + (b - fb) * w) | 0; }   // eteğinde zeminin kum dokusuna karışır
      const col = -16777216 | ((b * fa + h2) << 16) | ((g * fa + h1) << 8) | ((r * fa + h0) | 0);
      for (let y = ya; y < ylim; y++) { const o = y * RW + x; if (d < DEP[o]) { buf[o] = col; DEP[o] = d; DUN[o] = d; } }
    }
  }

  // Kum tepeli kamp, bir sütun: önden arkaya kare kare yürür. Uzaklıklar sabit tablodan (tamsayı sayaç), ara değerler ortak dizide:
  // bu sayede her adımda ara sayı (çöp) üretilmez, telefonda takılma olmaz.
  const MD0 = 0.06, MC = 0.018 / 0.013, MR = 1.013, MINV = 1 / Math.log(MR), MDN = 290, MDT = new Float64Array(MDN), MS = new Float64Array(2);
  for (let i = 0; i < MDN; i++) MDT[i] = (MD0 + MC) * Math.pow(MR, i) - MC;   // d(i+1) = d(i) + 0,018 + 0,013·d(i)
  const mIdx = (d) => Math.max(0, Math.ceil(Math.log((d + MC) / (MD0 + MC)) * MINV - 1e-9)) | 0;
  function duneMarch(x, cam, hor, E, rdx, rdy) {
    const HG = WLD.HD, DWg = WLD.DW, DRg = WLD.DR, DWm = DWg - 1.001, cut = (2.65 - E) * RH, cx0 = cam.x, cy0 = cam.y;
    dX = x; DV[0] = rdx; DV[1] = rdy; DV[2] = E; DV[3] = 0; dYL = RH; dCT = RH;
    const RMX = WLD.RMX, CF = WLD.CF, irx = 1 / (rdx || 1e-9), iry = 1 / (rdy || 1e-9);
    MS[0] = MD0; MS[1] = 1e9;   // önceki uzaklık, önceki yükseklik
    for (let i = 0; i < MDN; i++) {
      const d = MDT[i];
      if (d >= 46 || !(dYL > 0 && dYL > hor - cut / d)) break;
      const qx = cx0 + rdx * d, qy = cy0 + rdy * d, icx = Math.floor(qx), icy = Math.floor(qy), inMap = icx >= 0 && icy >= 0 && icx < N && icy < N;
      if (inMap) {   // kare kare atla: düz kare tek adımda, görünmeyecek kare hiç örneklenmeden
        const ci = icy * N + icx, top = RMX[ci];
        const dEx = Math.min((rdx > 0 ? icx + 1 - cx0 : icx - cx0) * irx, (rdy > 0 ? icy + 1 - cy0 : icy - cy0) * iry) + 1e-4;
        if (top <= 0.004) { const yy = Math.ceil(hor + E * RH / Math.max(d, dEx - 0.03)); if (yy < dYL) dYL = Math.max(0, yy) | 0; DV[3] = 0; i = Math.max(i, mIdx(dEx) - 1); MS[1] = 1e9; continue; }
        if (hor + (E - top) * RH / (E > top ? dEx : d) >= dYL) { i = Math.max(i, mIdx(dEx) - 1); MS[1] = 1e9; continue; }
      }
      let gx = qx * DRg, gy = qy * DRg; gx = gx < 0 ? 0 : gx > DWm ? DWm : gx; gy = gy < 0 ? 0 : gy > DWm ? DWm : gy;
      let ix = gx | 0, iy = gy | 0, ax = gx - ix, ay = gy - iy, o = iy * DWg + ix;
      const h = (HG[o] * (1 - ax) + HG[o + 1] * ax) * (1 - ay) + (HG[o + DWg] * (1 - ax) + HG[o + DWg + 1] * ax) * ay;
      const hP = MS[1], dP = MS[0];
      if ((h - hP) * RH / d > 2) {   // dik yükselişte sık örnek (ekranda 2 pikselden büyük sıçrama varsa): tarak gibi kenar olmasın
        const n = Math.min(10, Math.ceil((h - hP) * RH / d / 2));
        for (let s = 1; s < n; s++) {
          const ds = dP + (d - dP) * s / n;
          gx = (cx0 + rdx * ds) * DRg; gy = (cy0 + rdy * ds) * DRg; gx = gx < 0 ? 0 : gx > DWm ? DWm : gx; gy = gy < 0 ? 0 : gy > DWm ? DWm : gy;
          ix = gx | 0; iy = gy | 0; ax = gx - ix; ay = gy - iy; o = iy * DWg + ix;
          DSD[0] = ds; DSD[1] = (HG[o] * (1 - ax) + HG[o + 1] * ax) * (1 - ay) + (HG[o + DWg] * (1 - ax) + HG[o + DWg + 1] * ax) * ay; duneSamp(cam, hor);
        }
      }
      if (h > 0.004 || (inMap && (CF[icy * N + icx] & 4))) { DSD[0] = d; DSD[1] = h; duneSamp(cam, hor); }
      else { const yy = Math.ceil(hor + (E - h) * RH / d); if (yy < dYL) dYL = Math.max(0, yy) | 0; DV[3] = 0; }   // düz zemin: sadece açık sınırı ilerlet
      MS[0] = d; MS[1] = h;
    }
  }
  const visible = [];
  let devCam = null;   // ?dev: video/test için dışarıdan verilen kamera
  function render(now) {
    const inGame = !!myId && phase !== 'lobby';
    const c0 = WLD.N / 2, cam = devCam || (inGame ? camera() : { x: c0 + Math.cos(now / 9000) * 9, y: c0 + Math.sin(now / 9000) * 9, a: now / 9000 + Math.PI * 0.75, spec: null });
    const tq = inGame && !devCam ? tremorK(now) : 0;   // top/tank patlaması: hafif, yumuşak titreme
    if (tq) cam.a += Math.sin(now * 0.053) * tq * 0.007;
    const lay = !!WLD.layered, camL = lay ? (cam.L || 0) : 0, DD = !lay && !!WLD.dunes;
    const camCell = WLD.cell(cam.x, cam.y);
    const dirX = Math.cos(cam.a), dirY = Math.sin(cam.a), plX = -dirY * PLANE, plY = dirX * PLANE;
    const bobY = cam === null ? 0 : (me.moving && !cam.spec ? Math.abs(Math.sin(me.bob)) * (me.running ? 3 : 2) : 0);
    const dip = camCell === 'r' ? -4 : 0;
    const hor = (RH / 2 + bobY + dip + (shake > 0.3 ? (Math.random() - 0.5) * shake : 0) + (tq ? (Math.sin(now * 0.047) * 2 + Math.sin(now * 0.083)) * tq : 0) + (cam.hoff || 0)) | 0;
    // gökyüzü
    for (let x = 0; x < RW; x++) {
      const ra = cam.a + Math.atan((2 * x / RW - 1) * PLANE);
      const sx = ((((ra / (2 * Math.PI)) % 1) + 1) % 1 * SKY_W) | 0;
      if (lay) continue;
      for (let y = 0; y <= hor && y < RH; y++) { const sy = clamp(y + SKY_HOR - hor, 0, SKY_H - 1); buf[y * RW + x] = SKY.d[sy * SKY_W + sx]; }
    }
    const eyeZ = cam.z != null ? cam.z : 0.5;
    if (lay) renderLayered(cam, eyeZ, hor, dirX, dirY, plX, plY, camL);
    else if (WLD.smooth) renderSmooth(cam, eyeZ, hor, dirX, dirY, plX, plY);
    else if (WLD.heights) renderTerrainH(cam, eyeZ, hor, dirX, dirY, plX, plY);
    else {
    // Kum tepeli kamp: her pikselin uzaklığı da yazılır, tepeler en sonda uzaklığa göre çizilir
    if (DD) { DEP.fill(1e9, 0, Math.max(0, Math.min(RH, hor + 1)) * RW); DUN.fill(1e9); }
    // zemin + tavan (göz yüksekliği E: kum tepesi/çuval üstünde yükselir)
    const E = eyeZ, rx0 = dirX - plX, ry0 = dirY - plY, rx1 = dirX + plX, ry1 = dirY + plY;
    for (let y = hor + 1; y < RH; y++) {
      const rd = (E * RH) / (y - hor);
      let fx = cam.x + rd * rx0, fy = cam.y + rd * ry0;
      const stx = rd * (rx1 - rx0) / RW, sty = rd * (ry1 - ry0) / RW;
      const fog = Math.min(0.8, Math.pow(rd / 20, 1.3)), uk = Math.max(0.12, 0.9 - rd * 0.1);
      const fa = 1 - fog, h0 = HAZE[0] * fog, h1 = HAZE[1] * fog, h2 = HAZE[2] * fog, ug = uk * 0.92, ub = uk * 0.8;   // gölgeleme burada açık: çağrı/ara sayı yok
      const FE = T.floorEarth.d, FR = T.floorRamp.d, FS = T.floorSand.d;
      for (let x = 0; x < RW; x++, fx += stx, fy += sty) {
        const ix = fx | 0, iy = fy | 0, o = y * RW + x;
        const c = ix >= 0 && iy >= 0 && ix < N && iy < N ? GRID[iy][ix] : '#';
        const ti = (((fy - iy) * 32) & 31) * 32 + (((fx - ix) * 32) & 31);
        if (c === 'u') { const t = FE[ti]; buf[o] = -16777216 | ((((t >> 16) & 255) * ub) << 16) | ((((t >> 8) & 255) * ug) << 8) | (((t & 255) * uk) | 0); }
        else { const t = (c === 'r' ? FR : FS)[ti]; buf[o] = -16777216 | ((((t >> 16) & 255) * fa + h2) << 16) | ((((t >> 8) & 255) * fa + h1) << 8) | (((t & 255) * fa + h0) | 0); }
        if (DD) DEP[o] = rd;
      }
    }
    if (E < 1) for (let y = Math.min(hor - 1, RH - 1); y >= 0; y--) {   // sığınak tavanı (boy 1), göz altındaysa
      const rd = ((1 - E) * RH) / (hor - y);
      let fx = cam.x + rd * rx0, fy = cam.y + rd * ry0;
      const stx = rd * (rx1 - rx0) / RW, sty = rd * (ry1 - ry0) / RW, uk = Math.max(0.12, 0.9 - rd * 0.1) * 0.9, ug = uk * 0.92, ub = uk * 0.8, CE = T.ceil.d;
      for (let x = 0; x < RW; x++, fx += stx, fy += sty) {
        const ix = fx | 0, iy = fy | 0;
        if (ix < 0 || iy < 0 || ix >= N || iy >= N || GRID[iy][ix] !== 'u') continue;
        const t = CE[(((fy - iy) * 32) & 31) * 32 + (((fx - ix) * 32) & 31)], o = y * RW + x;
        buf[o] = -16777216 | ((((t >> 16) & 255) * ub) << 16) | ((((t >> 8) & 255) * ug) << 8) | (((t & 255) * uk) | 0); if (DD) DEP[o] = rd;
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
        if (DD) { if (mx < 0 || my < 0 || mx >= N || my >= N) break; if (c === 'M') { hit = true; break; } continue; }   // kum tepeleri ve kayalar duvar değil
        if (c === '#' || c === 'D' || c === 'R' || c === 'M') { hit = true; break; }
      }
      const pd = hit ? (side === 0 ? tdx - ddx : tdy - ddy) : 64;
      zbuf[x] = pd; tz[x] = 1e9; ttop[x] = RH;
      if (hit) {
        let wx = side === 0 ? cam.y + pd * rdy : cam.x + pd * rdx; wx -= Math.floor(wx);
        let tx = (wx * 32) | 0; if ((side === 0 && rdx > 0) || (side === 1 && rdy < 0)) tx = 31 - tx;
        const under = c === 'M' && from === 'u';
        const tex = c === 'R' ? T.rock : c === 'M' ? (under || (DD && from === 'r') ? T.earth : T.mound) : T.sand;   // kapı yanakları: düz toprak (tahta yok)
        const lh = RH / pd, top = hor - (1 - E) * lh, y0 = Math.max(0, top | 0), y1 = Math.min(RH, (hor + E * lh) | 0);
        const k = (side ? 0.78 : 1) * (under ? Math.max(0.12, 0.9 - pd * 0.1) : 1), fog = under ? 0 : Math.min(0.8, Math.pow(pd / 20, 1.3));
        const TD = tex.d, wa = under ? k : k * (1 - fog), wg = under ? k * 0.92 : wa, wb = under ? k * 0.8 : wa, w0 = under ? 0 : HAZE[0] * fog, w1 = under ? 0 : HAZE[1] * fog, w2 = under ? 0 : HAZE[2] * fog;
        for (let y = y0; y < y1; y++) { const t = TD[((((y - top) / lh) * 32) & 31) * 32 + tx], o = y * RW + x; buf[o] = -16777216 | ((((t >> 16) & 255) * wb + w2) << 16) | ((((t >> 8) & 255) * wg + w1) << 8) | (((t & 255) * wa + w0) | 0); if (DD) DEP[o] = pd; }
      }
      for (let n = nT - 1; n >= 0; n--) {
        const B = tB[n], d0 = tD[n], sd = tS[n];
        // yan perde: zeminden saçağa
        const ex = cam.x + rdx * d0, ey = cam.y + rdy * d0, fog0 = Math.min(0.8, Math.pow(d0 / 20, 1.3));
        let wx = sd === 0 ? ey : ex; wx -= Math.floor(wx);
        let tx = (wx * 32) | 0; if ((sd === 0 && rdx > 0) || (sd === 1 && rdy < 0)) tx = 31 - tx;
        const unit = RH / d0, yb = hor + E * unit, ye = yb - EAVE * unit;
        for (let y = Math.max(0, Math.ceil(ye)), yEnd = Math.min(RH, Math.ceil(yb)); y < yEnd; y++) {
          const ty = clamp(((yb - y) / (EAVE * unit) * 32) | 0, 0, 31);
          buf[y * RW + x] = shadeQ(T.tentSide.d[(31 - ty) * 32 + tx], (sd ? 0.72 : 0.92) * 256 | 0, (fog0) * 256 | 0, false); if (DD) DEP[y * RW + x] = d0;
        }
        // dam: çadırın içinden yürüyerek önden arkaya, görünür en üst sınırı yükselterek
        let topY = ye; const stp = 0.025;
        for (let dd = d0 + stp, lim = d0 + 4; dd < lim; dd += stp) {
          const qx = cam.x + rdx * dd, qy = cam.y + rdy * dd;
          if (qx < B.x0 || qx >= B.x1 || qy < B.y0 || qy >= B.y1) break;
          const yy = hor + (E - tentH(B, qx, qy)) * RH / dd;
          if (yy < topY) {
            const col = roofPx(B, qx, qy, dd);
            for (let y = Math.max(0, Math.ceil(yy)), yEnd = Math.min(RH, Math.ceil(topY)); y < yEnd; y++) { buf[y * RW + x] = col; if (DD) DEP[y * RW + x] = dd; }
            topY = yy;
          }
        }
        if (n === 0) { tz[x] = d0; ttop[x] = Math.max(0, Math.ceil(topY)); }
      }
      if (DD) for (const bg of WLD.BAGS) {   // çuval duvarlar: ön yüz çuval sıraları, üstü çuval
        const ix = 1 / (rdx || 1e-9), iy = 1 / (rdy || 1e-9);
        const ax0 = (bg.x0 - cam.x) * ix, ax1 = (bg.x1 - cam.x) * ix, ay0 = (bg.y0 - cam.y) * iy, ay1 = (bg.y1 - cam.y) * iy;
        const txn = Math.min(ax0, ax1), txf = Math.max(ax0, ax1), tyn = Math.min(ay0, ay1), tyf = Math.max(ay0, ay1);
        const t0 = Math.max(txn, tyn), t1 = Math.min(txf, tyf);
        if (!(t1 > t0) || t1 < 0.03) continue;
        const inside = t0 < 0.03, h = bg.h;   // inside: kamera kutunun üstünde (çuvala çıkmış)
        if (!inside) {
          const entX = txn > tyn, fog = fogOf(t0);
          let wx = entX ? cam.y + rdy * t0 : cam.x + rdx * t0;
          const u = ((wx * 48) | 0) & 31, k = entX ? (rdx < 0 ? 0.95 : 0.78) : (rdy < 0 ? 1 : 0.82);
          const ya = Math.max(0, Math.ceil(hor - (h - E) * RH / t0)), yb = Math.min(RH, Math.ceil(hor + E * RH / t0));   // ön yüz: boy..zemin
          for (let y = ya; y < yb; y++) { const o = y * RW + x; if (t0 < DEP[o]) { const z = E - (y - hor) * t0 / RH; buf[o] = shadeQ(T.bagR.d[((((h - z) * 48) | 0) & 31) * 32 + u], (k) * 256 | 0, (fog) * 256 | 0, false); DEP[o] = t0; DUN[o] = t0; } }
        }
        if (h < E) {   // üstü (göz hizasının altındaysa görünür)
          const kk = (E - h) * RH, ta = Math.max(0, Math.ceil(hor + kk / t1)), tb = Math.min(RH, Math.ceil(hor + kk / Math.max(t0, 0.03)));
          for (let y = ta; y < tb; y++) { const o = y * RW + x, rd = kk / (y - hor); if (rd < DEP[o]) { const fx = cam.x + rdx * rd, fy = cam.y + rdy * rd; buf[o] = shadeQ(T.bagTop.d[((((fy * 32) | 0) & 31) * 32) + (((fx * 32) | 0) & 31)], 256, (fogOf(rd)) * 256 | 0, false); DEP[o] = rd; DUN[o] = rd; } }
        }
      }
      if (DD) for (const rg of WLD.RINGS) {   // yarım daire çuval mevzisi: dış/iç yüz (silindir), üstü
        const ox = cam.x - rg.cx, oy = cam.y - rg.cy, qa = rdx * rdx + rdy * rdy, qb = 2 * (ox * rdx + oy * rdy), oo = ox * ox + oy * oy;
        const Do = qb * qb - 4 * qa * (oo - rg.ro * rg.ro); if (Do <= 0) continue;   // dış çember
        const so = Math.sqrt(Do), o0 = (-qb - so) / (2 * qa), o1 = (-qb + so) / (2 * qa);
        const Di = qb * qb - 4 * qa * (oo - rg.ri * rg.ri), si = Di > 0 ? Math.sqrt(Di) : 0, i0 = (-qb - si) / (2 * qa), i1 = (-qb + si) / (2 * qa);
        const sx = rdx * rg.nx, s0 = ox * rg.nx, ts = Math.abs(sx) > 1e-9 ? -s0 / sx : 0;
        for (let sgi = 0; sgi < (Di > 0 ? 2 : 1); sgi++) {   // halkanın ışın üstündeki parçaları (iç çember varsa iki parça); dizi/kapanış yok
          let a = Di > 0 ? (sgi ? i1 : o0) : o0, b = Di > 0 ? (sgi ? o1 : i0) : o1, ft = sgi ? -1 : 1;   // giriş yüzü: 1 dış, -1 iç, 0 uç
          if (Math.abs(sx) <= 1e-9) { if (s0 < 0) continue; } else if (sx > 0) { if (ts > a) { a = ts; ft = 0; } } else if (ts < b) b = ts;
          if (!(b > a) || b < 0.03) continue;
          const h = rg.h;
          if (a >= 0.03) {   // ön yüz
            const qx = cam.x + rdx * a, qy = cam.y + rdy * a, nxx = ft ? (qx - rg.cx) * ft : -rg.nx, nyy = ft ? (qy - rg.cy) * ft : 0, nl = Math.sqrt(nxx * nxx + nyy * nyy) || 1;
            const k = 0.89 + 0.085 * nxx / nl + 0.09 * nyy / nl, fog = fogOf(a);
            const u = ft ? ((Math.atan2(qy - rg.cy, qx - rg.cx) * rg.ro * 48) | 0) & 31 : ((qy * 48) | 0) & 31;
            const ya = Math.max(0, Math.ceil(hor - (h - E) * RH / a)), yb = Math.min(RH, Math.ceil(hor + E * RH / a));
            for (let y = ya; y < yb; y++) { const o = y * RW + x; if (a < DEP[o]) { const z = E - (y - hor) * a / RH; buf[o] = shadeQ(T.bagR.d[((((h - z) * 48) | 0) & 31) * 32 + u], (k) * 256 | 0, (fog) * 256 | 0, false); DEP[o] = a; DUN[o] = a; } }
          }
          if (h < E) {   // üstü
            const kk = (E - h) * RH, ta = Math.max(0, Math.ceil(hor + kk / b)), tb = Math.min(RH, Math.ceil(hor + kk / Math.max(a, 0.03)));
            for (let y = ta; y < tb; y++) { const o = y * RW + x, rd = kk / (y - hor); if (rd < DEP[o]) { const fx = cam.x + rdx * rd, fy = cam.y + rdy * rd; buf[o] = shadeQ(T.bagTop.d[((((fy * 32) | 0) & 31) * 32) + (((fx * 32) | 0) & 31)], 256, (fogOf(rd)) * 256 | 0, false); DEP[o] = rd; DUN[o] = rd; } }
          }
        }
      }
      if (DD) for (const dr of WLD.DOORS) {   // sığınak girişleri: tahta kasa (lento kirişi + tavan tahtası)
        const ix = 1 / (rdx || 1e-9), iy = 1 / (rdy || 1e-9);
        const ax0 = (dr.x0 - cam.x) * ix, ax1 = (dr.x1 - cam.x) * ix, ay0 = (dr.y0 - cam.y) * iy, ay1 = (dr.y1 - cam.y) * iy;
        const txn = Math.min(ax0, ax1), txf = Math.max(ax0, ax1), tyn = Math.min(ay0, ay1), tyf = Math.max(ay0, ay1);
        const t0 = Math.max(txn, tyn, 0.02), t1 = Math.min(txf, tyf);
        if (!(t1 > t0)) continue;
        const HD = 0.82, entX = txn > tyn;   // girilen yüz: x düzlemi mi
        if ((entX ? 'x' : 'y') === dr.ax && t0 > 0.03) {   // açık yüzden girildi: lento kirişinin ön yüzü
          const ya = Math.max(0, Math.ceil(hor - (1 - E) * RH / t0)), yb = Math.min(RH, Math.ceil(hor - (HD - E) * RH / t0));
          let wx = entX ? cam.y + rdy * t0 : cam.x + rdx * t0; wx -= Math.floor(wx);
          const tx = (wx * 32) | 0, fog = fogOf(t0);
          for (let y = ya; y < yb; y++) { const o = y * RW + x; if (t0 < DEP[o]) { const z = E - (y - hor) * t0 / RH; buf[o] = shadeQ(T.kiris.d[clamp(((1 - z) / (1 - HD) * 32) | 0, 0, 31) * 32 + tx], (entX ? 0.8 : 0.95) * 256 | 0, (fog) * 256 | 0, false); DEP[o] = t0; DUN[o] = t0; } }
        }
        const k = (HD - E) * RH, ya = Math.max(0, Math.ceil(hor - k / t0)), yb = Math.min(RH, Math.ceil(hor - k / t1));   // tavan tahtası (göz altındaysa)
        if (k > 0) for (let y = ya; y < yb; y++) {
          const o = y * RW + x, rd = k / (hor - y); if (rd >= DEP[o]) continue;
          const fx = cam.x + rdx * rd, fy = cam.y + rdy * rd;
          buf[o] = shadeQ(T.ceil.d[((((dr.ax === 'x' ? fx : fy) * 32) | 0) & 31) * 32 + ((((dr.ax === 'x' ? fy : fx) * 32) | 0) & 31)], (0.75) * 256 | 0, (fogOf(rd)) * 256 | 0, false); DEP[o] = rd; DUN[o] = rd;
        }
      }
      if (DD) duneMarch(x, cam, hor, E, rdx, rdy);   // kum tepeleri, kayalar, sığınağa yaslanan kum: önden arkaya
    }
    }
    // sprite'lar
    const sprites = [];
    const myGun = me.gun != null && me.alive && !cam.spec && WLD.GUNS ? WLD.GUNS[me.gun] : null;
    for (const d of DECOR) if ((!lay || (d.L || 0) === camL) && !(myGun && d.k === 'top' && d.x === myGun.x && d.y === myGun.y)) sprites.push({ x: d.x, y: d.y, t: DEC[d.k].t, h: DEC[d.k].h, glow: DEC[d.k].glow, z: d.z });
    if (!lay || camL === 0) {
      for (const sh of shells) {   // uçan mermi: kavis (tepe noktası menzille artar)
        const k = (now - sh.t0) / sh.T; if (k < 0 || k >= 1) continue;
        const x = sh.x0 + (sh.x1 - sh.x0) * k, y = sh.y0 + (sh.y1 - sh.y0) * k, ap = Math.max(4, Math.hypot(sh.x1 - sh.x0, sh.y1 - sh.y0) * 0.22);
        sprites.push({ x, y, t: BOOM.shell, h: 0.12, z: 0.5 + 4 * ap * k * (1 - k), glow: true });
      }
      for (const b of blasts) {
        const age = now - b.t0;
        if (b.muzzle) { if (age < 1400) sprites.push({ x: b.x, y: b.y, t: BOOM.smoke[age < 500 ? 1 : 2], h: 0.6 + age / 1200, z: 0.3 + age / 1400 }); if (age < 90) sprites.push({ x: b.x, y: b.y, t: BOOM.fire[0], h: 0.5, z: 0.25, glow: true }); continue; }
        if (age < 450) sprites.push({ x: b.x, y: b.y, t: BOOM.fire[Math.min(2, (age / 150) | 0)], h: (0.9 + age / 450 * 2.6) * (b.s || 1), z: -0.1, glow: true });
        if (age < 3200) for (let i = 0; i < 3; i++) { const ox = Math.cos(b.seed + i * 2.1) * 0.45, oy = Math.sin(b.seed + i * 2.1) * 0.45; sprites.push({ x: b.x + ox, y: b.y + oy, t: BOOM.flame[((now / 110) + i) & 1], h: (0.42 - i * 0.07) * (age > 2400 ? (3200 - age) / 800 : 1), z: -0.02, glow: true }); }
        if (age > 150 && age < 4800) for (let i = 0; i < 3; i++) { const a2 = (age - 150) / 1000; sprites.push({ x: b.x + Math.cos(b.seed + i) * 0.3, y: b.y + Math.sin(b.seed + i) * 0.3, t: BOOM.smoke[Math.min(2, (a2 / 1.4 + i * 0.3) | 0)], h: (1.2 + a2 * 0.75 + i * 0.3) * (b.s || 1), z: 0.4 + a2 * (0.6 + i * 0.25) + i * 0.4 }); }
        if (age < 700) for (let i = 0; i < 8; i++) { const a3 = b.seed + i * 0.8, r3 = age / 700 * (1.2 + (i % 3) * 0.6), t3 = age / 700; sprites.push({ x: b.x + Math.cos(a3) * r3, y: b.y + Math.sin(a3) * r3, t: BOOM.dirt, h: 0.08, z: 2.4 * t3 * (1 - t3) * (1 + (i % 2)) }); }
      }
      if (myGun) sprites.push({ x: myGun.x + Math.cos(me.a) * gunR, y: myGun.y + Math.sin(me.a) * gunR, t: BOOM.mark, h: 0.5, z: 0.05, glow: true });   // nişan: merminin düşeceği yer
      tanksS.forEach((T, i) => {
        if (i === me.tank && me.alive && !cam.spec) return;
        const rel = angDiff(Math.atan2(cam.y - T.ry, cam.x - T.rx), T.rta), k = ((Math.round(rel / (Math.PI / 8)) % 16) + 16) % 16;
        sprites.push({ x: T.rx, y: T.ry, t: TANK_TEX[T.dead ? 2 : i % 2][k], h: TANK_TH, z: TANK_TZ + tankFloor(T.rx, T.ry, T.rta) - WLD.floorAt(T.rx, T.ry, 0) });
        if (T.dead) for (let j = 0; j < 2; j++) { sprites.push({ x: T.rx + Math.cos(j * 2.5) * 0.4, y: T.ry + Math.sin(j * 2.5) * 0.4, t: BOOM.flame[((now / 120) + j) & 1], h: 0.5, z: 0.9, glow: true }); sprites.push({ x: T.rx, y: T.ry, t: BOOM.smoke[j], h: 1.4 + j * 0.5, z: 1.4 + j * 0.9 + ((now / 900) % 1) * 0.5 }); }
      });
    }
    WLD.MGS.forEach((m, i) => { if (!(me.mount === i && me.alive && !cam.spec) && (!lay || (m.L || 0) === camL)) sprites.push({ x: m.x, y: m.y, t: DEC.maxim.t, h: DEC.maxim.h }); });
    visible.length = 0;
    if (inGame) {
      for (const p of players.values()) {
        if (!p.inRound) continue;
        if (lay && ((p.id === myId ? me.L : p.L) || 0) !== camL) continue;
        const isMe = p.id === myId; if (isMe && (me.alive || !cam.spec)) continue;
        if (cam.spec === p || (p.inTank && p.alive)) continue;   // tanktaki asker görünmez
        const px = isMe ? me.x : p.rx, py = isMe ? me.y : p.ry, pa = isMe ? me.a : p.ra;
        const fx = Math.cos(pa), fy = Math.sin(pa), tcx = cam.x - px, tcy = cam.y - py, tl = Math.hypot(tcx, tcy) || 1;
        const facing = (fx * tcx + fy * tcy) / tl;
        const dir = facing > 0.7 ? 'front' : facing < -0.7 ? 'back' : 'side';
        const flip = dir === 'side' && (fx * plX + fy * plY) < 0;
        let fr = 'idle';
        if (!p.alive) fr = 'dead'; else if (now - p.atkT < 180) fr = 'atk'; else if (p.mv) fr = Math.floor(now / 160) % 2 ? 'walk1' : 'walk2';
        sprites.push({ x: px, y: py, t: doll(lookOf(p), p.w, dir, fr), h: 0.82, flip, p });
      }
      for (const f of puffs) if (!lay || (f.L || 0) === camL) sprites.push({ x: f.x, y: f.y, t: PUFF[f.k], h: 0.16, z: f.z, glow: true });
    }
    const invDet = 1 / (plX * dirY - dirX * plY);
    for (const s of sprites) { const sx = s.x - cam.x, sy = s.y - cam.y; s.tx = invDet * (dirY * sx - dirX * sy); s.ty = invDet * (-plY * sx + plX * sy); }
    sprites.sort((a, b) => b.ty - a.ty);
    for (const s of sprites) {
      if (s.ty <= 0.15) continue;
      const scx = (RW / 2) * (1 + s.tx / s.ty / PLANE);
      const sh = (RH * s.h) / s.ty, sw = sh * s.t.w / s.t.h;
      const bottom = hor + (eyeZ - (WLD.heights || DD ? WLD.floorAt(s.x, s.y, camL) : 0) - (s.z || 0)) * RH / s.ty, top = bottom - sh;
      const x0 = Math.max(0, (scx - sw / 2) | 0), x1 = Math.min(RW, (scx + sw / 2) | 0);
      const y0 = Math.max(0, top | 0), y1 = Math.min(RH, bottom | 0);
      const under = lay ? camL === 1 : WLD.cell(s.x, s.y) === 'u';
      let k = s.glow ? 1 : under ? Math.max(0.15, 0.95 - s.ty * 0.1) : 1, fog = s.glow || under ? 0 : Math.min(0.75, Math.pow(s.ty / 20, 1.3));
      if (lay) { fog = under || s.glow ? 0 : fogC(s.ty); if (!s.glow) { if (under) k = lmAt(s.x, s.y); else { const ci = Math.floor(s.y) * WLD.N + Math.floor(s.x); k = ci >= 0 && ci < LY.KD.length ? LY.KD[ci] : 1; } } }
      let seen = false;
      for (let x = x0; x < x1; x++) {
        if (DD) {   // kamp: piksel piksel uzaklık (yükseltiden bakınca duvar/çadır/tepe üstünden görünür)
          let any = false; let tx = (((x - (scx - sw / 2)) / sw) * s.t.w) | 0; if (s.flip) tx = s.t.w - 1 - tx;
          for (let y = y0; y < y1; y++) { const o = y * RW + x; if (s.ty >= DEP[o]) continue; const ty = (((y - top) / sh) * s.t.h) | 0, c = s.t.d[ty * s.t.w + tx]; if ((c >>> 24) > 128) { buf[o] = shadeQ(c, (k) * 256 | 0, (fog) * 256 | 0, under && !s.glow); any = true; } }
          if (any) seen = true; continue;
        }
        if (s.ty >= zbuf[x]) continue;
        if (lay) {
          let any = false; let tx = (((x - (scx - sw / 2)) / sw) * s.t.w) | 0; if (s.flip) tx = s.t.w - 1 - tx;
          for (let y = y0; y < y1; y++) { if (s.ty >= DEP[y * RW + x]) continue; const ty = (((y - top) / sh) * s.t.h) | 0, c = s.t.d[ty * s.t.w + tx]; if ((c >>> 24) > 128) { buf[y * RW + x] = shadeQ(c, (k) * 256 | 0, (fog) * 256 | 0, under && !s.glow); any = true; } }
          if (any) seen = true; continue;
        }
        const yLim = WLD.smooth ? Math.min(y1, ylimB(x, s.ty)) : WLD.heights ? Math.min(y1, ylimAt(x, s.ty)) : s.ty > tz[x] ? Math.min(y1, ttop[x]) : y1;
        if (yLim <= y0) continue;
        seen = true;
        let tx = (((x - (scx - sw / 2)) / sw) * s.t.w) | 0; if (s.flip) tx = s.t.w - 1 - tx;
        for (let y = y0; y < yLim; y++) {
          if (DD && DUN[y * RW + x] <= s.ty) continue;   // kum tepesinin arkasında
          const ty = (((y - top) / sh) * s.t.h) | 0, c = s.t.d[ty * s.t.w + tx];
          if ((c >>> 24) > 128) buf[y * RW + x] = shadeQ(c, (k) * 256 | 0, (fog) * 256 | 0, under && !s.glow);
        }
      }
      if (s.p && seen && s.p.alive && s.ty < 16) visible.push({ p: s.p, x: scx, y: top, d: s.ty });
    }
    vctx.putImageData(img, 0, 0);
    if (inGame && me.alive) drawWeapon(now);
    if (hurt > 0) { vctx.fillStyle = 'rgba(180,20,20,' + (hurt * 0.3).toFixed(2) + ')'; vctx.fillRect(0, 0, RW, RH); }
    if (now - layerFade < 260) { vctx.fillStyle = 'rgba(0,0,0,' + (1 - (now - layerFade) / 260).toFixed(2) + ')'; vctx.fillRect(0, 0, RW, RH); }
    drawUI(now, inGame, cam);
  }

  // Birinci şahıs silah: 3B modelden çizilmiş piksel sprite'lar (karakter başına bir şerit, yarım çözünürlük, kenarlarda pay)
  const FP = { W: 180, H: 110, M: 10, idx: { tabanca: 0, tufek: 1, makineli: 2, tekatim: 3, cifte: 4, mitralyoz: 7 },   // 5: çifte kırık (doldurma)
    muzzle: { A: { tabanca: [96.3, 57.0], tufek: [94.2, 58.9], makineli: [93.6, 60.9], tekatim: [93.0, 57.4], cifte: [95.3, 59.6], mitralyoz: [89.6, 64.9] },
              B: { tabanca: [95.8, 56.5], tufek: [94.1, 58.8], makineli: [94.4, 57.6], tekatim: [92.9, 57.4], cifte: [95.3, 59.6], mitralyoz: [89.6, 64.9] } },
    img: {} };
  for (const k of ['lawrence', 'bedeviA', 'kuscubasi', 'bedeviB']) { const im = new Image(); im.src = 'fp/fp_' + k + '.png?v=4'; FP.img[k] = im; }
  // Rollerin birinci şahıs kolları: Kuşçubaşı'nın üniforma renkleri (açık/gölge/koyu) role göre boyanır
  FP.img.kuscubasi.addEventListener('load', () => {
    const im = FP.img.kuscubasi, W = im.naturalWidth, H = im.naturalHeight, src = [[207, 189, 124], [164, 150, 98], [121, 111, 73]];
    const base = { ingiliz: [214, 192, 140], hintli: [198, 176, 118], osmanli: [166, 154, 98], cerkes: [72, 66, 62] };
    const c0 = document.createElement('canvas'); c0.width = W; c0.height = H; const g0 = c0.getContext('2d'); g0.drawImage(im, 0, 0); const d0 = g0.getImageData(0, 0, W, H);
    for (const [k, b] of Object.entries(base)) {
      const tg = [b, b.map((v) => Math.round(v * 0.79)), b.map((v) => Math.round(v * 0.585))];
      const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), d = g.createImageData(W, H), a = d.data, o = d0.data;
      for (let i = 0; i < a.length; i += 4) {
        a[i] = o[i]; a[i + 1] = o[i + 1]; a[i + 2] = o[i + 2]; a[i + 3] = o[i + 3];
        for (let j = 0; j < 3; j++) if (Math.abs(o[i] - src[j][0]) + Math.abs(o[i + 1] - src[j][1]) + Math.abs(o[i + 2] - src[j][2]) < 14) { a[i] = tg[j][0]; a[i + 1] = tg[j][1]; a[i + 2] = tg[j][2]; break; }
      }
      g.putImageData(d, 0, 0); c.complete = true; c.naturalWidth = W; FP.img[k] = c;
    }
  });
  function drawWeaponSprite(p, now) {
    const lk = lookOf(p), im = FP.img[lk] || FP.img[FP_SHEET[lk]]; if (!im || !im.complete || !im.naturalWidth) return false;
    const w = me.mount != null ? 'mitralyoz' : p.w, team = p.team === 'B' ? 'B' : 'A', g = vctx, t = now - me.atkT;
    const bx = me.moving ? Math.sin(me.bob) * 4 : 0, by = me.moving ? Math.abs(Math.cos(me.bob)) * 4 : 0;
    let fi = FP.idx[w] != null ? FP.idx[w] : 0, dx = 0, dy = 0, flash = 0;
    if (w === 'cifte') {   // sert geri tepme; iki atıştan sonra namlu kırılır, fişek değişir, kapanır
      dy = t < 140 ? 13 * (1 - t / 140) : 0; flash = t < 75 ? 11 : 0;
      const R = WEAPONS.cifte.reload;
      if ((me.shots || 0) >= WEAPONS.cifte.mag && t > 300 && t < R) { const k = (t - 300) / (R - 300), s = Math.sin(k * Math.PI); if (k < 0.85) fi = 5; dy += s * 16; dx = s * 5; }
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
  function drawGunView(now) {   // sahra topu: kalkan plakaları ve namlu (menzil arttıkça namlu kalkar)
    const g = vctx, t = now - gunLast, el = (gunR - BB.GUN.minR) / (BB.GUN.maxR - BB.GUN.minR), rec = t < 260 ? 10 * (1 - t / 260) : 0;
    const P = (c, pts) => { g.fillStyle = c; g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.closePath(); g.fill(); };
    const top = 112 - el * 26 + rec, cxv = RW / 2;
    P('#3c3a2c', [cxv - 15, RH + 2, cxv + 15, RH + 2, cxv + 6, top, cxv - 6, top]);   // namlu
    P('#56533e', [cxv - 11, RH + 2, cxv - 3, RH + 2, cxv - 3, top + 2, cxv - 5, top]);
    P('#222018', [cxv - 6, top, cxv + 6, top, cxv + 5, top + 3, cxv - 5, top + 3]);
    P('#4a4834', [0, RH, 0, 118 + rec * 0.4, 70, 110 + rec * 0.4, 128, 126, 132, RH]);   // sol kalkan
    P('#4a4834', [RW, RH, RW, 118 + rec * 0.4, RW - 70, 110 + rec * 0.4, RW - 128, 126, RW - 132, RH]);   // sağ kalkan
    P('#5e5c44', [0, 118 + rec * 0.4, 70, 110 + rec * 0.4, 72, 114 + rec * 0.4, 0, 122 + rec * 0.4]); P('#5e5c44', [RW, 118 + rec * 0.4, RW - 70, 110 + rec * 0.4, RW - 72, 114 + rec * 0.4, RW, 122 + rec * 0.4]);
    g.fillStyle = '#2a281e'; for (let i = 0; i < 6; i++) { g.fillRect(10 + i * 19, 130 + rec * 0.4, 2, 2); g.fillRect(RW - 12 - i * 19, 130 + rec * 0.4, 2, 2); }
    if (t < 80) { g.fillStyle = '#fff3a0'; g.fillRect(cxv - 9, top - 12, 18, 12); g.fillStyle = '#ffb040'; g.fillRect(cxv - 14, top - 7, 28, 5); }
  }
  function drawTankView(now) {   // tank içi: perçinli zırh, görüş yarığı, 6 librelik topun kuyruğu
    const g = vctx, t = now - tankLast, rec = t < 220 ? 8 * (1 - t / 220) : 0;
    g.fillStyle = '#2e2a22'; g.fillRect(0, 0, RW, 30); g.fillRect(0, 132, RW, RH - 132); g.fillRect(0, 0, 22, RH); g.fillRect(RW - 22, 0, 22, RH);
    g.fillStyle = '#3e392e'; g.fillRect(22, 26, RW - 44, 4); g.fillRect(22, 132, RW - 44, 4);
    g.fillStyle = '#1a1712'; for (let x = 30; x < RW - 22; x += 22) { g.fillRect(x, 12, 3, 3); g.fillRect(x, 150, 3, 3); }
    g.fillStyle = '#4a4436'; g.fillRect(RW / 2 - 20, 140 + rec, 40, RH - 140); g.fillStyle = '#5c5644'; g.fillRect(RW / 2 - 14, 128 + rec, 28, 14); g.fillStyle = '#26231c'; g.fillRect(RW / 2 - 5, 131 + rec, 10, 8);
    if (t < 90) { g.fillStyle = 'rgba(255,230,150,0.35)'; g.fillRect(22, 30, RW - 44, 102); }
  }
  function drawWeapon(now) {
    const p = myP(); if (!p) return;
    if (me.tank != null && me.alive) { drawTankView(now); return; }
    if (me.gun != null && me.alive) { drawGunView(now); return; }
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
  function minimapBase(L, team) {
    const c = document.createElement('canvas'); c.width = N; c.height = N; const g = c.getContext('2d');
    if (WLD.layered) {
      const col = L ? { '#': '#2a1c12', t: '#9a7048', r: '#b48a5a', '^': '#e05a3a', h: '#8a6a44', G: '#7a7e78', Q: '#4a4e44', H: '#3a3a36', g: '#8a8070' }
        : { ',': '#d8a868', ' ': '#a8783e', '.': '#e0b070', S: '#5a4430', F: '#7e6242', K: '#b49c6c', w: '#8a8a84', B: '#a07a4a', b: '#8a6a44', o: '#6a5a46', P: '#6a7a3a', C: '#6a7a3a', M: '#c8a060', N: '#c8a060', A: '#a07a52', 1: '#a07a52', 2: '#8a6a48', v: '#e05a3a', E: '#e8c890' };
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const ch = WLD.G[L][y][x]; g.fillStyle = col[ch] || '#e0b070'; if (!L && ch === ',' && WLD.F[0][y * N + x] > 1.2) g.fillStyle = '#b07c44'; g.fillRect(x, y, 1, 1); }
      if (team) {   // düşman tarafı bilinmiyor: kapalı, taralı
        const y0 = team === 'A' ? 0 : N / 2, y1 = team === 'A' ? N / 2 : N;
        g.fillStyle = '#4a3622'; g.fillRect(0, y0, N, y1 - y0);
        g.fillStyle = '#5a4430'; for (let y = y0; y < y1; y++) for (let x = (y % 4); x < N; x += 4) g.fillRect(x, y, 1, 1);
        g.fillStyle = '#e0c080'; g.fillRect(0, N / 2 - 0.5, N, 1);
      }
      return c;
    }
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
      if (me.tank != null && tanksS[me.tank]) {
        const rl = clamp((now - tankLast) / BB.TANK.cd, 0, 1), T = tanksS[me.tank];
        txt(BB.TANK.models[me.tank % 2] + ' · zırh ' + Math.max(0, T.hp) + '/' + BB.TANK.hp + ' · ' + (rl < 1 ? 'dolduruluyor…' : 'HAZIR'), cx, 12 * dpr + fs * 3.9, fs * 0.95, rl < 1 ? '#f3c76b' : '#8ae08a');
        txt('ileri/geri: sür · sağ/sol: dön · ekranı kaydır: nişan', cx, 12 * dpr + fs * 5.0, fs * 0.7, '#f6e7c8');
      }
      if (me.gun != null) {
        const rl = clamp((now - gunLast) / BB.GUN.cd, 0, 1);
        txt(BB.GUN.models[mp.team === 'B' ? 1 : 0] + ' · menzil ' + Math.round(gunR) + ' m · ' + (rl < 1 ? 'dolduruluyor…' : 'HAZIR'), cx, 12 * dpr + fs * 3.9, fs * 0.95, rl < 1 ? '#f3c76b' : '#8ae08a');
        txt('ileri/geri: menzil · sağ/sol: yön', cx, 12 * dpr + fs * 5.0, fs * 0.7, '#f6e7c8');
      }
    }
    // skor + süre
    const mm = Math.floor(roundLeft / 60000), ss = Math.floor((roundLeft % 60000) / 1000);
    txt(TEAMS.A.name + ' ' + score.A, cx - fs * 1.2, 12 * dpr + fs * 0.4, fs * 0.9, TEAMS.A.color, 'right');
    txt(score.B + ' ' + TEAMS.B.name, cx + fs * 1.2, 12 * dpr + fs * 0.4, fs * 0.9, TEAMS.B.color, 'left');
    txt('–', cx, 12 * dpr + fs * 0.4, fs * 0.9, '#f6e7c8');
    if (phase === 'playing') txt(mm + ':' + String(ss).padStart(2, '0'), cx, 12 * dpr + fs * 1.5, fs * 0.8, '#f6e7c8');
    const alive = (t) => [...players.values()].filter((p) => p.team === t && p.alive && p.inRound).length;
    const dots = (n) => (n > 12 ? n + ' ●' : '●'.repeat(n));   // 30'a 30'da sayı
    txt(dots(alive('A')), cx - fs * 1.2, 12 * dpr + fs * 2.5, fs * 0.6, TEAMS.A.color, 'right');
    txt(dots(alive('B')), cx + fs * 1.2, 12 * dpr + fs * 2.5, fs * 0.6, TEAMS.B.color, 'left');
    // küçük harita (sadece takım arkadaşları); Cephe'de oyun alanına yakın, karşı tarafın yarısı kapalı; dokununca büyür
    const mL = WLD.layered ? (cam.L || 0) : 0, mTeam = WLD.layered && mp ? mp.team : '';
    if (!miniC || miniC.L !== mL || miniC.team !== mTeam) { miniC = minimapBase(mL, mTeam); miniC.L = mL; miniC.team = mTeam; }
    const bigM = bigMap && !msg, VW0 = WLD.layered ? [14, 8, 50, 62] : [0, 0, N, N];   // görünen bölge (x, y, en, boy)
    const mh = Math.round(Math.min(ui.width, ui.height) * (bigM ? 0.88 : WLD.layered ? 0.36 : 0.22)), k = mh / VW0[3], mw = Math.round(VW0[2] * k);
    const mx = bigM ? Math.round((ui.width - mw) / 2) : 8 * dpr, my = bigM ? Math.round((ui.height - mh) / 2) - 6 * dpr : 8 * dpr;
    const MX = (x) => mx + (x - VW0[0]) * k, MY = (y) => my + (y - VW0[1]) * k;
    { const hit = $('mapHit'), want = bigM ? [0, 0, innerWidth, innerHeight] : [offX + mx / dpr, offY + my / dpr, mw / dpr, mh / dpr], key = want.map(Math.round).join(',');
      if (hit.dataset.k !== key) { hit.dataset.k = key; Object.assign(hit.style, { left: want[0] + 'px', top: want[1] + 'px', width: want[2] + 'px', height: want[3] + 'px' }); } }
    if (bigM) { g.fillStyle = 'rgba(20,14,10,0.72)'; g.fillRect(0, 0, ui.width, ui.height); }
    g.globalAlpha = bigM ? 1 : 0.92; g.imageSmoothingEnabled = false; g.drawImage(miniC, VW0[0], VW0[1], VW0[2], VW0[3], mx, my, mw, mh); g.globalAlpha = 1;
    g.strokeStyle = '#1a120c'; g.lineWidth = 2 * dpr; g.strokeRect(mx, my, mw, mh);
    if (WLD.LABELS && bigM) for (const lb of WLD.LABELS) {   // yer adları (sadece kendi tarafında)
      if ((lb.L || 0) !== mL || (mTeam && (mTeam === 'A') !== (lb.y > N / 2))) continue;
      txt(lb.t, MX(lb.x), MY(lb.y), fs * 0.8, '#fff6dc');
    }
    if (WLD.layered && !mL) for (const m of WLD.MGS) if (!mTeam || (mTeam === 'A') === (m.y > N / 2)) { const sz = (bigM ? 7 : 4) * dpr; g.fillStyle = '#2a2420'; g.fillRect(MX(m.x) - sz / 2, MY(m.y) - sz / 2, sz, sz); }   // kendi mitralyözlerin
    for (const p of players.values()) {
      if (!p.inRound || !p.alive || !mp || p.team !== mp.team) continue;
      if (WLD.layered && ((p.id === myId ? me.L : p.L) || 0) !== mL) continue;
      const px = p.id === myId ? me.x : p.rx, py = p.id === myId ? me.y : p.ry, dsz = (bigM ? 6 : 4) * dpr;
      g.fillStyle = p.id === myId ? '#ffffff' : TEAMS[p.team].color; g.fillRect(MX(px) - dsz / 2, MY(py) - dsz / 2, dsz, dsz);
    }
    if (me.alive) { g.strokeStyle = '#fff'; g.lineWidth = (bigM ? 2 : 1) * dpr; g.beginPath(); g.moveTo(MX(me.x), MY(me.y)); g.lineTo(MX(me.x + Math.cos(me.a) * 3), MY(me.y + Math.sin(me.a) * 3)); g.stroke(); }
    if (me.alive && me.gun != null && WLD.GUNS) {   // topta: merminin düşeceği yer (karşı tarafa düşse de işaret görünür)
      const G0 = WLD.GUNS[me.gun], hx = MX(G0.x + Math.cos(me.a) * gunR), hy = MY(G0.y + Math.sin(me.a) * gunR), r0 = 3 * dpr;
      g.strokeStyle = '#ff3a2a'; g.lineWidth = 1.5 * dpr; g.setLineDash([3 * dpr, 3 * dpr]); g.beginPath(); g.moveTo(MX(G0.x), MY(G0.y)); g.lineTo(hx, hy); g.stroke(); g.setLineDash([]);
      g.beginPath(); g.moveTo(hx - r0, hy - r0); g.lineTo(hx + r0, hy + r0); g.moveTo(hx + r0, hy - r0); g.lineTo(hx - r0, hy + r0); g.stroke();
    }
    tanksS.forEach((T, i) => { if (mL || (mTeam && i !== me.tank && (mTeam === 'A') !== (T.ry > N / 2))) return; const sz = (bigM ? 10 : 7) * dpr; g.fillStyle = T.dead ? '#3a3430' : i === me.tank ? '#ffffff' : '#c8b88a'; g.fillRect(MX(T.rx) - sz / 2, MY(T.ry) - sz / 2, sz, sz); g.strokeStyle = '#1a120c'; g.lineWidth = dpr; g.strokeRect(MX(T.rx) - sz / 2, MY(T.ry) - sz / 2, sz, sz); });
    for (const b of blasts) if (!b.muzzle && now - b.t0 < 2500 && !mL) { g.fillStyle = '#ff8a2a'; g.fillRect(MX(b.x) - 2 * dpr, MY(b.y) - 2 * dpr, 4 * dpr, 4 * dpr); }
    if (bigM) txt('Kapatmak için dokun (M)', ui.width / 2, Math.min(ui.height - 10 * dpr, my + mh + 12 * dpr), fs * 0.8, '#f6e7c8');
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
  window.__bb = { me, players, doll, FP, blasts, shells, tanksS, TANK_TEX, get phase() { return phase; }, tremor: () => tremorK(performance.now()), set gunR(v) { gunR = v; } };
  if (DEV) window.BBdev = { setWorld, time(c, n = 5) { devCam = c; const t0 = performance.now(); for (let i = 0; i < n; i++) render(performance.now()); devCam = null; return (performance.now() - t0) / n; }, shot(c) { devCam = c; render(performance.now()); devCam = null; return view.toDataURL('image/png'); },
    raw(c) { devCam = c; render(performance.now()); devCam = null; return Array.from(new Uint8Array(img.data.buffer)); } };
})();
