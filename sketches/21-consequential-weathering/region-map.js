// A · I: Schwarze Pumpe on a map of the region. OpenStreetMap linework for about 150 x 150 km around the
// plant (borders, the Spree, larger lakes including the flooded pits, the open-cast mines, three towns),
// and Anna-Lena Mueller's time-lapse of 17 Sentinel-2 squares (10 x 10 km, 2015-2016, with her dates and a
// red box around the cooling towers) playing in its true place.
// Moving around works as in sketch 04 (Haida Gwaii): a perspective camera circles a point on the ground.
// Drag turns and tilts the map, Shift-drag or right-drag moves it, the wheel (or a pinch) zooms towards the
// pointer; Reset view flies back to the first view. Labels stay upright, whatever the angle.
// Close in, the 3D model of the plant appears (region-model.js, which gets the camera after every redraw).
// Data: images/region-map/ (scripts/make_region_map.py).

(() => {
  const box = document.getElementById('regmap');
  if (!box) return;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const page = box.closest('.page');
  const stage = box.querySelector('.rmap-stage');
  const base = box.querySelector('.rmap-base');
  const DIR = 'images/region-map/';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
  // The first view, in map km, seen from straight above with north up: from Welzow-Süd to Nochten,
  // Spremberg to Hoyerswerda. Reset view flies back here.
  const START = { x0: 57.5, x1: 95, y0: 64, y1: 88.5 };
  // Place names that are not in the data, placed by hand (map km), very faint
  const AREAS = [
    { t: 'GERMANY', x: 42, y: 60, big: true },
    { t: 'POLAND', x: 114, y: 46, big: true },
    { t: 'CZECHIA', x: 136, y: 147, big: true },
    { t: 'Brandenburg', x: 42, y: 67 },
    { t: 'Saxony', x: 42, y: 100 },
  ];
  // where a label sits beside its point on screen: 'r' right (default), 'l' left, 'u' above
  const PLACE = { Spremberg: 'u', Hoyerswerda: 'l' };

  let M = null, F = [], imgs = [], fi = 0;
  // Places on the map that open something (discover.js): a mine's name -> the id of what it opens.
  // A mine with a 'fill' in map.json is drawn filled with its satellite cut-out.
  const PICKS = { 'Welzow-Süd': 'welzow', Nochten: 'nochten' };
  // The four DWD weather stations whose wind (every 10 minutes) drives the radar map of 9 January 2015 (from
  // images/radar-map/map.json, moved into this map's km). Pointed at, each shows 'Weather Station'.
  const STATIONS = [
    { name: 'Cottbus', x: 72.72, y: 48.42 }, { name: 'Hoyerswerda', x: 67.97, y: 84.71 },
    { name: 'Doberlug-Kirchhain', x: 21.24, y: 62.23 }, { name: 'Görlitz', x: 116.4, y: 116.9 },
  ];
  const tip = document.createElement('span');
  tip.className = 'map-tip'; tip.textContent = 'Weather Station';
  stage.appendChild(tip);
  let tipFor = null;              // the station whose box shows; it follows the map when it redraws
  function placeTip() {
    if (!tipFor) return;
    const p = proj(tipFor.x, tipFor.y);
    if (!p) { tip.classList.remove('show'); return; }
    const br = base.getBoundingClientRect(), sr = stage.getBoundingClientRect();
    tip.style.left = (br.left - sr.left + p[0] / dpr) + 'px'; tip.style.top = (br.top - sr.top + p[1] / dpr - 6) + 'px';
  }
  function stationAt(x, y) {      // canvas px -> the station under the pointer, if any
    if (!M) return null;
    B = basis(cam);
    for (const s of STATIONS) { const p = proj(s.x, s.y); if (p && Math.hypot(p[0] - x, p[1] - y) < 11 * dpr) return { s, p }; }
    return null;
  }
  let fills = {}, hoverPick = null, hintedPick = null;
  // The red box in each time-lapse frame (it follows the clouds) opens something too, while the 3D model is not
  // shown at all. And clouds drift across the site, each on its own path and rhythm (map km, seconds):
  // - 'cloud': the white cumulus of 16 September 2016, once a minute, a little north of the plant, twice its size;
  // - 'raincloud': a grey rain cloud (28 July 2016, toned grey), every 80 seconds, further south and slower.
  const PICK_IDS = ['welzow', 'nochten', 'redbox', 'cloud', 'raincloud', 'puddle', 'puddle2', 'swarm'];
  // what each lake opens: the first rain's lake 'puddle' (DWD Teil 1), the second's 'puddle2' (the fact-checks),
  // then in turn
  const opens = {};
  let rains = 0, nextOpens = null;
  // Particles: every 95 seconds (offset from the clouds and the rain) a swarm of small crystals floats across the
  // screen from left to right, turning slowly: Anna-Lena's model of a silver iodide crystal (from card B).
  const SWARM = { every: 95, cross: 30, clock: still ? 14 : 40, n: 52 };   // the first swarm about 55 s after arriving
  let swarmImg = null;
  const swarm = Array.from({ length: SWARM.n }, (_, i) => ({
    y: 0.12 + 0.76 * ((i * 0.618) % 1),          // spread over the height
    lag: Math.random() * 0.35,                   // not all at once
    size: 9 + Math.random() * 7,                 // css px (9–16: big enough to click)
    rot: Math.random() * Math.PI * 2, spin: (Math.random() - 0.5) * 6,
    wob: Math.random() * Math.PI * 2, amp: 8 + Math.random() * 18,
  }));
  function swarmNow() {            // each particle's place on screen (canvas px), size and turn; null between swarms
    if (!swarmImg) return null;
    const t = SWARM.clock % SWARM.every;
    if (t > SWARM.cross) return null;
    const u = t / SWARM.cross;
    return swarm.map((q) => {
      const v = u * 1.35 - q.lag;
      return { x: (-0.05 + 1.1 * v) * W, y: q.y * H + Math.sin(v * 7 + q.wob) * q.amp * dpr, s: q.size * dpr, r: q.rot + v * q.spin, a: Math.min(1, Math.max(0, v * 10, 0), Math.max(0, (1 - v) * 10)) };
    }).filter((q) => q.x > -40 * dpr && q.x < W + 40 * dpr && q.a > 0);
  }
  // Rain: every 70 seconds (offset from the clouds) it rains for a few seconds over one of the lakes, each time
  // a different one; the lake then shows as a 'puddle', its satellite cut-out, for about five minutes, so that
  // after a while several lakes can be showing at once.
  const RAIN = { every: 70, fall: 6, fade: 1.5, stay: 300, clock: 45 };   // the first rain about 25 s after arriving; lakes stay 5 min
  let puddle = -1, rainT = 99, hoverPuddle = -1;
  const shown = still ? { 0: 99 } : {};
  if (still) { shown[3] = 99; opens[3] = 'puddle2'; }   // with less motion (no rain) two lakes show from the start       // lake -> seconds since the rain over it began
  const puddleImgs = [];
  let drops = [];
  function puddleAlpha(i) {
    const a = shown[i];
    if (a === undefined) return 0;
    const fadeIn = (a - RAIN.fall * 0.6) / RAIN.fade, fadeOut = still ? 1 : 1 - (a - RAIN.stay) / 3;
    return Math.max(0, Math.min(1, fadeIn, fadeOut));
    return 0;
  }
  function startRain() {
    if (!M || !M.puddles || !M.puddles.length) return;
    const free = M.puddles.map((_, i) => i).filter((i) => shown[i] === undefined);
    // a lake not showing yet; if all are showing, the one that has been there longest
    const k = free.length ? free[Math.floor(Math.random() * free.length)] : +Object.keys(shown).sort((x, y) => shown[y] - shown[x])[0];
    shown[k] = 0; puddle = k; rainT = 0; drops = [];
    opens[k] = nextOpens || (rains % 2 === 0 ? 'puddle' : 'puddle2'); nextOpens = null; rains += 1;
  }
  const DRIFT = [
    { id: 'cloud', key: 'cloud', every: 60, cross: 32, x0: 50, x1: 100, y: 72.6, scale: 2, clock: still ? 27 : 44 },
    { id: 'raincloud', key: 'rain_cloud', every: 80, cross: 44, x0: 48, x1: 102, y: 81.5, scale: 1.6, clock: still ? 7 : 30 },
  ];
  const modelShown = () => cam.dist < 6;     // as soon as the 3D model begins to show, the red box stops being clickable
  function driftNow(d) {           // where a cloud is now (its top-left, km), and how visible; null between crossings
    if (!M || !M[d.key] || !d.img) return null;
    const t = d.clock % d.every;
    if (t > d.cross) return null;
    const u = t / d.cross, w = M[d.key].w * d.scale, h = M[d.key].h * d.scale;
    const fade = Math.min(1, u * 8, (1 - u) * 8);
    return { x: lerp(d.x0, d.x1, u) - w / 2, y: d.y - h / 2, w, h, a: fade };
  }
  const anyDrift = () => DRIFT.some((d) => driftNow(d));
  function boxesNow() { return (M && M.sentinel.frames[fi] && M.sentinel.frames[fi].boxes) || []; }
  const glowOf = (id) => (hoverPick === id ? 1 : hintedPick === id ? 0.5 + 0.5 * Math.sin(performance.now() / 160) : 0);
  let visible = false, raf = 0, last = 0, held = 0, dirty = true;
  let W = 1, H = 1, dpr = 1;

  // the camera (after sketch 04): it looks at (tx, ty) on the ground from 'dist' km away; az is where the eye
  // stands around that point (0 = to the south, so north is up), el how far it leans from straight down
  const FL = 1 / Math.tan(32 * Math.PI / 360);                  // a 32° lens
  const cam = { tx: 75, ty: 75, az: 0, el: 0, dist: 100 };
  const EL_MAX = 1.35;                                          // about 77°: never quite level
  let B = null;
  function basis(c) {
    const sa = Math.sin(c.az), ca = Math.cos(c.az), se = Math.sin(c.el), ce = Math.cos(c.el);
    return { eye: [c.tx + c.dist * se * sa, c.ty + c.dist * se * ca, c.dist * ce], r: [ca, -sa, 0], u: [-ce * sa, -ce * ca, se], f: [-se * sa, -se * ca, -ce], near: c.dist * 0.04 };
  }
  // a point on the ground (map km) -> screen pixels, or null when it lies behind the eye
  function proj(x, y) {
    const dx = x - B.eye[0], dy = y - B.eye[1], dz = -B.eye[2];
    const zv = dx * B.f[0] + dy * B.f[1] + dz * B.f[2];
    if (zv < B.near) return null;
    return [W / 2 * (1 + (dx * B.r[0] + dy * B.r[1]) * FL * H / W / zv), H / 2 * (1 - (dx * B.u[0] + dy * B.u[1] + dz * B.u[2]) * FL / zv)];
  }
  // where a point of the screen meets the ground
  function unproj(sx, sy) {
    const nx = (sx / W * 2 - 1) * W / H / FL, ny = (1 - sy / H * 2) / FL;
    const d = [B.r[0] * nx + B.u[0] * ny + B.f[0], B.r[1] * nx + B.u[1] * ny + B.f[1], B.u[2] * ny + B.f[2]];
    if (d[2] > -1e-4) return null;
    const t = -B.eye[2] / d[2];
    return [B.eye[0] + d[0] * t, B.eye[1] + d[1] * t];
  }
  function startCam() {
    // the map runs under the text box on the right: the first view is centred on the part left of it
    const txt = page.querySelector(':scope > .text'), sr = stage.getBoundingClientRect(), tr = txt ? txt.getBoundingClientRect() : null;
    const covered = tr && tr.left > sr.left && tr.left < sr.right ? Math.max(0, sr.right - tr.left + 16) * dpr : 0;
    const Wv = Math.max(W * 0.4, W - covered);
    const w = START.x1 - START.x0, h = START.y1 - START.y0;
    const dist = Math.max(h / 2 * FL, w / 2 * FL * H / Wv);
    const kmPerPx = 2 * dist / FL / H;
    return { tx: (START.x0 + START.x1) / 2 + covered / 2 * kmPerPx, ty: (START.y0 + START.y1) / 2, az: 0, el: 0, dist };
  }
  function keepInside() {
    cam.tx = clamp(cam.tx, 0, M.width_km); cam.ty = clamp(cam.ty, 0, M.height_km);
    cam.dist = clamp(cam.dist, 1.2, 420); cam.el = clamp(cam.el, 0, EL_MAX);
  }
  let viewTouched = false;
  function size() {
    dpr = Math.min(2, devicePixelRatio || 1);
    const narrow = matchMedia('(max-width: 860px)').matches;
    const cw = stage.clientWidth;
    if (!cw) return;
    const ch = narrow || stage.clientHeight < 100 ? cw : stage.clientHeight;
    base.style.width = cw + 'px'; base.style.height = ch + 'px';
    const W2 = Math.round(cw * dpr), H2 = Math.round(ch * dpr);
    if (W2 === W && H2 === H) return;
    W = W2; H = H2; base.width = W; base.height = H;
    if (!viewTouched) Object.assign(cam, startCam());
    dirty = true;
  }

  // drawing ----------------------------------------------------------------------------------------
  // a line or ring through the camera; it breaks where a point falls behind the eye
  function trace(p, pts, close) {
    let pen = false, first = null;
    for (const [x, y] of pts) {
      const s = proj(x, y);
      if (!s) { pen = false; continue; }
      if (pen) p.lineTo(s[0], s[1]); else { p.moveTo(s[0], s[1]); pen = true; if (!first) first = s; }
    }
    if (close && first) p.closePath();
  }
  function polyPath(list) { const p = new Path2D(); for (const poly of list) for (const r of poly) trace(p, r, true); return p; }
  function linePath(list) { const p = new Path2D(); for (const l of list) trace(p, l, false); return p; }
  const font = (size, style = '') => `${style} ${size * dpr}px "Open Sans", system-ui, sans-serif`;
  function halo(g, txt, x, y) {
    g.save(); g.strokeStyle = 'rgba(60,66,68,.75)'; g.lineWidth = 3 * dpr; g.lineJoin = 'round'; g.strokeText(txt, x, y); g.restore();
    g.fillText(txt, x, y);
  }
  // a German name with the Sorbian name in smaller type underneath
  function label(g, name, sorb, X, Y, where, gap, size, style) {
    g.textAlign = where === 'l' ? 'right' : where === 'u' || where === 'c' ? 'center' : 'left';
    const dx = where === 'l' ? -gap : where === 'r' ? gap : 0;
    const lh = size * 1.25 * dpr, small = (size - 2.5) * 1.2 * dpr;
    const y = where === 'u' ? Y - gap - (sorb ? small : 0) - lh / 2 : Y - (sorb ? small / 2 : 0);
    g.textBaseline = 'middle';
    g.font = font(size, style); g.fillStyle = '#fff';
    halo(g, name, X + dx, y);
    if (sorb) {
      g.font = font(size - 2.5, style); g.fillStyle = 'rgba(255,255,255,.82)';
      halo(g, sorb, X + dx, y + lh / 2 + small / 2);
    }
  }
  const onScreen = (s, m = 40 * dpr) => s && s[0] > -m && s[1] > -m && s[0] < W + m && s[1] < H + m;

  // the picture on the ground: cut into small triangles, each drawn with its own flat transform, which
  // follows the perspective closely enough at this size
  function triangle(g, im, P0, P1, P2, u0, v0, u1, v1, u2, v2) {
    const cx = (P0[0] + P1[0] + P2[0]) / 3, cy = (P0[1] + P1[1] + P2[1]) / 3;
    const grow = (p) => { const dx = p[0] - cx, dy = p[1] - cy, l = Math.hypot(dx, dy) || 1; return [p[0] + dx / l * 0.7, p[1] + dy / l * 0.7]; };   // no hairline seams
    const [a0, a1, a2] = [grow(P0), grow(P1), grow(P2)];
    g.save();
    g.beginPath(); g.moveTo(a0[0], a0[1]); g.lineTo(a1[0], a1[1]); g.lineTo(a2[0], a2[1]); g.closePath(); g.clip();
    const den = (u1 - u0) * (v2 - v0) - (u2 - u0) * (v1 - v0);
    const a = ((P1[0] - P0[0]) * (v2 - v0) - (P2[0] - P0[0]) * (v1 - v0)) / den;
    const c = ((P2[0] - P0[0]) * (u1 - u0) - (P1[0] - P0[0]) * (u2 - u0)) / den;
    const b = ((P1[1] - P0[1]) * (v2 - v0) - (P2[1] - P0[1]) * (v1 - v0)) / den;
    const d = ((P2[1] - P0[1]) * (u1 - u0) - (P1[1] - P0[1]) * (u2 - u0)) / den;
    g.transform(a, b, c, d, P0[0] - a * u0 - c * v0, P0[1] - b * u0 - d * v0);
    // only this cell of the picture (with a pixel to spare), not the whole picture, so it stays quick
    const sx = Math.max(0, Math.floor(Math.min(u0, u1, u2)) - 1), sy = Math.max(0, Math.floor(Math.min(v0, v1, v2)) - 1);
    const sw = Math.min(im.naturalWidth || im.width, Math.ceil(Math.max(u0, u1, u2)) + 1) - sx, sh = Math.min(im.naturalHeight || im.height, Math.ceil(Math.max(v0, v1, v2)) + 1) - sy;
    g.drawImage(im, sx, sy, sw, sh, sx, sy, sw, sh);
    g.restore();
  }
  function drawPicture(g, im, S) {
    const c0 = proj(S.x, S.y), c1 = proj(S.x + S.w, S.y + S.h);
    const side = c0 && c1 ? Math.hypot(c1[0] - c0[0], c1[1] - c0[1]) : 4000;   // its size on screen, in pixels
    const N = Math.min(24, Math.max(cam.el < 0.02 ? 1 : 8, Math.ceil(side / 700)));   // small pieces when close (a huge stretched piece is not drawn)
    const iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height;
    const P = [];
    for (let j = 0; j <= N; j++) { P.push([]); for (let i = 0; i <= N; i++) P[j].push(proj(S.x + S.w * i / N, S.y + S.h * j / N)); }
    g.imageSmoothingEnabled = true;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const p00 = P[j][i], p10 = P[j][i + 1], p01 = P[j + 1][i], p11 = P[j + 1][i + 1];
      if (!p00 || !p10 || !p01 || !p11) continue;
      const u0 = iw * i / N, u1 = iw * (i + 1) / N, v0 = ih * j / N, v1 = ih * (j + 1) / N;
      triangle(g, im, p00, p10, p01, u0, v0, u1, v0, u0, v1);
      triangle(g, im, p11, p01, p10, u1, v1, u0, v1, u1, v0);
    }
  }

  function draw() {
    if (!M) return;
    dirty = false;
    B = basis(cam);
    const g = base.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, W, H);
    g.lineJoin = 'round'; g.lineCap = 'round';
    const lakes = polyPath(M.lakes), mines = polyPath(M.mines.flatMap((m) => m.polygons));
    g.fillStyle = 'rgba(255,255,255,.13)'; g.fill(lakes, 'evenodd');
    g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 0.7 * dpr; g.stroke(lakes);
    g.fillStyle = 'rgba(30,32,33,.38)'; g.fill(mines, 'evenodd');
    g.strokeStyle = '#fff'; g.lineWidth = 0.9 * dpr; g.stroke(mines);
    // the puddle(s) after the rain: a lake shown as its satellite cut-out
    { const im = new Image(); im.onload = () => { swarmImg = im; wake(); }; im.src = DIR + 'particle-silver-iodide.png'; }
    if (M.puddles) M.puddles.forEach((pd, i) => {
      const a = puddleAlpha(i);
      if (!a || !puddleImgs[i]) return;
      g.save(); g.globalAlpha = a; drawPicture(g, puddleImgs[i], pd.fill); g.restore();
      if (a > 0.5) {
        const path = polyPath(pd.polygons);
        const glow = i === hoverPuddle && (hoverPick === 'puddle' || hoverPick === 'puddle2') ? 1 : hintedPick && hintedPick === opens[i] ? glowOf(hintedPick) : 0;
        g.save();
        if (glow) { g.shadowColor = `rgba(255,255,255,${0.6 + 0.4 * glow})`; g.shadowBlur = (6 + 16 * glow) * dpr; }
        g.strokeStyle = `rgba(255,255,255,${glow ? 1 : 0.8 * a})`; g.lineWidth = (glow ? 1.8 : 0.9) * dpr; g.stroke(path);
        if (glow) g.stroke(path);
        g.restore();
      }
    });
    // mines that open something: filled with their satellite cut-out; a white glow when pointed at, flashing as a hint
    for (const m of M.mines) {               // mines with a satellite cut-out (Welzow-Süd, Nochten)
      if (m.fill && fills[m.name] && !PICKS[m.name]) {
        drawPicture(g, fills[m.name], m.fill);
        g.strokeStyle = '#fff'; g.lineWidth = 0.9 * dpr; g.stroke(polyPath(m.polygons));
      }
    }
    for (const m of M.mines) {
      const id = PICKS[m.name];
      if (!id) continue;
      if (m.fill && fills[m.name]) drawPicture(g, fills[m.name], m.fill);
      const path = polyPath(m.polygons);
      const glow = hoverPick === id ? 1 : hintedPick === id ? 0.5 + 0.5 * Math.sin(performance.now() / 160) : 0;
      g.save();
      if (glow) { g.shadowColor = `rgba(255,255,255,${0.6 + 0.4 * glow})`; g.shadowBlur = (6 + 16 * glow) * dpr; }
      g.strokeStyle = '#fff'; g.lineWidth = (glow ? 1.8 : 0.9) * dpr; g.stroke(path);
      if (glow) g.stroke(path);
      g.restore();
    }
    g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 1.3 * dpr; g.stroke(linePath(M.rivers.flatMap((r) => r.lines)));
    g.setLineDash([4 * dpr, 3 * dpr]);
    g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 0.9 * dpr; g.stroke(linePath(M.borders_state));
    g.setLineDash([9 * dpr, 3 * dpr, 1.5 * dpr, 3 * dpr]);
    g.strokeStyle = '#fff'; g.lineWidth = 1.4 * dpr; g.stroke(linePath(M.borders_country));
    g.setLineDash([]);
    // the time-lapse frame, with a thin white frame
    const S = M.sentinel, im = imgs[fi];
    if (im) drawPicture(g, im, S);
    // the red box of this frame: glows when pointed at (not while the 3D model stands there)
    const gb = glowOf('redbox');
    if (gb && !modelShown()) for (const [x0, y0, x1, y1] of boxesNow()) {
      const q = new Path2D(); trace(q, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], true);
      g.save(); g.shadowColor = `rgba(255,255,255,${0.6 + 0.4 * gb})`; g.shadowBlur = (6 + 16 * gb) * dpr;
      g.strokeStyle = '#fff'; g.lineWidth = 2 * dpr; g.stroke(q); g.stroke(q); g.restore();
    }
    const edge = new Path2D(); trace(edge, [[S.x, S.y], [S.x + S.w, S.y], [S.x + S.w, S.y + S.h], [S.x, S.y + S.h]], true);
    g.strokeStyle = '#fff'; g.lineWidth = 1 * dpr; g.stroke(edge);
    // the drifting clouds, each with a faint shadow on the ground to the south-east, and a glow when pointed at
    for (const d of DRIFT) {
      const cl = driftNow(d);
      if (!cl) continue;
      const gc = glowOf(d.id), pad = cl.w * 0.12;
      g.save();
      g.globalAlpha = 0.22 * cl.a; g.filter = 'brightness(0)';
      drawPicture(g, d.img, { x: cl.x + 0.35, y: cl.y + 0.55, w: cl.w, h: cl.h });
      g.restore();
      g.save(); g.globalAlpha = cl.a;
      if (gc) drawPicture(g, d.glow, { x: cl.x - pad, y: cl.y - pad, w: cl.w + 2 * pad, h: cl.h + 2 * pad });
      else drawPicture(g, d.img, cl);
      g.restore();
    }

    // the swarm of particles, on the screen (not on the ground), glowing when pointed at
    const sw = swarmNow();
    if (sw) {
      const gs = glowOf('swarm');
      g.save();
      if (gs) { g.shadowColor = `rgba(255,255,255,${0.7 + 0.3 * gs})`; g.shadowBlur = (6 + 14 * gs) * dpr; }
      for (const q of sw) {
        g.save(); g.globalAlpha = q.a; g.translate(q.x, q.y); g.rotate(q.r);
        const k = q.s / Math.max(swarmImg.naturalWidth, swarmImg.naturalHeight);
        g.drawImage(swarmImg, -swarmImg.naturalWidth * k / 2, -swarmImg.naturalHeight * k / 2, swarmImg.naturalWidth * k, swarmImg.naturalHeight * k);
        g.restore();
      }
      g.restore();
    }
    // the rain: short streaks falling onto the lake, and small rings where they land
    if (drops.length) {
      g.save(); g.lineCap = 'round';
      const streaks = new Path2D(), rings = new Path2D();
      for (const d of drops) {
        const s = proj(d.x, d.y);
        if (!s) continue;
        if (d.t < d.life) {
          const u = d.t / d.life, L = 70 * dpr * (1 - u), len = 11 * dpr;
          streaks.moveTo(s[0] - 0.25 * L, s[1] - L); streaks.lineTo(s[0] - 0.25 * (L - len), s[1] - L + len);
        } else {
          const r = (d.t - d.life) * 14 * dpr + 1;
          rings.moveTo(s[0] + r, s[1]); rings.ellipse(s[0], s[1], r, r * 0.55, 0, 0, Math.PI * 2);
        }
      }
      g.strokeStyle = 'rgba(235,242,255,.75)'; g.lineWidth = 1.1 * dpr; g.stroke(streaks);
      g.strokeStyle = 'rgba(235,242,255,.35)'; g.lineWidth = 0.8 * dpr; g.stroke(rings);
      g.restore();
    }

    // labels, upright on the screen
    g.fillStyle = 'rgba(255,255,255,.5)'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const a of AREAS) {
      const s = proj(a.x, a.y);
      if (!onScreen(s)) continue;
      g.font = a.big ? font(11, '600') : font(10);
      if (a.big) g.letterSpacing = `${2 * dpr}px`;
      g.fillText(a.t, s[0], s[1]);
      g.letterSpacing = '0px';
    }
    for (const m of M.mines) { const s = proj(m.label[0], m.label[1]); if (onScreen(s)) label(g, m.name, m.name_sorbian, s[0], s[1], 'c', 0, 11, 'italic'); }
    for (const t of M.towns) {
      const s = proj(t.x, t.y);
      if (!onScreen(s)) continue;
      const r = (t.place === 'city' ? 3.4 : 2.6) * dpr;
      g.beginPath(); g.arc(s[0], s[1], r, 0, Math.PI * 2); g.fillStyle = '#fff'; g.fill();
      g.strokeStyle = 'rgba(60,66,68,.8)'; g.lineWidth = 1 * dpr; g.stroke();
      label(g, t.name, t.name_sorbian, s[0], s[1], PLACE[t.name] || 'r', 7 * dpr, t.place === 'city' ? 13 : 12, '');
    }
    // weather stations: a small white ring with a dot (the usual symbol for a station)
    for (const st of STATIONS) {
      const p = proj(st.x, st.y);
      if (!onScreen(p)) continue;
      g.beginPath(); g.arc(p[0], p[1], 4.5 * dpr, 0, Math.PI * 2);
      g.fillStyle = 'rgba(60,66,68,.55)'; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1.3 * dpr; g.stroke();
      g.beginPath(); g.arc(p[0], p[1], 1.4 * dpr, 0, Math.PI * 2); g.fillStyle = '#fff'; g.fill();
    }
    placeTip();
    // the plant: named under the picture, as it appears on screen (the red box in the picture marks the towers)
    const corners = [[S.x, S.y], [S.x + S.w, S.y], [S.x, S.y + S.h], [S.x + S.w, S.y + S.h]].map(([x, y]) => proj(x, y)).filter(Boolean);
    if (corners.length === 4) {
      const c = proj(M.plant.x, M.plant.y), low = Math.max(...corners.map((p) => p[1]));
      g.font = font(11, '600'); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'top';
      halo(g, 'Schwarze Pumpe', c[0], low + 5 * dpr);
    }
    drawCompass(g);
    box.dispatchEvent(new CustomEvent('regmap:view', { detail: { B, proj, pickBox, dist: cam.dist, W, H, dpr, left: base.offsetLeft, top: base.offsetTop, cssW: W / dpr, cssH: H / dpr } }));
  }
  // bottom right: north, turning with the map; a scale bar while the map is seen from (nearly) above
  function drawCompass(g) {
    const a = proj(cam.tx, cam.ty), b = proj(cam.tx, cam.ty - 1);
    // clear of the right-hand column (text box, Archive button), which lies over the map
    const col = page.querySelector(':scope > .text'), sr = stage.getBoundingClientRect(), cr = col ? col.getBoundingClientRect() : null;
    const inset = cr && cr.left > sr.left && cr.left < sr.right ? (sr.right - cr.left + 12) * dpr : 0;
    const X = W - inset - 26 * dpr, Y = H - 30 * dpr, R = 13 * dpr;
    g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.lineWidth = 1 * dpr;
    g.beginPath(); g.arc(X, Y, R, 0, Math.PI * 2); g.stroke();
    if (a && b) {
      const ang = Math.atan2(b[1] - a[1], b[0] - a[0]), ux = Math.cos(ang), uy = Math.sin(ang), L = R * 0.8;
      g.lineWidth = 1.6 * dpr;
      g.beginPath(); g.moveTo(X - ux * L, Y - uy * L); g.lineTo(X + ux * L, Y + uy * L); g.stroke();
      const hx = X + ux * L, hy = Y + uy * L;
      g.beginPath(); g.moveTo(hx, hy);
      g.lineTo(hx - 6 * dpr * Math.cos(ang - 0.45), hy - 6 * dpr * Math.sin(ang - 0.45));
      g.lineTo(hx - 6 * dpr * Math.cos(ang + 0.45), hy - 6 * dpr * Math.sin(ang + 0.45));
      g.fill();
      g.font = font(9, '600'); g.textAlign = 'center'; g.textBaseline = 'middle';
      halo(g, 'N', X + ux * (R + 8 * dpr), Y + uy * (R + 8 * dpr));
    }
    if (cam.el < 0.35) {
      const kmPx = 1 / (2 * cam.dist / FL / H);                  // pixels per km at the centre
      const km = [1, 2, 5, 10, 20, 50].find((v) => v * kmPx >= 50 * dpr) || 50;
      const L = km * kmPx, x1 = X - R - 22 * dpr, x = x1 - L, y = H - 16 * dpr;
      g.lineWidth = 1.2 * dpr;
      g.beginPath(); g.moveTo(x, y - 4 * dpr); g.lineTo(x, y); g.lineTo(x1, y); g.lineTo(x1, y - 4 * dpr); g.stroke();
      g.font = font(10); g.textAlign = 'left'; g.textBaseline = 'bottom';
      halo(g, `${km} km`, x + 4 * dpr, y - 3 * dpr);
    }
  }

  // the clock: the time-lapse frame, a flight back to the first view, and redrawing when something changed ----
  let fly = null;
  const ease = (u) => (u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2);
  function flyTo(to) {
    to.az = cam.az + Math.atan2(Math.sin(to.az - cam.az), Math.cos(to.az - cam.az));   // the short way round
    if (still) { Object.assign(cam, to); dirty = true; return; }
    fly = { from: { ...cam }, to, t0: performance.now(), dur: 1100 };
    wake();
  }
  function stepFly(now) {
    if (!fly) return;
    const u = clamp((now - fly.t0) / fly.dur, 0, 1), e = ease(u);
    for (const k in fly.to) cam[k] = k === 'dist' ? Math.exp(lerp(Math.log(fly.from[k]), Math.log(fly.to[k]), e)) : lerp(fly.from[k], fly.to[k], e);
    if (u >= 1) fly = null;
    dirty = true;
  }
  function loop(now) {
    raf = 0;
    const dt = Math.min(0.1, (now - last) / 1000 || 0);
    last = now;
    if (!still && F.length) { held += dt; if (held >= M.sentinel.seconds_per_frame) { held = 0; fi = (fi + 1) % F.length; dirty = true; } }
    stepFly(now);
    if (hintedPick) dirty = true;   // the hint glow flashes
    if (!still && M.puddles) {                   // the rain
      const before = Math.floor(RAIN.clock / RAIN.every);
      RAIN.clock += dt;
      if (Math.floor(RAIN.clock / RAIN.every) !== before) startRain();
      for (const k of Object.keys(shown)) {      // the lakes' ages; a lake goes after about five minutes
        const a0 = shown[k], a = (shown[k] += dt);
        if ((a0 < RAIN.fall + RAIN.fade + 1) || a > RAIN.stay) dirty = true;
        if (a > RAIN.stay + 3) { delete shown[k]; if (+k === hoverPuddle && (hoverPick === 'puddle' || hoverPick === 'puddle2')) { hoverPick = null; hoverPuddle = -1; base.classList.remove('over-pick'); } }
      }
      if (rainT < RAIN.fall + RAIN.fade + 1.5) {
        rainT += dt; dirty = true;
        const pd = M.puddles[puddle];
        if (pd && rainT < RAIN.fall) {           // new drops over the lake (and a little around it)
          const ring = pd.polygons[0][0];
          const xs = ring.map((q) => q[0]), ys = ring.map((q) => q[1]);
          const x0 = Math.min(...xs) - 0.5, x1 = Math.max(...xs) + 0.5, y0 = Math.min(...ys) - 0.5, y1 = Math.max(...ys) + 0.5;
          const n = Math.round(dt * 160 * Math.min(1, rainT, RAIN.fall - rainT));
          for (let i = 0; i < n; i++) drops.push({ x: lerp(x0, x1, Math.random()), y: lerp(y0, y1, Math.random()), t: 0, life: 0.35 + Math.random() * 0.25 });
        }
        for (const d of drops) d.t += dt;
        drops = drops.filter((d) => d.t < d.life + 0.4);
      }
    }
    {                                            // the swarm of particles
      const was = !!swarmNow();
      if (!still) SWARM.clock += dt;
      if (was || swarmNow()) dirty = true;
      if (was && !swarmNow() && hoverPick === 'swarm') { hoverPick = null; base.classList.remove('over-pick'); }
    }
    for (const d of DRIFT) {                    // the clouds drift
      const was = !!driftNow(d);
      if (!still) d.clock += dt;
      if (was || driftNow(d)) dirty = true;
      if (was && !driftNow(d) && hoverPick === d.id) { hoverPick = null; base.classList.remove('over-pick'); }
    }
    if (dirty) draw();
    if (visible) raf = requestAnimationFrame(loop);
  }
  function wake() { dirty = true; if (visible && !raf) { last = performance.now(); raf = requestAnimationFrame(loop); } }

  // moving around, as in sketch 04: drag turns and tilts, Shift-drag or right-drag moves, the wheel zooms ----
  const ground = () => 2 * cam.dist / FL / H;                     // km per screen pixel at the centre
  function pan(dx, dy) {
    const sa = Math.sin(cam.az), ca = Math.cos(cam.az), s = ground(), k = s / Math.max(Math.cos(cam.el), 0.3);
    cam.tx += -ca * dx * s - sa * dy * k; cam.ty += sa * dx * s - ca * dy * k;
  }
  function zoomAt(f, sx, sy) {                                    // f > 1 comes closer; the point under (sx, sy) stays put
    B = basis(cam); const a = unproj(sx, sy);
    cam.dist /= f; keepInside();
    B = basis(cam); const b = unproj(sx, sy);
    if (a && b) { cam.tx += a[0] - b[0]; cam.ty += a[1] - b[1]; }
    keepInside();
  }
  // which pick lies under a point of the screen (canvas pixels), and where a pick is on screen
  function inside(pt, ring) {
    let c = false;
    for (let i = 0, k = ring.length - 1; i < ring.length; k = i++) {
      const [xi, yi] = ring[i], [xk, yk] = ring[k];
      if ((yi > pt[1]) !== (yk > pt[1]) && pt[0] < (xk - xi) * (pt[1] - yi) / (yk - yi) + xi) c = !c;
    }
    return c;
  }
  let lastPuddle = -1;
  function pickAt(x, y) {
    if (!M) return null;
    B = basis(cam);
    const sw0 = swarmNow();
    if (sw0 && sw0.some((q) => Math.hypot(q.x - x, q.y - y) < Math.max(q.s * 0.8, 15 * dpr))) return 'swarm';
    const gpt = unproj(x, y);
    if (!gpt) return null;
    const sw = swarmNow();                                      // a particle of the swarm (generous, they are small)
    if (sw && sw.some((q) => Math.hypot(q.x - x, q.y - y) < Math.max(q.s * 0.8, 15 * dpr))) return 'swarm';
    for (const d of DRIFT) {                                    // a cloud, where it is not see-through
      const cl = driftNow(d), A = d.alpha;
      if (!cl || !A || gpt[0] <= cl.x || gpt[0] >= cl.x + cl.w || gpt[1] <= cl.y || gpt[1] >= cl.y + cl.h) continue;
      const u = Math.floor((gpt[0] - cl.x) / cl.w * A.w), v = Math.floor((gpt[1] - cl.y) / cl.h * A.h);
      if (A.a[v * A.w + u] > 60) return d.id;
    }
    if (M.puddles) for (const k of Object.keys(shown)) {     // a lake showing after the rain
      const pd = M.puddles[k];
      if (puddleAlpha(+k) > 0.5 && pd.polygons.some((poly) => inside(gpt, poly[0]) && !poly.slice(1).some((h) => inside(gpt, h)))) { lastPuddle = +k; return opens[k] || 'puddle'; }
    }
    if (!modelShown()) for (const [x0, y0, x1, y1] of boxesNow()) {   // the red box, at least about 18 px across
      const c = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => proj(x, y));
      if (c.some((q) => !q)) continue;
      const xs = c.map((q) => q[0]), ys = c.map((q) => q[1]), m = 9 * dpr;
      const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
      const hw = Math.max((Math.max(...xs) - Math.min(...xs)) / 2, m), hh = Math.max((Math.max(...ys) - Math.min(...ys)) / 2, m);
      if (Math.abs(x - cx) <= hw && Math.abs(y - cy) <= hh) return 'redbox';
    }
    for (const m of M.mines) {
      const id = PICKS[m.name];
      if (id && m.polygons.some((poly) => inside(gpt, poly[0]) && !poly.slice(1).some((h) => inside(gpt, h)))) return id;
    }
    return null;
  }
  function pickBox(id) {           // the middle and top of a pick on screen, in canvas pixels
    const m = M.mines.find((q) => PICKS[q.name] === id);
    if (!m) return null;
    const pts = m.polygons.flatMap((poly) => poly[0]).map(([x, y]) => proj(x, y)).filter(Boolean);
    if (!pts.length) return null;
    const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]);
    return { x: (Math.min(...xs) + Math.max(...xs)) / 2, top: Math.min(...ys), bottom: Math.max(...ys) };
  }
  box.addEventListener('discover:state', (e) => {
    hintedPick = PICK_IDS.includes(e.detail.hinted) ? e.detail.hinted : null;
    if ((hintedPick === 'puddle' || hintedPick === 'puddle2') && M && M.puddles) {
      const want = hintedPick;
      const showing = () => Object.keys(shown).map(Number).filter((k) => puddleAlpha(k) >= 0.5 && opens[k] === want);
      if (!showing().length) { nextOpens = want; RAIN.clock = Math.ceil(RAIN.clock / RAIN.every) * RAIN.every - 0.01; }   // rain now, over a lake that opens it
      const target = () => { const k = showing()[0] ?? puddle, pd = M.puddles[k]; if (pd) flyTo({ tx: pd.centre[0], ty: pd.centre[1], az: cam.az, el: cam.el, dist: Math.min(cam.dist, 30) }); };
      if (showing().length) target(); else setTimeout(target, 200);
    }
    if (hintedPick === 'swarm' && !swarmNow()) SWARM.clock = Math.ceil(SWARM.clock / SWARM.every) * SWARM.every;   // the swarm comes now
    const hd = DRIFT.find((d) => d.id === hintedPick);
    if (hd && !driftNow(hd)) hd.clock = Math.ceil(hd.clock / hd.every) * hd.every;   // that cloud comes now
    wake();
  });
  const toCanvas = (e) => { const r = base.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H]; };
  const touched = () => { viewTouched = true; fly = null; base.style.touchAction = 'none'; };
  base.addEventListener('wheel', (e) => { e.preventDefault(); touched(); const [X, Y] = toCanvas(e); zoomAt(Math.exp(-e.deltaY * 0.0015), X, Y); wake(); }, { passive: false });
  base.addEventListener('dblclick', (e) => { touched(); const [X, Y] = toCanvas(e); zoomAt(2, X, Y); wake(); });
  base.addEventListener('contextmenu', (e) => e.preventDefault());
  page.querySelector('.rmap-reset').addEventListener('click', () => { viewTouched = false; flyTo(startCam()); });
  // discover.js asks the map to glide by some screen pixels (to make room for a pop-up above a place)
  box.addEventListener('regmap:nudge', (e) => {
    const keep = { ...cam };
    pan(e.detail.dx * dpr, e.detail.dy * dpr); keepInside();
    const to = { ...cam };
    Object.assign(cam, keep);
    viewTouched = true; flyTo(to);
  });
  // discover.js asks the map to fly to a place (for a hint)
  box.addEventListener('regmap:goto', (e) => { viewTouched = true; const d = e.detail; flyTo({ tx: d.x, ty: d.y, az: cam.az, el: cam.el, dist: d.dist || cam.dist }); });
  const pointers = new Map();
  let pinch0 = 0, mid0 = null, moving = false, down = null;
  base.addEventListener('pointerdown', (e) => {
    touched();
    pointers.set(e.pointerId, toCanvas(e));
    down = pointers.size === 1 ? toCanvas(e) : null;
    moving = e.shiftKey || e.altKey || e.button !== 0;
    try { base.setPointerCapture(e.pointerId); } catch (err) { /* fine without */ }
    if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinch0 = Math.hypot(a[0] - b[0], a[1] - b[1]); mid0 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; }
    base.style.cursor = 'grabbing';
  });
  base.addEventListener('pointermove', (e) => {
    if (!pointers.has(e.pointerId)) {
      if (!pointers.size) {
        const [x, y] = toCanvas(e), pk = pickAt(x, y);
        const isLake = pk === 'puddle' || pk === 'puddle2';
        if (pk !== hoverPick || (isLake && lastPuddle !== hoverPuddle)) { hoverPick = pk; hoverPuddle = isLake ? lastPuddle : -1; base.classList.toggle('over-pick', !!pk); wake(); }
        const st = stationAt(x, y);
        tip.classList.toggle('show', !!st);
        tipFor = st ? st.s : null; placeTip();
        box.dispatchEvent(new CustomEvent('regmap:hover', { detail: { x, y } }));
      }
      return;
    }
    const prev = pointers.get(e.pointerId), cur = toCanvas(e);
    pointers.set(e.pointerId, cur);
    const dx = (cur[0] - prev[0]) / dpr, dy = (cur[1] - prev[1]) / dpr;   // in CSS pixels
    if (pointers.size === 2) {                                    // two fingers: pinch to zoom, move together to move the map
      const [a, b] = [...pointers.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      if (pinch0) zoomAt(d / pinch0, mid[0], mid[1]);
      if (mid0) pan((mid[0] - mid0[0]), (mid[1] - mid0[1]));
      pinch0 = d; mid0 = mid;
    } else if (moving) {
      pan(dx * dpr, dy * dpr);
    } else {                                                      // turn around the centre, and lean
      cam.az -= dx * 0.006;
      cam.el = clamp(cam.el - dy * 0.005, 0, EL_MAX);
    }
    keepInside();
    wake();
  });
  const up = (e) => {
    const p = toCanvas(e);
    if (down && e.type === 'pointerup' && Math.hypot(p[0] - down[0], p[1] - down[1]) < 5 * dpr) {
      const pk = pickAt(p[0], p[1]);
      if (pk) { B = basis(cam); box.dispatchEvent(new CustomEvent('discover:open', { detail: { id: pk, at: unproj(p[0], p[1]) } })); }
      else box.dispatchEvent(new CustomEvent('regmap:click', { detail: { x: p[0], y: p[1] } }));
    }
    down = null;
    pointers.delete(e.pointerId); pinch0 = 0; mid0 = null; if (!pointers.size) base.style.cursor = 'grab'; };
  base.addEventListener('pointerup', up);
  base.addEventListener('pointerleave', () => { tip.classList.remove('show'); tipFor = null; });
  base.addEventListener('pointerleave', () => { if (hoverPick) { hoverPick = null; base.classList.remove('over-pick'); wake(); } });
  base.addEventListener('pointercancel', up);

  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible && M) { size(); wake(); } }).observe(box);
  new ResizeObserver(() => { if (M) { size(); wake(); } }).observe(stage);

  // load ------------------------------------------------------------------------------------------
  (async () => {
    M = await (await fetch(DIR + 'map.json')).json();
    F = M.sentinel.frames;
    imgs = F.map(() => null);
    F.forEach((f, i) => { const im = new Image(); im.onload = () => { imgs[i] = im; if (i === fi) wake(); }; im.src = DIR + f.file; });
    for (const m of M.mines) if (m.fill) { const im = new Image(); im.onload = () => { fills[m.name] = im; wake(); }; im.src = DIR + m.fill.file; }
    if (M.puddles) M.puddles.forEach((pd, i) => { const im = new Image(); im.onload = () => { puddleImgs[i] = im; wake(); }; im.src = DIR + pd.fill.file; });
    for (const d of DRIFT) if (M[d.key]) {   // each cloud, a glowing copy of it (for pointing at), and where it is see-through
      const im = new Image();
      im.onload = () => {
        const w = im.naturalWidth, h = im.naturalHeight, pad = Math.round(w * 0.12);
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        const cg = c.getContext('2d', { willReadFrequently: true }); cg.drawImage(im, 0, 0);
        const px = cg.getImageData(0, 0, w, h).data, a = new Uint8Array(w * h);
        for (let i = 0; i < w * h; i++) a[i] = px[i * 4 + 3];
        d.alpha = { w, h, a };
        const gl = document.createElement('canvas'); gl.width = w + 2 * pad; gl.height = h + 2 * pad;
        const gg = gl.getContext('2d');
        gg.shadowColor = 'rgba(255,255,255,1)'; gg.shadowBlur = pad * 0.6;
        gg.drawImage(im, pad, pad); gg.drawImage(im, pad, pad);
        d.glow = gl; d.img = im;
        wake();
      };
      im.src = DIR + M[d.key].file;
    }
    try { await document.fonts.load('13px "Open Sans"'); } catch (e) { /* the fallback font is fine */ }
    size();
    draw();
    wake();
  })();
})();
