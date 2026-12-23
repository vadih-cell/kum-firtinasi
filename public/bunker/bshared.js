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
    '#.a.Muuuuurr....',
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

  // ---------- Deneme Alanı: yumuşak kum tepeleri (dik = çıkılmaz, yayvan = üstüne çıkılır) + mitralyöz yuvaları ----------
  const DEMO_LEFT = Array.from({ length: 32 }, (_, y) => {
    const r = [...'................'];
    if ([8, 12, 16, 20, 24].includes(y)) r[3] = 'a';
    return r.join('');
  });
  const sm = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
  function demoH(x, y) {   // sol yarıda tanımlı, sağa aynalanır; duvar boyu 1
    const xm = x < 16 ? x : 32 - x;
    const e = Math.max(1.7 - xm, 1.7 - y, y - 30.3);
    let h = 2.6 * sm(e / 1.2);                                                        // çevredeki yüksek, dik kumullar
    for (const [cx, cy, R] of [[7.5, 6.5, 1.9], [7.5, 25.5, 1.9], [15.6, 16, 2.3]])   // dik kum tepeleri (tepe 1,5): çıkılmaz
      h = Math.max(h, 1.5 * sm((R - Math.hypot(xm - cx, (y - cy) * 0.85)) / 1.3));
    for (const [cx, cy, R] of [[10.2, 11.2, 3.3], [10.2, 20.8, 3.3]])                  // yayvan kum tepeleri (tepe 0,85): üstüne çıkılır
      h = Math.max(h, 0.85 * sm((R - Math.hypot(xm - cx, (y - cy) * 1.1)) / R));
    return h + 0.06 * Math.max(0, Math.sin(xm * 1.7 + 0.4) * Math.sin(y * 1.3));     // küçük dalgalanma
  }
  // Çöl Kampı arazisi (sol yarıda tanımlı, sağa aynalanır): kum tepeleri, kayalar, sığınağa yaslanan kum ve sığınağın kum örtüsü
  const KAMP_ROCKS = [   // [x, y, yarıçap, boy]: taş duvar blokları yerine yuvarlak, düzensiz kaya kümeleri
    [14.0, 3.5, 0.95, 1.15], [13.8, 4.6, 0.9, 1.35], [14.2, 5.7, 1.0, 1.05], [13.9, 6.8, 0.85, 1.25], [14.1, 8.0, 0.9, 0.95],
    [14.1, 22.5, 0.9, 1.0], [13.9, 23.6, 0.95, 1.3], [14.2, 24.7, 0.9, 1.1], [13.8, 25.9, 1.0, 1.4], [14.1, 27.0, 0.9, 1.05], [14.0, 28.2, 0.85, 1.2],
    [14.5, 15.6, 0.75, 1.1], [14.4, 16.6, 0.7, 0.95],
  ];
  const KAMP_BUNKER = [4, 9, 11, 20];   // sığınağın dış çerçevesi (x0, y0, x1, y1)
  function kampParts(x, y) {
    const xm = x < 16 ? x : 32 - x;
    let dune = 2.6 * sm(Math.max(1.7 - xm, 1.7 - y, y - 30.3) / 1.2);                                         // sınır kum tepesi
    for (const [cx, cy] of [[10, 3], [10, 28]]) dune = Math.max(dune, 1.125 * sm((1.85 - Math.hypot(xm - cx, (y - cy) * 0.9)) / 1.75));   // iç kum tepeleri: yayvan, üstüne çıkılır (en dik eğim ~0,96)
    let rock = 0;
    for (const [cx, cy, R, H] of KAMP_ROCKS) { const q = 1 - ((xm - cx) ** 2 + ((y - cy) * 0.85) ** 2) / (R * R); if (q > 0) rock = Math.max(rock, H * sm(q / 0.3)); }   // dik yamaçlı, üstü düzce kaya
    if (rock > 0.2) rock += 0.05 * Math.sin(xm * 6.1 + y * 2.3) * Math.sin(y * 5.7 - xm * 1.9);           // pürüz
    const [x0, y0, x1, y1] = KAMP_BUNKER, ex = Math.max(x0 - xm, 0, xm - x1), ey = Math.max(y0 - y, 0, y - y1), out = Math.hypot(ex, ey);
    const inn = out > 0 ? 0 : Math.min(xm - x0, x1 - xm, y - y0, y1 - y);                                     // çerçevenin içinde kenara uzaklık
    let berm = out > 0 ? 0.4 * (1 - sm(out / 0.35)) : inn < 0.5 ? 0.4 : 0;                                    // duvara yaslanan kum (duvarın dış yarısına kadar)
    const nS = y > 19.5 && Math.abs(xm - 7.5) < 1.35, nE = xm > 10.5 && Math.abs(y - 13.5) < 1.35;
    if ((nS && Math.abs(xm - 7.5) < 0.505) || (nE && Math.abs(y - 13.5) < 0.505)) berm = 0;                  // giriş kesimi, kapı genişliğinde
    berm = Math.max(berm, kampBags(xm, y));                                                                   // doğu girişi: çuval duvarlar ve mitralyöz siperi
    return { dune, rock, berm };
  }
  const kampDuneH = (x, y) => { const p = kampParts(x, y); return Math.max(p.dune, p.rock, p.berm); };
  const kampRock = (x, y) => kampParts(x, y).rock;
  // Doğu girişi (sol yarıda): kapıya yaslanan yarım daire, alçak çuval mitralyöz mevzisi. Nişancı göz hizası (0,5) çuvalın (0,36) üstünde:
  // mitralyöz döndüğü her açıda (±75°) üstünden ateş eder. Çuvalın üstüne çıkılır. Halka: [merkez x, y, iç yarıçap, dış yarıçap, boy] (doğuya bakar)
  const KAMP_BAGS_L = [];
  const KAMP_RINGS_L = [[11.0, 13.5, 0.95, 1.3, 0.36]];
  function kampBags(xm, y) {
    let h = 0;
    for (const [a, b, c, d, hh] of KAMP_BAGS_L) if (xm >= a && xm <= c && y >= b && y <= d) h = Math.max(h, hh);
    for (const [cx, cy, ri, ro, hh] of KAMP_RINGS_L) { const r = Math.hypot(xm - cx, y - cy); if (xm >= cx && r >= ri && r <= ro) h = Math.max(h, hh); }
    return h;
  }
  // giriş kesiminin iki yanındaki kum yığını tahta perdeyle tutulur (sadece görüntü: malzeme)
  const kampTimber = (x, y) => {   // 2: güney girişinin perdesi (yüzü x sabit), 3: doğu girişinin (yüzü y sabit)
    const xm = x < 16 ? x : 32 - x;
    if (y > 19.9 && y < 21.05 && Math.abs(Math.abs(xm - 7.5) - 0.56) < 0.12) return 2;
    return 0;
  };
  const KAMP_DOORS_L = [{ x: 10, y: 13, ax: 'x' }, { x: 7, y: 19, ax: 'y' }];   // duvardaki giriş kareleri: tahta kasa (direk, lento, tavan)
  const KAMP_MG_L = [{ x: 11.72, y: 13.5, a: 0 }];   // doğu girişindeki mitralyöz (karşı tarafa bakar)
  function kampCap(x, y) {   // sığınağın üstü: duvar boyundan (1) ortaya doğru hafif kabaran kum örtü; dışarıda 0
    const xm = x < 16 ? x : 32 - x, [x0, y0, x1, y1] = KAMP_BUNKER;
    if (xm < x0 || xm > x1 || y < y0 || y > y1) return 0;
    const s = sm(Math.min(xm - x0, x1 - xm, (y - y0) * 0.8, (y1 - y) * 0.8) / 1.3);
    return 1.0 + s * (0.42 + 0.03 * Math.sin(xm * 2.3) * Math.sin(y * 1.9));
  }
  const DEMO_DECOR_L = [{ x: 5.5, y: 3.2, k: 'cali' }, { x: 12.5, y: 27.8, k: 'tas' }, { x: 4.8, y: 29, k: 'cali' }, { x: 13.4, y: 4.6, k: 'tas' }];
  const DEMO_MG_L = [{ x: 10.6, y: 11.2, a: 0 }, { x: 10.6, y: 20.8, a: 0 }];   // tepelerin üstünde, düşmana bakar

  // ---------- Dünya kurucu: harita + zemin yükseklikleri + çarpışma/görüş kuralları ----------
  // Tek kural: her karenin bir zemin yüksekliği var (duvar boyu 1, göz zeminden 0,5 yukarıda).
  // Yürürken dünyanın tırmanma sınırı kadar yukarı çıkılır, aşağı inmek serbest. Düz haritada hepsi 0 olduğundan eski davranışla aynıdır.
  const N = 32;
  const SOLID = { '#': 1, D: 1, R: 1, T: 1, M: 1 };
  const STEP = 0.5, EYE = 0.5;
  const TEAM_SIZE = 10;   // takım başına en çok oyuncu (10'a 10)
  function makeWorld(def) {
    const MAP = def.left.map((r) => r + [...r].reverse().join('').replace(/a/g, 'b'));
    const SPAWNS = { A: [], B: [] };
    const GRID = MAP.map((row, y) => [...row].map((ch, x) => {
      if (ch === 'a' || ch === 'b') { SPAWNS[ch === 'a' ? 'A' : 'B'].push({ x: x + 0.5, y: y + 0.5 }); return def.spawnCell(x, y); }
      return ch;
    }));
    const FH = new Float32Array(N * N);
    let heights = false;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const h = def.hmap ? def.hmap(x + 0.5, y + 0.5) : (def.floor && def.floor[GRID[y][x]]) || 0; FH[y * N + x] = h; if (h) heights = true; }
    // yumuşak arazi: kare başına HR örnekli yükseklik ızgarası, aradaki noktalar çift doğrusal
    const smooth = !!def.hmap, HR = 4, HW = N * HR + 1, HF = smooth ? new Float32Array(HW * HW) : null;
    if (smooth) for (let j = 0; j < HW; j++) for (let i = 0; i < HW; i++) HF[j * HW + i] = def.hmap(i / HR, j / HR);
    const hfAt = (x, y) => {
      const fx = Math.max(0, Math.min(HW - 1.001, x * HR)), fy = Math.max(0, Math.min(HW - 1.001, y * HR)), ix = fx | 0, iy = fy | 0, ax = fx - ix, ay = fy - iy, o = iy * HW + ix;
      return (HF[o] * (1 - ax) + HF[o + 1] * ax) * (1 - ay) + (HF[o + HW] * (1 - ax) + HF[o + HW + 1] * ax) * ay;
    };
    const SLOPE = def.slope || 1;   // yumuşak arazide çıkılabilen en dik eğim (1 = 45°)
    // Kum tepeli düz dünya (Çöl Kampı): tepe kareleri duvar değil, yumuşak yükseklik; geri kalan her şey eskisi gibi kare kare
    const DUNE = def.dunes ? new Set(def.duneChars) : null, DR = 8, DW = N * DR + 1, HD = DUNE ? new Float32Array(DW * DW) : null;
    const RK = DUNE ? new Float32Array(DW * DW) : null, HC = DUNE ? new Float32Array(DW * DW) : null, TB = DUNE ? new Uint8Array(DW * DW) : null;   // kaya yüksekliği, sığınak örtüsü, tahta perde (sadece görüntü)
    if (DUNE) for (let j = 0; j < DW; j++) for (let i = 0; i < DW; i++) { const o = j * DW + i; HD[o] = def.dunes(i / DR, j / DR); RK[o] = def.rock ? def.rock(i / DR, j / DR) : 0; HC[o] = def.cap ? def.cap(i / DR, j / DR) : 0; TB[o] = def.timber ? def.timber(i / DR, j / DR) : 0; }
    const CMX = DUNE ? new Float32Array(N * N) : null;   // kare başına en yüksek arazi (görüş/mermi için: sadece yükseltili kareler örneklenir)
    const RMX = DUNE ? new Float32Array(N * N) : null, CF = DUNE ? new Uint8Array(N * N) : null;   // çizim için: arazi+örtü en yükseği; bayraklar 1 kaya, 2 çuval, 4 örtü
    if (DUNE) for (let cy = 0; cy < N; cy++) for (let cx = 0; cx < N; cx++) {
      let m = 0, mc = 0, fl = 0;
      for (let j = cy * DR; j <= cy * DR + DR; j++) for (let i = cx * DR; i <= cx * DR + DR; i++) { const o = j * DW + i; m = Math.max(m, HD[o]); mc = Math.max(mc, HC[o]); if (RK[o] > 0.004) fl |= 1; }
      if (mc > 0) fl |= 4;
      CMX[cy * N + cx] = m; RMX[cy * N + cx] = Math.max(m, mc); CF[cy * N + cx] = fl;
    }
    const BAGS = [];   // çuval kutuları (aynalı): ayrı çizilir, keskin köşeli
    for (const [a, b, c, d, h] of def.bagsL || []) { BAGS.push({ x0: a, y0: b, x1: c, y1: d, h }); BAGS.push({ x0: N - c, y0: b, x1: N - a, y1: d, h }); }
    const RINGS = [];   // yarım daire çuval mevzileri (aynalı): nx bakış yönü (+1 doğu, -1 batı)
    for (const [cx, cy, ri, ro, h] of def.ringsL || []) { RINGS.push({ cx, cy, ri, ro, h, nx: 1 }); RINGS.push({ cx: N - cx, cy, ri, ro, h, nx: -1 }); }
    const inRing = (q, x, y, m) => { const r = Math.sqrt((x - q.cx) * (x - q.cx) + (y - q.cy) * (y - q.cy)); return (x - q.cx) * q.nx > -m && r > q.ri - m && r < q.ro + m; };
    const inBag = (x, y) => { for (const q of BAGS) if (x > q.x0 - 0.14 && x < q.x1 + 0.14 && y > q.y0 - 0.14 && y < q.y1 + 0.14) return true; for (const q of RINGS) if (inRing(q, x, y, 0.14)) return true; return false; };
    const bagTop = (x, y) => { let h = 0; for (const q of BAGS) if (x > q.x0 - 0.13 && x < q.x1 + 0.13 && y > q.y0 - 0.13 && y < q.y1 + 0.13) h = Math.max(h, q.h); for (const q of RINGS) if (inRing(q, x, y, 0.13)) h = Math.max(h, q.h); return h; };   // çuval basamağı (kenar rampası dahil)
    const BAGCLIMB = 0.55;   // çuvalın üstüne tek adımda çıkılır
    if (DUNE) {   // çuval/mevzi bulunan kareler (çizimde sadece bunlar denetlenir)
      const mark = (x0, y0, x1, y1) => { for (let cy = Math.max(0, Math.floor(y0)); cy <= Math.min(N - 1, Math.floor(y1)); cy++) for (let cx = Math.max(0, Math.floor(x0)); cx <= Math.min(N - 1, Math.floor(x1)); cx++) CF[cy * N + cx] |= 2; };
      for (const q of BAGS) mark(q.x0 - 0.2, q.y0 - 0.2, q.x1 + 0.2, q.y1 + 0.2);
      for (const q of RINGS) mark(q.cx - q.ro - 0.2, q.cy - q.ro - 0.2, q.cx + q.ro + 0.2, q.cy + q.ro + 0.2);
    }
    const DOORS = [];
    for (const d of def.doorsL || []) { DOORS.push({ x0: d.x, y0: d.y, x1: d.x + 1, y1: d.y + 1, ax: d.ax }); DOORS.push({ x0: N - d.x - 1, y0: d.y, x1: N - d.x, y1: d.y + 1, ax: d.ax }); }
    const hdAt = (x, y) => {
      const fx = Math.max(0, Math.min(DW - 1.001, x * DR)), fy = Math.max(0, Math.min(DW - 1.001, y * DR)), ix = fx | 0, iy = fy | 0, ax = fx - ix, ay = fy - iy, o = iy * DW + ix;
      return (HD[o] * (1 - ax) + HD[o + 1] * ax) * (1 - ay) + (HD[o + DW] * (1 - ax) + HD[o + DW + 1] * ax) * ay;
    };
    const rkAt = (x, y) => {
      const fx = Math.max(0, Math.min(DW - 1.001, x * DR)), fy = Math.max(0, Math.min(DW - 1.001, y * DR)), ix = fx | 0, iy = fy | 0, ax = fx - ix, ay = fy - iy, o = iy * DW + ix;
      return (RK[o] * (1 - ax) + RK[o + 1] * ax) * (1 - ay) + (RK[o + DW] * (1 - ax) + RK[o + DW + 1] * ax) * ay;
    };
    const mdAt = (x, y) => { const r = rkAt(x, y); if (r > 0.004 && r >= hdAt(x, y) - 1e-3) return 1; return TB[Math.max(0, Math.min(DW - 1, Math.round(y * DR))) * DW + Math.max(0, Math.min(DW - 1, Math.round(x * DR)))]; };   // 1: kaya, 2/3: tahta perde, 0: kum
    const hcAt = (x, y) => { const fx = Math.max(0, Math.min(DW - 1, Math.round(x * DR))), fy = Math.max(0, Math.min(DW - 1, Math.round(y * DR))); return HC[fy * DW + fx]; };
    const SOLIDW = DUNE ? Object.fromEntries(Object.entries(SOLID).filter(([c]) => !DUNE.has(c))) : SOLID;
    const outG = (x, y) => x < 0 || y < 0 || x >= N || y >= N;
    const MGS = [];
    for (const m of def.mgL || []) { MGS.push({ x: m.x, y: m.y, a: m.a }); MGS.push({ x: N - m.x, y: m.y, a: Math.PI - m.a }); }
    const CLIMB = def.climb || STEP;   // tek seferde çıkılabilen en büyük yükseklik
    const DECOR = [];
    for (const d of def.decorL) { DECOR.push(d); DECOR.push({ x: N - d.x, y: d.y, k: d.k }); }
    const cell = (x, y) => { const cx = Math.floor(x), cy = Math.floor(y); return cx < 0 || cy < 0 || cx >= N || cy >= N ? '#' : GRID[cy][cx]; };
    const solid = DUNE ? (x, y) => outG(x, y) || !!SOLIDW[cell(x, y)] : (x, y) => !!SOLID[cell(x, y)];
    const floorAt = smooth ? hfAt : DUNE ? hdAt : (x, y) => { const cx = Math.floor(x), cy = Math.floor(y); return cx < 0 || cy < 0 || cx >= N || cy >= N ? 0 : FH[cy * N + cx]; };

    // DDA ışın: duvara çarpana kadar (yataydaki görüş/mermi yolu)
    function castRay(ox, oy, ang, maxD, _L, z0 = EYE) {   // z0: atanın göz yüksekliği (kum tepesinde yükselir)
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
        if (DUNE && !outG(mx, my) && !SOLIDW[c]) {   // kum tepesi/kaya: göz hizasını aşan noktaya çarpar
          if (CMX[my * N + mx] > z0) { const d1 = Math.min(tx, ty, maxD); for (let s = 0; s <= 4; s++) { const t = d + (d1 - d) * s / 4; if (hdAt(ox + dx * t, oy + dy * t) > z0) return { d: t, hit: true, c, side, mx, my, from: '.', x: ox + dx * t, y: oy + dy * t }; } }
          continue;
        }
        if (SOLID[c]) return { d, hit: true, c, side, mx, my, from: GRID[py] ? GRID[py][px] : '.', x: ox + dx * d, y: oy + dy * d };
      }
      return { d: maxD, hit: false };
    }
    // 3B görüş: (x0,y0,z0) → (x1,y1,z1) çizgisi duvara ya da zeminin içine girmiyorsa açık
    function los3(x0, y0, z0, x1, y1, z1) {
      const D = Math.hypot(x1 - x0, y1 - y0);
      if (D < 1e-6) return true;
      if (smooth) {   // çizgi boyunca 0,12'de bir: arazinin altına iniyorsa kapalı
        const n = Math.ceil(D / 0.12);
        for (let i = 1; i < n; i++) { const t = i / n; if (z0 + (z1 - z0) * t < hfAt(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t) - 1e-3) return false; }
        return true;
      }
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
          if (DUNE && CMX[my * N + mx] > Math.min(z0 + dz * t0, z0 + dz * t1) - 1e-3) { const n = Math.max(1, Math.ceil((t1 - t0) / 0.06)); for (let s = 0; s <= n; s++) { const t = t0 + (t1 - t0) * s / n; if (z0 + dz * t < hdAt(x0 + dx * t, y0 + dy * t) - 1e-3) return false; } }   // kum tepesi, kaya, çuval
        }
        if (t1 >= D - 1e-6) return true;
        if (tx < ty) { tx += ddx; mx += sx; } else { ty += ddy; my += sy; }
        t0 = t1;
        if (DUNE ? outG(mx, my) || SOLIDW[GRID[my][mx]] : SOLID[mx < 0 || my < 0 || mx >= N || my >= N ? '#' : GRID[my][mx]]) return false;
      }
      return true;
    }
    const los = (x0, y0, x1, y1) => { const d = Math.hypot(x1 - x0, y1 - y0); return castRay(x0, y0, Math.atan2(y1 - y0, x1 - x0), d).d >= d - 0.01; };
    // göz hizasından göz/gövdeye görüş (yükseklikli)
    const sees = (x0, y0, x1, y1) => {
      const ze = floorAt(x0, y0) + EYE, zb = floorAt(x1, y1);
      return los3(x0, y0, ze, x1, y1, zb + 0.72) || los3(x0, y0, ze, x1, y1, zb + 0.45);
    };
    const canEnter = DUNE ? (h, x, y, run) => { if (outG(x, y) || SOLIDW[cell(x, y)]) return false; const dh = hdAt(x, y) - h; if (dh <= SLOPE * run + 1e-6) return true; const b = bagTop(x, y); return b > 0 && dh <= BAGCLIMB && b - h <= BAGCLIMB; }   // kum tepesinde eğim sınırı; çuvala basamak
      : (h, x, y) => !SOLID[cell(x, y)] && floorAt(x, y) - h <= CLIMB + 1e-6;
    // Çarpışmalı hareket (yarıçap r): duvardan ve tırmanma sınırından yüksek kenardan geçilmez
    function move(p, dx, dy, r = 0.25) {
      if (smooth) {   // önündeki noktanın eğimi sınırı aşıyorsa o yöne gidilmez; yokuş aşağı serbest
        const ok = (x, y, ux, uy) => { if (x < 0.6 || y < 0.6 || x > N - 0.6 || y > N - 0.6) return false; const h0 = floorAt(p.x, p.y); return floorAt(x + ux * r, y + uy * r) - h0 <= SLOPE * (r + Math.hypot(x - p.x, y - p.y)) + 1e-6; };
        if (dx && ok(p.x + dx, p.y, Math.sign(dx), 0)) p.x += dx;
        if (dy && ok(p.x, p.y + dy, 0, Math.sign(dy))) p.y += dy;
        return;
      }
      const h = floorAt(p.x, p.y), nx = p.x + dx, ex = nx + Math.sign(dx) * r;
      const runX = DUNE ? Math.hypot(ex - p.x, r) : 0;   // eğim, merkezden yoklanan köşeye uzaklığa göre
      if (canEnter(h, ex, p.y - r, runX) && canEnter(h, ex, p.y + r, runX)) p.x = nx;
      const h2 = floorAt(p.x, p.y), ny = p.y + dy, ey = ny + Math.sign(dy) * r;
      const runY = DUNE ? Math.hypot(ey - p.y, r) : 0;
      if (canEnter(h2, p.x - r, ey, runY) && canEnter(h2, p.x + r, ey, runY)) p.y = ny;
    }
    // botlar için: komşu kareye yürünebilir mi
    const walk = smooth
      ? (x0, y0, x1, y1) => { if (x1 < 1 || y1 < 1 || x1 >= N - 1 || y1 >= N - 1) return false; let hp = hfAt(x0 + 0.5, y0 + 0.5);
        for (let i = 1; i <= 4; i++) { const t = i / 4, h = hfAt(x0 + 0.5 + (x1 - x0) * t, y0 + 0.5 + (y1 - y0) * t); if (h - hp > SLOPE * 0.25 + 1e-6) return false; hp = h; } return true; }
      : DUNE ? (x0, y0, x1, y1) => { if (outG(x1, y1) || SOLIDW[GRID[y1][x1]]) return false; let hp = hdAt(x0 + 0.5, y0 + 0.5);
        for (let i = 1; i <= 4; i++) { const t = i / 4, qx = x0 + 0.5 + (x1 - x0) * t, qy = y0 + 0.5 + (y1 - y0) * t, h = hdAt(qx, qy); if (h - hp > SLOPE * 0.25 + 1e-6 && !(bagTop(qx, qy) > 0 && h - hp <= BAGCLIMB)) return false; hp = h; } return true; }
      : (x0, y0, x1, y1) => x1 >= 0 && y1 >= 0 && x1 < N && y1 < N && !SOLID[GRID[y1][x1]] && FH[y1 * N + x1] - FH[y0 * N + x0] <= CLIMB + 1e-6;
    // 10'a 10: haritada işaretli doğuş noktası azsa, mevcutların çevresinde boş ve düz yerler eklenir (sol takım; sağ takım aynası)
    for (let ring = 1; SPAWNS.A.length < TEAM_SIZE && ring <= 3; ring++) {
      const base = SPAWNS.A.slice(0, SPAWNS.B.length);
      for (let k = 0; k < 8 && SPAWNS.A.length < TEAM_SIZE; k++) for (const b of base) {
        if (SPAWNS.A.length >= TEAM_SIZE) break;
        const ang = k * Math.PI / 4 + (ring - 1) * 0.39, x = b.x + Math.cos(ang) * 0.75 * ring, y = b.y + Math.sin(ang) * 0.75 * ring;
        const free = (px, py) => !solid(px, py) && !solid(px - 0.3, py) && !solid(px + 0.3, py) && !solid(px, py - 0.3) && !solid(px, py + 0.3) && floorAt(px, py) < 0.05 && !inBag(px, py);
        if (!free(x, y) || !free(N - x, y) || SPAWNS.A.some((s) => Math.hypot(s.x - x, s.y - y) < 0.7)) continue;
        SPAWNS.A.push({ x, y }); SPAWNS.B.push({ x: N - x, y });
      }
    }
    return { id: def.id, name: def.name, N, MAP, GRID, FH, heights, smooth, HF, HR, HW, SLOPE, MGS, dunes: !!DUNE, duneChars: def.duneChars || '', hdAt, mdAt, hcAt, RMX, CF, HD, RK, HC, DW, DR, DOORS, BAGS, RINGS, inBag, liveBots: !!def.liveBots, SPAWNS, DECOR, cell, solid, floorAt, castRay, los, los3, sees, move, walk };
  }

  // ---------- Cephe: kullanıcının krokisi (78x78, iki kat). Bu satırlar test/cephe_plan2.py çıktısından üretildi ----------
  const CEPHE_S = [
    '                                    ,,,,,,                                    ',
    '                              ,,,,,,,,,,,,,,,,,,                              ',
    '                          ,,,,,,,,,,,,,,,,,,,,,,,,,,                          ',
    '                        ,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,                        ',
    '                      ,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,                      ',
    '                    ,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,                    ',
    '                  ,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,                  ',
    '                 ,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,                 ',
    '               ,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,               ',
    '              ,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,              ',
    '             ,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,             ',
    '            ,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,            ',
    '           ,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,           ',
    '          ,,,,,,,,,........................................,,,,,,,,,          ',
    '         ,,,,,,,,,,.................BBBBBBBB....KKKKKKKK...,,,,,,,,,,         ',
    '        ,,,,,,,,,,,.BBBBBBBB........BbbvbbbB....KPPPPPPK...,,,,,,,,,,,        ',
    '        ,,,,,,,,,,,.BbbbbbbB........BbbbbbbB....KvPPPPPK...,,,,,,,,,,,        ',
    '       ,,,,,,,,,,,,.BbbbbbbBS.......BbbbbbbB....KPPPPPPK...,,,,,,,,,,,,       ',
    '      ,,,,,,,,,,,,,.BbbbbbboS.......BbbbbbbB....KPPPCPPK...,,,,,,,,,,,,,      ',
    '      ,,,,,,,,,,,,,.BbbbbbbBS.......BBBoBBBB....KPPPPPPK...,,,,,,,,,,,,,      ',
    '     ,,,,,,,,,,,,,,.BbbbbbbBS..........S........KKKPKKKK...,,,,,,,,,,,,,,     ',
    '     ,,,,,,,,,,,,,,.BbbbbbbBS..........S...................,,,,,,,,,,,,,,     ',
    '    ,,,,,,,,,,,,,,,.BbbbbbbBS..........S...................,,,,,,,,,,,,,,,    ',
    '    ,,,,,,,,,,,,,,,.BBBoBBBBSSSSSSSSSSSS...................,,,,,,,,,,,,,,,    ',
    '   ,,,,,,,,,,,,,,,,....S....S..........S...................,,,,,,,,,,,,,,,,   ',
    '   ,,,,,,,,,,,,,,,,....S....S..........S...................,,,,,,,,,,,,,,,,   ',
    '  ,,,,,,,,,,,,,,,,,....S....S..........SSSSSSSSS...........,,,,,,,,,,,,,,,,,  ',
    '  ,,,,,,,,,,,,,,,,,....S....S..........S.......S...........,,,,,,,,,,,,,,,,,  ',
    '  ,,,,,,,,,,,,,,,,,..SSSSSSSSSSSSSSSSSSSSS.....S...........,,,,,,,,,,,,,,,,,  ',
    '  ,,,,,,,,,,,,,,,,,..KFKKFKKFKKFKKFKKFKKFSSSSSSSSSSv.......,,,,,,,,,,,,,,,,,  ',
    ' ,,,,,,,,,,,,,,,,,,......................KKMKFKKFKKFK......,,,,,,,,,,,,,,,,,, ',
    ' ,,,,,,,,,,,,,,,,,,........................................,,,,,,,,,,,,,,,,,, ',
    ' ,,,,,,,,,,,,,,,,,,........................................,,,,,,,,,,,,,,,,,, ',
    ' ,,,,,,,,,,,,,,,,,,..wwww...........wwww...................,,,,,,,,,,,,,,,,,, ',
    ' ,,,,,,,,,,,,,,,,,,.............wwwww......................,,,,,,,,,,,,,,,,,, ',
    ' ,,,,,,,,,,,,,,,,,,........................................,,,,,,,,,,,,,,,,,, ',
    ',,,,,,,,,,,,,,,,,,,........................................,,,,,,,,,,,,,,,,,,,',
    ',,,,,,,,,,,,,,,,,,,.......wwwww............................,,,,,,,,,,,,,,,,,,,',
    ',,,,,,,,,,,,,,,,,,,........................................,,,,,,,,,,,,,,,,,,,',
    ',,,,,,,,,,,,,,,,,,,........................................,,,,,,,,,,,,,,,,,,,',
    ',,,,,,,,,,,,,,,,,,,........................................,,,,,,,,,,,,,,,,,,,',
    ',,,,,,,,,,,,,,,,,,,........................................,,,,,,,,,,,,,,,,,,,',
    ' ,,,,,,,,,,,,,,,,,,........................................,,,,,,,,,,,,,,,,,, ',
    ' ,,,,,,,,,,,,,,,,,,....................wwwww...............,,,,,,,,,,,,,,,,,, ',
    ' ,,,,,,,,,,,,,,,,,,...................................wwwww,,,,,,,,,,,,,,,,,, ',
    ' ,,,,,,,,,,,,,,,,,,........................................,,,,,,,,,,,,,,,,,, ',
    ' ,,,,,,,,,,,,,,,,,,............wwwww.......................,,,,,,,,,,,,,,,,,, ',
    ' ,,,,,,,,,,,,,,,,,,.....www.....K..........................,,,,,,,,,,,,,,,,,, ',
    '  ,,,,,,,,,,,,,,,,,...........KPPPK........................,,,,,,,,,,,,,,,,,  ',
    '  ,,,,,,,,,,,,,,,,,..........KPPPPPK.......................,,,,,,,,,,,,,,,,,  ',
    '  ,,,,,,,,,,,,EE,,,.....KFKMKKPPCPPKKFKKFKKMMKFKKFKKFKKFKKK,,,,,,,,,,,,,,,,,  ',
    '  ,,,,,,,,,,,,EE,,,....SSSSSSSPPPPPSSSSSSSSSSSSSSSSSSSSSSSK,,,,,,,,,,,,,,,,,  ',
    '   ,,,,,,,,,,,,,,,,....S......PPPPP...............S......SK,,,,,,,,,,,,,,,,   ',
    '   ,,,,,,,,,,,,,,,,....S......KKKvK...............S......SK,,,,,,,,,,,,,,,,   ',
    '    ,,,,,,,,,,,,,,,....S...................BBBBBBBoBBBBBBSK,,,,,,,,,,,,,,,    ',
    '    ,,,,,,,,,,,,,,,....S......S............BbbbbbbbbbbbbBSK,,,,,,,,,,,,,,,    ',
    '     ,,,,,,,,,,,,,,....S......S............BvbbbbbbbbbbbBSK,,,,,,,,,,,,,,     ',
    '     ,,,,,,,,,,,,,,....SSSSSSSS............BBoBBBBoBBBBoBSK,,,,,,,,,,,,,,     ',
    '      ,,,,,,,,,,,,,..........................S....S....S...,,,,,,,,,,,,,      ',
    '      ,,,,,,,,,,,,,........................BBoBBBBoBBBBoB..,,,,,,,,,,,,,      ',
    '       ,,,,,,,,,,,,........................BbbbbbbbbbbbbB..,,,,,,,,,,,,       ',
    '        ,,,,,,,,,,,........................BbbbbbbbbbbbbB..,,,,,,,,,,,        ',
    '        ,,,,,,,,,,,........................BBBBBBBBBBBBBB..,,,,,,,,,,,        ',
    '         ,,,,,,,,,,........................................,,,,,,,,,,         ',
    '          ,,,,,,,,,........................................,,,,,,,,,          ',
    '           ,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,           ',
    '            ,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,            ',
    '             ,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,             ',
    '              ,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,              ',
    '               ,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,               ',
    '                 ,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,                 ',
    '                  ,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,                  ',
    '                    ,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,                    ',
    '                      ,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,                      ',
    '                        ,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,                        ',
    '                          ,,,,,,,,,,,,,,,,,,,,,,,,,,                          ',
    '                              ,,,,,,,,,,,,,,,,,,                              ',
    '                                    ,,,,,,                                    ',
  ];
  const CEPHE_U = [
    '##############################################################################',
    '##############################################################################',
    '##############################################################################',
    '##############################################################################',
    '##############################################################################',
    '##############################################################################',
    '##############################################################################',
    '##############################################################################',
    '##############################################################################',
    '##############################################################################',
    '##############################################################################',
    '##############################################################################',
    '##############################################################################',
    '##############################################################################',
    '##############################################################################',
    '#####################################rr^rrr###################################',
    '##################################tttrrrrrrtttttt^ttttttt#####################',
    '##################################t##rrrrrr#############t#####################',
    '##################################t##rrrrrr#############t#####################',
    '###############################rrrrr##t#################t#####################',
    '###############################rrrrr##t#################t#####################',
    '###############################rrrrr##tttttttttt########t#####################',
    '######################################t########t########t#####################',
    '######################################t########ttttttt##t#####################',
    '######################################t##############t##t#####################',
    '###############################tttttttt##############t##t#####################',
    '###############################h#h#h#################tttt#####################',
    '########################################################t#####################',
    '########################################################t#####################',
    '###################################################^ttttt#####################',
    '##############################################################################',
    '##############################################################################',
    '##############################################################################',
    '##############################################################################',
    '##############################################################################',
    '##############################################################################',
    '##############################################################################',
    '##############################################################################',
    '##############################################################################',
    '##############################################################################',
    '##############################################################################',
    '##############################################################################',
    '##############################################################################',
    '##############################################################################',
    '##############################################################################',
    '##############################################################################',
    '##############################################################################',
    '##############################################################################',
    '##############################################################################',
    '##############################################################################',
    '##############gg##############################################################',
    '##############gg##############################################################',
    '##############gg##############################################################',
    '##############gg#################^############################################',
    '##############gg#################t############################################',
    '##############gg#################t############################################',
    '##############gg#################ttttttttttt^#################################',
    '##############gg#######################t#t####################################',
    '##############gg##################tttttt#th###################################',
    '##############gg#######GGGGGGGG#rrrrrrr##t####################################',
    '##############ggggggggHGGGGGGGG#rrrrrrr##th###################################',
    '##############ggggggggHGGGQQGGG#rrrrrrr##t####################################',
    '#######################GGGGGGGG#rrrrrrr##th###################################',
    '#######################GGGGGGGG###t###########################################',
    '############################ttttttt###########################################',
    '##############################################################################',
    '##############################################################################',
    '##############################################################################',
    '##############################################################################',
    '##############################################################################',
    '##############################################################################',
    '##############################################################################',
    '##############################################################################',
    '##############################################################################',
    '##############################################################################',
    '##############################################################################',
    '##############################################################################',
    '##############################################################################',
  ];

  // ---------- Katmanlı dünya (Cephe): yer üstü + yer altı, merdivenlerle bağlı ----------
  // Her karede zemin (F), tavanın alt yüzü (C) ve çatının üstü (R) var: F..C arası boş, C..R arası dolu (tavan/çatı), R'nin üstü açık.
  // Açık havada C = R = sonsuz. Beton duvar üstüne çıkılmayan 1,08 boyunda dolu kare. Çöl kareleri (',') yumuşak yükseklik alanından.
  // Merdiven karesine girince diğer kata geçilir (iki katta aynı yerde: yer üstünde 'v', yer altında '^').
  const CEPHE_OX = 19, CEPHE_OY = 13;   // krokinin dikdörtgeni (40x52) haritada buradan başlar
  const CEPHE_DUNES = [[9, 33, 2.6], [69, 40, 2.8], [60, 11, 2.4], [17, 13, 2.4], [63, 66, 2.6], [24, 69, 2.4], [8, 48, 2.0], [70, 25, 2.2]];
  function cepheH(x, y) {   // çöl: en dışta dik kumul duvarı (çıkılmaz), arada alçak tepeler, krokinin çevresi düz
    const r = Math.hypot(x - 39, y - 39);
    // sınır: içeriden dik (çıkılmaz) yükselen kum sırtı, dışa doğru yayvan iner; ötesi dalgalı çöl manzarası
    let h = r < 38.2 ? 4.2 * sm((r - 35.4) / 2.8) : 1.2 + 3.0 * (1 - sm((r - 38.2) / 6)) + 0.8 * (0.5 + 0.5 * Math.sin(x * 0.23 + 1.3) * Math.sin(y * 0.19 + 0.4)) * sm((r - 40) / 6);
    for (const [cx, cy, R] of CEPHE_DUNES) h = Math.max(h, 0.7 * sm((R - Math.hypot(x - cx, y - cy)) / R));
    const ex = Math.max(CEPHE_OX - x, 0, x - (CEPHE_OX + 40)), ey = Math.max(CEPHE_OY - y, 0, y - (CEPHE_OY + 52));
    const k = sm((Math.hypot(ex, ey) - 0.5) / 2.5) * sm((Math.hypot(x - 15, y - 51) - 1.6) / 2);   // yapılara ve tank çıkışına yaklaştıkça düzleşir
    return h * k + 0.05 * k * Math.max(0, Math.sin(x * 1.7 + 0.4) * Math.sin(y * 1.3));
  }
  const CEPHE_CF = { '.': 0, S: -0.9, F: -0.4, K: 0.45, w: 0, B: 0.32, b: -0.9, o: -0.9, P: -0.4, C: -0.4, M: -0.35, N: 0, A: -0.45, 1: -0.3, 2: -0.6, E: 0 };
  const BUNK_C = 0.12, BUNK_R = 0.32;   // gömülü beton sığınak: tavan altı / kum örtülü damın üstü
  const CEPHE_UC = { t: 1.0, r: 1.1, '^': 1.0, h: 0.9, G: 1.5, Q: 1.5, g: 1.5 };   // yer altı tavan yükseklikleri
  function makeLayered(def) {
    const N = def.S.length, NN = N * N, INF = 1e9, CLIMB = 1.0, SLOPE = 1;
    const G = [def.S.map((r) => [...r]), def.U.map((r) => [...r])];
    const F = [new Float32Array(NN), new Float32Array(NN)], C = [new Float32Array(NN).fill(INF), new Float32Array(NN).fill(INF)], R = [new Float32Array(NN).fill(INF), new Float32Array(NN).fill(INF)];
    const SM = new Uint8Array(NN), BLK = [new Uint8Array(NN), new Uint8Array(NN)], OPQ = [new Uint8Array(NN), new Uint8Array(NN)], STAIR = [new Uint8Array(NN), new Uint8Array(NN)];
    const HR = 4, HW = N * HR + 1, HF = new Float32Array(HW * HW);
    for (let j = 0; j < HW; j++) for (let i = 0; i < HW; i++) HF[j * HW + i] = def.hmap(i / HR, j / HR);
    const hfAt = (x, y) => {
      const fx = Math.max(0, Math.min(HW - 1.001, x * HR)), fy = Math.max(0, Math.min(HW - 1.001, y * HR)), ix = fx | 0, iy = fy | 0, ax = fx - ix, ay = fy - iy, o = iy * HW + ix;
      return (HF[o] * (1 - ax) + HF[o + 1] * ax) * (1 - ay) + (HF[o + HW] * (1 - ax) + HF[o + HW + 1] * ax) * ay;
    };
    const ch = (L, x, y) => (x < 0 || y < 0 || x >= N || y >= N ? ' ' : G[L][y][x]);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x, s = G[0][y][x], u = G[1][y][x];
      if (s === ',' || s === ' ') { SM[i] = 1; F[0][i] = hfAt(x + 0.5, y + 0.5); if (s === ' ') BLK[0][i] = 1; }
      else { F[0][i] = CEPHE_CF[s] != null ? CEPHE_CF[s] : 0; }
      if (s === 'b' || s === 'o') { C[0][i] = BUNK_C; R[0][i] = BUNK_R; }
      if (s === 'P' || s === 'C') { C[0][i] = 0.95; R[0][i] = 1.0; }
      if (s === 'B' || s === 'w' || s === 'C') BLK[0][i] = 1;
      if (s === 'B') OPQ[0][i] = 1;
      if (s === 'v') STAIR[0][i] = 1;
      if (u === '#' || u === 'H') { F[1][i] = 9; BLK[1][i] = 1; OPQ[1][i] = 1; }
      else { F[1][i] = 0; C[1][i] = CEPHE_UC[u] || 1.0; if (u === 'Q') { BLK[1][i] = 1; OPQ[1][i] = 1; } if (u === '^') STAIR[1][i] = 1; }
    }
    // yer üstü merdiven: komşu zeminden biraz aşağıda; çatı/örtü komşusundan
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      if (G[0][y][x] !== 'v') continue;
      const i = y * N + x; let lo = 9, roof = 0;
      for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const c = ch(0, x + ax, y + ay), j = (y + ay) * N + x + ax;
        if (!BLK[0][j] && c !== 'v') lo = Math.min(lo, F[0][j]);
        if (c === 'b' || c === 'o') roof = 2; else if ((c === 'P' || c === 'C') && roof < 1) roof = 1;
      }
      F[0][i] = (lo < 9 ? lo : 0) - 0.3;
      if (roof === 2) { C[0][i] = BUNK_C; R[0][i] = BUNK_R; } else if (roof === 1) { C[0][i] = 0.95; R[0][i] = 1.0; }
    }
    const idx = (x, y) => { const cx = Math.floor(x), cy = Math.floor(y); return cx < 0 || cy < 0 || cx >= N || cy >= N ? -1 : cy * N + cx; };
    const cell = (x, y, L = 0) => ch(L, Math.floor(x), Math.floor(y));
    const floorAt = (x, y, L = 0) => { const i = idx(x, y); if (i < 0) return L ? 9 : hfAt(x, y); return L === 0 && SM[i] ? hfAt(x, y) : F[L][i]; };
    const ceilAt = (x, y, L = 0) => { const i = idx(x, y); return i < 0 ? INF : C[L][i]; };
    const solid = (x, y, L = 0) => { const i = idx(x, y); return i < 0 || !!BLK[L][i]; };
    const okAt = (L, h0, x, y, run) => {
      const i = idx(x, y); if (i < 0 || BLK[L][i]) return false;
      if (L === 0 && SM[i]) return hfAt(x, y) - h0 <= SLOPE * run + 1e-6;
      return F[L][i] - h0 <= CLIMB + 1e-6 && C[L][i] - F[L][i] > 0.7;
    };
    // Çarpışmalı hareket; merdiven karesine yeni girilince kat değişir
    function move(p, dx, dy, r = 0.25) {
      const L = p.L || 0, c0 = idx(p.x, p.y);
      const h0 = floorAt(p.x, p.y, L), nx = p.x + dx, sx = Math.sign(dx), run = r + Math.abs(dx) + Math.abs(dy);
      if (dx && okAt(L, h0, nx + sx * r, p.y - r, run) && okAt(L, h0, nx + sx * r, p.y + r, run)) p.x = nx;
      const h1 = floorAt(p.x, p.y, L), ny = p.y + dy, sy = Math.sign(dy);
      if (dy && okAt(L, h1, p.x - r, ny + sy * r, run) && okAt(L, h1, p.x + r, ny + sy * r, run)) p.y = ny;
      const c1 = idx(p.x, p.y);
      if (c1 >= 0 && c1 !== c0 && STAIR[L][c1]) p.L = 1 - L;
    }
    // Yatay ışın (mermi): opak kareye (beton, toprak, ağır kapı, tank) kadar
    function castRay(ox, oy, ang, maxD, L = 0) {
      const dx = Math.cos(ang), dy = Math.sin(ang);
      let mx = Math.floor(ox), my = Math.floor(oy);
      const ddx = Math.abs(1 / (dx || 1e-9)), ddy = Math.abs(1 / (dy || 1e-9));
      let sx, sy, tx, ty;
      if (dx < 0) { sx = -1; tx = (ox - mx) * ddx; } else { sx = 1; tx = (mx + 1 - ox) * ddx; }
      if (dy < 0) { sy = -1; ty = (oy - my) * ddy; } else { sy = 1; ty = (my + 1 - oy) * ddy; }
      for (let i = 0; i < 256; i++) {
        let d;
        if (tx < ty) { d = tx; tx += ddx; mx += sx; } else { d = ty; ty += ddy; my += sy; }
        if (d > maxD) return { d: maxD, hit: false };
        if (mx < 0 || my < 0 || mx >= N || my >= N || OPQ[L][my * N + mx]) return { d, hit: true, x: ox + dx * d, y: oy + dy * d };
      }
      return { d: maxD, hit: false };
    }
    // 3B görüş: çizgi zeminin içine, tavan/çatı dilimine ya da opak kareye girmiyorsa açık (aynı katta)
    function los3(x0, y0, z0, x1, y1, z1, L = 0) {
      const D = Math.hypot(x1 - x0, y1 - y0);
      if (D < 1e-6) return true;
      const dx = (x1 - x0) / D, dy = (y1 - y0) / D, dz = (z1 - z0) / D;
      let mx = Math.floor(x0), my = Math.floor(y0);
      const ddx = Math.abs(1 / (dx || 1e-9)), ddy = Math.abs(1 / (dy || 1e-9));
      let sx, sy, tx, ty;
      if (dx < 0) { sx = -1; tx = (x0 - mx) * ddx; } else { sx = 1; tx = (mx + 1 - x0) * ddx; }
      if (dy < 0) { sy = -1; ty = (y0 - my) * ddy; } else { sy = 1; ty = (my + 1 - y0) * ddy; }
      let t0 = 0;
      for (let k = 0; k < 256; k++) {
        const t1 = Math.min(tx, ty, D);
        if (mx < 0 || my < 0 || mx >= N || my >= N) return false;
        const i = my * N + mx;
        if (OPQ[L][i]) return false;
        if (L === 0 && SM[i]) {
          const n = Math.max(1, Math.ceil((t1 - t0) / 0.15));
          for (let s = 0; s <= n; s++) { const t = t0 + (t1 - t0) * s / n; if (z0 + dz * t < hfAt(x0 + dx * t, y0 + dy * t) - 1e-3) return false; }
        } else {
          const za = z0 + dz * t0, zb = z0 + dz * t1, lo = Math.min(za, zb), hi = Math.max(za, zb);
          if (lo < F[L][i] - 1e-4) return false;
          if (C[L][i] < INF && hi > C[L][i] + 1e-4 && lo < R[L][i] - 1e-4) return false;
        }
        if (t1 >= D - 1e-6) return true;
        if (tx < ty) { tx += ddx; mx += sx; } else { ty += ddy; my += sy; }
        t0 = t1;
      }
      return true;
    }
    const sees = (x0, y0, x1, y1, L0 = 0, L1 = 0) => {
      if (L0 !== L1) return false;
      const ze = floorAt(x0, y0, L0) + EYE, zb = floorAt(x1, y1, L1);
      return los3(x0, y0, ze, x1, y1, zb + 0.72, L0) || los3(x0, y0, ze, x1, y1, zb + 0.45, L0);
    };
    const los = (x0, y0, x1, y1, L = 0) => { const d = Math.hypot(x1 - x0, y1 - y0); return castRay(x0, y0, Math.atan2(y1 - y0, x1 - x0), d, L).d >= d - 0.01; };
    // botlar: komşu kareye yürünebilir mi (aynı kat)
    function walk(x0, y0, x1, y1, L = 0) {
      if (x1 < 0 || y1 < 0 || x1 >= N || y1 >= N) return false;
      const j = y1 * N + x1, i = y0 * N + x0; if (BLK[L][j]) return false;
      if (L === 0 && (SM[i] || SM[j])) {
        let hp = floorAt(x0 + 0.5, y0 + 0.5, 0);
        for (let s = 1; s <= 4; s++) { const t = s / 4, h = floorAt(x0 + 0.5 + (x1 - x0) * t, y0 + 0.5 + (y1 - y0) * t, 0); if (h - hp > SLOPE * 0.25 + 1e-6) return false; hp = h; }
        return true;
      }
      return F[L][j] - F[L][i] <= CLIMB + 1e-6 && C[L][j] - F[L][j] > 0.7;
    }
    // iki katlı yol bulma: merdiven karesine girilince diğer kata geçilmiş olur
    function bfs(sx, sy, sL, tx, ty, tL) {
      const start = sL * NN + sy * N + sx, goal = tL * NN + ty * N + tx;
      if (start === goal || sx < 0 || sy < 0 || sx >= N || sy >= N) return [];
      const prev = new Int32Array(2 * NN).fill(-1); prev[start] = start;
      const q = [start];
      for (let h = 0; h < q.length; h++) {
        const c = q[h]; if (c === goal) break;
        const L = c >= NN ? 1 : 0, r = c - L * NN, cx = r % N, cy = (r / N) | 0;
        for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = cx + ax, ny = cy + ay;
          if (!walk(cx, cy, nx, ny, L)) continue;
          const j = ny * N + nx, n = (STAIR[L][j] ? 1 - L : L) * NN + j;
          if (prev[n] !== -1) continue;
          prev[n] = c; q.push(n);
        }
      }
      if (prev[goal] === -1) return [];
      const path = []; for (let c = goal; c !== start; c = prev[c]) { const L = c >= NN ? 1 : 0, r = c - L * NN; path.push({ x: (r % N) + 0.5, y: ((r / N) | 0) + 0.5, L }); }
      return path.reverse();
    }
    const at = (X, Y) => ({ x: def.ox + X, y: def.oy + Y });   // kroki koordinatından harita koordinatına
    const SPAWNS = { A: def.spawnA.map(([X, Y]) => ({ ...at(X + 0.5, Y + 0.5), L: 0 })), B: def.spawnB.map(([X, Y]) => ({ ...at(X + 0.5, Y + 0.5), L: 0 })) };
    // 30'a 30 için: verilen doğma noktalarının etrafındaki boş karelerden yenileri (en yakından başlayarak, her seferinde aynı)
    for (const t of ['A', 'B']) {
      const sp = SPAWNS[t], seen = new Uint8Array(NN), q = [];
      for (const s0 of sp) { const i = Math.floor(s0.y) * N + Math.floor(s0.x); if (!seen[i]) { seen[i] = 1; q.push(i); } }
      for (let h = 0; h < q.length && sp.length < (def.spawnMin || 0); h++) {
        const c = q[h], cx = c % N, cy = (c / N) | 0, x = cx + 0.5, y = cy + 0.5;
        if (!sp.some((o) => Math.hypot(o.x - x, o.y - y) < 0.95)) sp.push({ x, y, L: 0 });
        for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = cx + ax, ny = cy + ay, j = ny * N + nx;
          if (nx < 0 || ny < 0 || nx >= N || ny >= N || seen[j] || STAIR[0][j] || !walk(cx, cy, nx, ny, 0)) continue;
          seen[j] = 1; q.push(j);
        }
      }
    }
    const MGS = def.mgs.map(([X, Y, a]) => ({ ...at(X, Y), a, L: 0 }));
    const DECOR = [];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const s = G[0][y][x], u = G[1][y][x];
      if (s === 'w') DECOR.push({ x: x + 0.5, y: y + 0.5, k: 'tel', L: 0 });
      if (s === 'C') DECOR.push({ x: x + 0.5, y: y + 0.5, k: 'top', L: 0 });
      if (u === 'h') DECOR.push({ x: x + 0.5, y: y + 0.5, k: 'hela', L: 1 });
      if ('tr^'.includes(u) && (x * 7 + y * 3) % 5 === 0) DECOR.push({ x: x + 0.5, y: y + 0.5, k: 'lamba', L: 1, z: 0.62 });
    }
    for (const [X, Y, k, L] of def.decor) DECOR.push({ ...at(X, Y), k, L });
    const LAMPS = DECOR.filter((d) => d.k === 'lamba');
    // Sahra topları: haritadaki top yerleri; namlu karşı üsse bakar
    const GUNS = DECOR.filter((d) => d.k === 'top').map((d) => ({ x: d.x, y: d.y, L: d.L || 0, a: d.y > N / 2 ? -Math.PI / 2 : Math.PI / 2 }));
    const TANKS = (def.tanks || []).map(([x, y, a]) => ({ x, y, a }));
    const LABELS = (def.labels || []).map(([X, Y, t, L]) => ({ ...at(X, Y), t, L }));   // büyük haritadaki yer adları   // tankların tur başındaki yeri (harita koordinatı)
    return { id: def.id, name: def.name, layered: true, N, G, GRID: G[0], F, C, R, SM, BLK, OPQ, STAIR, HF, HR, HW, INF, hfAt, hmap: def.hmap, SLOPE, CLIMB,
      MGS, GUNS, TANKS, LABELS, SPAWNS, FACE: def.face, DECOR, LAMPS, liveBots: !!def.liveBots, heights: true, smooth: false,
      cell, solid, floorAt, ceilAt, castRay, los, los3, sees, move, walk, bfs };
  }

  const WORLDS = {
    kamp: makeWorld({ dunes: kampDuneH, rock: kampRock, cap: kampCap, doorsL: KAMP_DOORS_L, mgL: KAMP_MG_L, bagsL: KAMP_BAGS_L, ringsL: KAMP_RINGS_L, duneChars: '#DR', id: 'kamp', name: 'Çöl Kampı', left: LEFT, decorL: DECOR_L,
      spawnCell: (x, y) => ((y >= 10 && y <= 18 && ((x >= 5 && x <= 9) || (x >= 22 && x <= 26))) ? 'u' : '.') }),
    demo: makeWorld({ id: 'demo', name: 'Deneme Alanı', left: DEMO_LEFT, decorL: DEMO_DECOR_L, spawnCell: () => '.', hmap: demoH, slope: 1, mgL: DEMO_MG_L, liveBots: true }),
    cephe: makeLayered({ id: 'cephe', name: 'Cephe', S: CEPHE_S, U: CEPHE_U, hmap: cepheH, ox: CEPHE_OX, oy: CEPHE_OY, liveBots: true, spawnMin: 32,
      tanks: [[37.5, 55.5, -Math.PI / 2], [20.5, 26.5, Math.PI / 2]],
      labels: [[4.5, 6.2, 'Revir', 0], [20.5, 3.6, 'Cephanelik', 0], [32.5, 4.6, 'Top', 0], [24.5, 19.2, 'MG', 0],
        [14, 7.2, 'Komutan', 1], [15.5, 14.4, 'Hela', 1], [20.5, 3.6, 'Cephanelik altı', 1],
        [13.5, 37.9, 'Top', 0], [24.5, 35.6, 'MG', 0], [8.5, 35.6, 'MG', 0], [31, 42.6, 'Revir', 0], [31, 47.6, 'Cephanelik', 0],
        [16, 47.6, 'Komutan', 1], [24.3, 46.4, 'Hela', 1], [7.5, 48.0, 'Tank garajı', 1]],
      face: { A: -Math.PI / 2, B: Math.PI / 2 },
      spawnB: [[3, 15], [5, 15], [7, 15], [9, 15], [11, 15], [13, 15], [15, 15], [17, 15], [19, 15], [21, 15], [24, 16], [26, 16], [28, 16], [30, 16], [9, 6], [20, 9]],
      spawnA: [[17, 38], [19, 38], [21, 38], [23, 38], [27, 38], [29, 38], [33, 38], [35, 38], [37, 38], [38, 41], [4, 40], [4, 42], [6, 44], [8, 44], [16, 38], [31, 40]],
      mgs: [[24.5, 17.5, Math.PI / 2], [25.0, 37.5, -Math.PI / 2], [8.5, 37.5, -Math.PI / 2]],   // siper ağzında, yer hizasından ateş
      decor: [   // kroki koordinatı: [X, Y, süs, kat]
        [2.6, 3.6, 'yatak', 0], [2.6, 5.2, 'yarali', 0], [2.6, 6.8, 'yatak', 0], [2.6, 8.4, 'yarali', 0], [5.4, 6.0, 'hemsireZ', 0], [6.8, 3.6, 'sandik', 0],
        [26.5, 42.6, 'yarali', 0], [28.5, 42.6, 'yatak', 0], [32.5, 42.6, 'yarali', 0], [34.5, 42.6, 'yatak', 0], [30.3, 43.4, 'hemsireB', 0],
        [18.6, 2.6, 'mermi', 0], [23.4, 2.6, 'mermi', 0], [23.4, 4.4, 'tufekler', 0], [18.6, 4.6, 'kiliclar', 0], [22.0, 5.4, 'sandik', 0],
        [25.6, 48.4, 'mermi', 0], [27.6, 48.4, 'mermi', 0], [29.6, 48.4, 'tufekler', 0], [32.8, 48.4, 'kiliclar', 0], [34.6, 48.4, 'mermi', 0], [35.6, 47.4, 'sandik', 0],
        [30.2, 2.2, 'direk', 0], [35.8, 2.2, 'direk', 0], [30.2, 6.8, 'direk', 0], [35.8, 6.8, 'direk', 0],   // palmiye örtüsünün direkleri
        [11.8, 36.2, 'direk', 0], [15.2, 36.2, 'direk', 0], [11.8, 39.6, 'direk', 0], [15.2, 39.6, 'direk', 0],
        [14.0, 7.0, 'masa', 1], [16.0, 47.6, 'masa', 1], [18.6, 4.6, 'sandik', 1], [22.6, 4.6, 'sandik', 1], [8.0, 48.5, 'tank', 1],
      ] }),
  };
  const K = WORLDS.kamp;   // eski kod için: varsayılan dünya
  const { MAP, GRID, SPAWNS, DECOR, cell, solid, castRay, los, move } = K;

  // Silahlar: [A tarafı modeli, B tarafı modeli]
  const WEAPONS = {
    tabanca: { name: 'Tabanca', models: ['Webley', 'Mauser C96'], dmg: 34, cd: 520, range: 14, spread: 0.035, speed: 1.0 },
    tufek: { name: 'Tüfek', models: ['Lee-Enfield', 'Osmanlı Mauser'], dmg: 80, cd: 1350, range: 30, spread: 0.006, speed: 0.92 },
    makineli: { name: 'Makineli', models: ['Lewis', 'MG 08/15'], dmg: 14, cd: 125, range: 18, spread: 0.07, speed: 0.8, auto: true },
    tekatim: { name: 'Tek Atımlık', models: ['Martini-Henry', 'Peabody-Martini'], dmg: 100, cd: 2300, range: 32, spread: 0.004, speed: 0.95 },
    // çifte: yan yana iki namlulu av tüfeği; her atışta 8 saçma (yakında çok güçlü, uzakta zayıf), iki atış sonra doldurma
    cifte: { name: 'Çifte', models: ['W&S çifte', 'Belçika çiftesi'], dmg: 14, pellets: 8, cd: 260, mag: 2, reload: 1500, range: 15, fall: 0.65, spread: 0.055, speed: 1.05 },
  };
  // sabit mitralyöz (Maxim): sadece yuvasına geçince
  const MG = { name: 'Mitralyöz', models: ['Maxim', 'Maxim'], dmg: 20, cd: 95, range: 32, spread: 0.022, speed: 0, auto: true };
  const TEAMS = { A: { name: 'Bedouins', color: '#e0523e' }, B: { name: 'Zabitans', color: '#4fb35a' } };
  const CHARS = {
    lawrence: { name: 'Lawrence', team: 'A', unique: true, w: ['tufek'] },
    kuscubasi: { name: 'Kuşçubaşı', team: 'B', unique: true, w: ['tabanca'] },
    bedevi: { name: 'Bedevi', w: ['tufek', 'tufek', 'tekatim', 'cifte'] },
    // Cephe 30'a 30 rolleri (seçilmez, maç başında rastgele dağıtılır)
    ingiliz: { name: 'İngiliz askeri', team: 'A', role: true, w: ['tufek', 'tufek', 'tufek', 'makineli'] },
    hintli: { name: 'Hintli asker (Sih)', team: 'A', role: true, w: ['tufek', 'tufek', 'tufek', 'makineli'] },
    seyh: { name: 'Bedevi şeyhi', team: 'A', role: true, w: ['tabanca', 'tekatim'] },
    osmanli: { name: 'Osmanlı askeri', team: 'B', role: true, w: ['tufek', 'tufek', 'tufek', 'makineli'] },
    cerkes: { name: 'Çerkes', team: 'B', role: true, w: ['tabanca', 'cifte', 'tufek'] },
  };
  // Sahra topu (1 birim ≈ 1 metre): yüksek patlayıcı mermi ~2,5 m içinde öldürür, ~11 m'ye kadar parça yarası; siper/duvar arkası büyük ölçüde korur.
  // Atış hızı gerçekte dakikada 4-8 (seri atışta daha fazla); burada ~4 sn'de bir. Uçuş süresi oynanabilirlik için kısaltılmış kavis.
  const GUN = { name: 'Sahra topu', models: ['QF 18-pounder', 'Krupp 7,5 cm'], cd: 4000, minR: 12, maxR: 75, trav: 0.7, kill: 2.5, radius: 11, dmg: 180, tankK: 1.3 };
  // Mark IV tankı (1917 Gazze): ~6 km/sa, iki yan kulede 6 librelik top (öne-yana ateş). Tüfek mermisi işlemez, top/tank mermisi işler.
  // Oyunda boyu ~3,6 m'ye küçültüldü (dar siper alanına sığsın). Kim yanına gelirse binebilir (karşı tarafın tankı ele geçirilebilir).
  const TANK = { name: 'Mark IV tankı', models: ['Mark IV · 6 librelik', 'Ganimet Mark IV · 6 librelik'], hp: 420, cd: 2600, arc: 1.9, speed: 1.7, back: 0.9, turn: 0.6, r: 1.15,
    he: { kill: 1.4, radius: 4.5, dmg: 130, tankK: 1.0 } };
  // 30 kişilik takımda kaç kişi hangi rolde (Lawrence ve Kuşçubaşı tek)
  const ROLES = { A: [['lawrence', 1], ['ingiliz', 10], ['hintli', 7], ['bedevi', 9], ['seyh', 3]], B: [['kuscubasi', 1], ['osmanli', 16], ['cerkes', 7], ['bedevi', 6]] };
  const BIG_TEAM = 30;
  const TEAM_MAX = TEAM_SIZE, WIN_ROUNDS = 4, ROUND_TIME = 150000, MAX_HP = 100;
  const SPEED = { walk: 2.3, run: 3.9 };

  const api = { N, MAP, GRID, SPAWNS, DECOR, cell, solid, castRay, los, move, WORLDS, EYE, MG, GUN, TANK, WEAPONS, TEAMS, CHARS, ROLES, BIG_TEAM, TEAM_MAX, WIN_ROUNDS, ROUND_TIME, MAX_HP, SPEED };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.BB = api;
})(this);
