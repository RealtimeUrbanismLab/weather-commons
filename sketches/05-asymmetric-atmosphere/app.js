// Asymmetric Atmosphere: downstream effects of marine cloud brightening.
// The map is a 3D model drawn with WebGL 2 and no libraries: a sheet of map above a construction grid that you orbit,
// pan and zoom as in a 3D modelling program. Tipping elements are extruded up out of the sheet or pushed down below it.
// Data: data/maps.json and data/tipping.json, made by the scripts in tools/ from Hirasawa et al. (2023).

const EXPS = {
  R1: { name: 'NE Pacific', subject: 'MCB in the NE Pacific', applied: 'MCB in the NE Pacific', boxes: [{ lat: [0, 30], lon: [-150, -110], label: 'NE Pacific' }] },
  R2: { name: 'SE Pacific', subject: 'MCB in the SE Pacific', applied: 'MCB in the SE Pacific', boxes: [{ lat: [-30, 0], lon: [-110, -70], label: 'SE Pacific' }] },
  R3: { name: 'SE Atlantic', subject: 'MCB in the SE Atlantic', applied: 'MCB in the SE Atlantic', boxes: [{ lat: [-30, 0], lon: [-25, 15], label: 'SE Atlantic' }] },
  R1R2R3: { name: 'All three', subject: 'MCB in all three regions', applied: 'MCB in all three regions', boxes: [] },
  SSP: { name: 'None (warming alone)', subject: 'SSP2-4.5 warming without MCB', applied: 'SSP2-4.5 warming alone, without MCB', boxes: [] },
};
EXPS.R1R2R3.boxes = [...EXPS.R1.boxes, ...EXPS.R2.boxes, ...EXPS.R3.boxes];
const MCB_EXPS = ['R1', 'R2', 'R3', 'R1R2R3'];

// Colour scales from the paper's figures (ColorBrewer, 11 classes). Negative first.
const SCALES = {
  PRECT: {
    label: 'Precipitation change', unit: 'mm/day', step: 0.25,
    colors: ['#543005', '#8c510a', '#bf812d', '#dfc27d', '#f6e8c3', '#f5f5f5', '#c7eae5', '#80cdc1', '#35978f', '#01665e', '#003c30'],
  },
  TREFHT: {
    label: 'Temperature change', unit: '°C', step: 0.5,
    colors: ['#053061', '#2166ac', '#4393c3', '#92c5de', '#d1e5f0', '#f7f7f7', '#fddbc7', '#f4a582', '#d6604d', '#b2182b', '#67001f'],
  },
};

// ---------- settings ----------
// The model is built in degrees: x runs east from the map's left edge (0–360), y north from its bottom edge, z up.
// VIEW: the opening camera. az turns the view about the vertical (0 looks due north; negative swings the eye
// west, so the map sits at an angle); el is the angle from looking straight down; lens is the field of view.
const VIEW = { az: -17, el: 50, lens: 28 };
// The cloud layer over brightened regions: its base and top, in degrees above the map, and its drift (degrees a second).
const CLOUD = { base: 6, top: 11, drift: 0.35 };
// Box height = EXTRUDE × √(change ÷ σ), in degrees, with change ÷ σ capped at Z_CAP.
const EXTRUDE = 4.5, Z_CAP = 30, MIN_HEIGHT = 1.5;
// Labels on the ground: text height, padding and gap from the box, in degrees.
const LABEL = { size: 3, region: 4.2, pad: 0.7, gap: 0.8, bar: 0 };

// Results, in the paper's terms, and the shape each one gives its box.
const KINDS = {
  toward: { word: 'Increased risk', verb: 'increases the tipping risk for', shape: 'raised' },
  unclear: { word: 'No significant change', verb: 'has no significant effect on the tipping risk for', shape: 'flat' },
  away: { word: 'Reduced risk', verb: 'reduces the tipping risk for', shape: 'sunk' },
};

// Short names for the labels on the map. Where each label lies: 's' on the ground south of the box, from its
// west edge (default); 'se' south of it, ending at its east edge; 'w' west of it; 'e' east of it.
// South-facing labels stay in front of their box in the opening view.
const SHORT = {
  Amazon_MCWD: 'Amazon rainforest',
  Sahel_P: 'Sahel monsoon',
  caribbean_meandhw: 'Caribbean reefs',
  coralsea_meandhw: 'Coral Sea reefs',
  westindian_meandhw: 'W. Indian Ocean reefs',
  AMOC: 'AMOC',
  NAtl_HBLT: 'Subpolar gyre',
  Barents_MA_SIC: 'Barents sea ice',
  Greenland_Ts: 'Greenland ice sheet',
  NAmerica_PF_soilice: 'N. American permafrost',
  Eurasia_PF_soilice: 'Eurasian permafrost',
  Amundsen_wind: 'Amundsen Sea winds',
  EastAntarctic_JetLat: 'Southern westerly jet',
};
const LABEL_AT = { caribbean_meandhw: 'w', AMOC: 'se', Greenland_Ts: 'e' };
// Small sideways nudges for crowded labels, in degrees of longitude (negative is west).
const LABEL_SHIFT = { AMOC: -14 };
// Names on the map that break onto a second line (the column and the panel keep them on one).
const MAP_NAME = { Greenland_Ts: 'Greenland\nice sheet' };
const LINE = 1.15; // line spacing of a two-line name, in text heights

const cssVar = (name, fallback) => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
const EDGE = cssVar('--brightened-edge', '#5f7590');
const EDGE_TEXT = cssVar('--brightened-text', '#2f4057');
const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const state = { exp: 'R1R2R3', variable: 'PRECT', place: null, hover: null };
const params = new URLSearchParams(location.search);
if (params.get('exp') in EXPS) state.exp = params.get('exp');
if (params.get('var') in SCALES || params.get('var') === 'NONE') state.variable = params.get('var');
if (params.get('place')) state.place = params.get('place');

let MAPS, TIP, grid;

// The left edge of the map, on a grid-cell edge, at 169.4°W: the only longitudes no box crosses (180°–160°W),
// so every box stays in one piece. The map is cropped to 84°N–80°S.
const LON0 = 190.625;
const LAT_N = 84, LAT_S = -80, MW = 360, MH = LAT_N - LAT_S;
const ux = (lon) => ((((lon - LON0) % 360) + 360) % 360);
const uy = (lat) => lat - LAT_S;
function boxRect(b) {
  const x0 = ux(b.lon[0]);
  let x1 = ux(b.lon[1]);
  if (x1 <= x0) x1 += 360;
  return { x0, x1, y0: uy(b.lat[0]), y1: uy(b.lat[1]) };
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const D2R = Math.PI / 180;

// ---------- numbers ----------

function fmt(v, digits = 3) {
  if (v == null || !isFinite(v)) return '–';
  const a = Math.abs(v);
  const s = (a !== 0 && (a >= 1e4 || a < 1e-3)) ? v.toExponential(1)
    : Number(v.toPrecision(digits)).toLocaleString('en', { maximumFractionDigits: 3 });
  return s.replace('-', '−');
}
const signed = (v, d) => (v > 0 ? '+' : v < 0 ? '−' : '') + fmt(Math.abs(v), d);
const pText = (p) => (p < 0.001 ? 'p < 0.001' : `p = ${fmt(p, 2)}`);
const latText = (lat) => `${Math.abs(lat).toFixed(1)}°${lat >= 0 ? 'N' : 'S'}`;
const lonText = (lon) => { const l = ((lon + 540) % 360) - 180; return `${Math.abs(l).toFixed(1)}°${l >= 0 ? 'E' : 'W'}`; };
const boxText = (b) => `${latText(b.lat[0]).replace('.0', '')}–${latText(b.lat[1]).replace('.0', '')}, ${lonText(b.lon[0]).replace('.0', '')}–${lonText(b.lon[1]).replace('.0', '')}`;

// σ: the standard deviation of the decade means of the 16 SSP2-4.5 runs without MCB (internal variability).
function sigma(m) {
  const r = m.ssp.runs, n = r.length, mean = r.reduce((a, b) => a + b, 0) / n;
  return Math.sqrt(r.reduce((a, b) => a + (b - mean) ** 2, 0) / (n - 1));
}

// kind: toward / unclear / away. z: the change in units of σ, positive toward increased risk.
function result(m, exp = state.exp) {
  const e = exp === 'SSP' ? { effect: m.ssp.change, p: m.ssp.p } : m.mcb[exp];
  const kind = e.p >= 0.05 ? 'unclear' : Math.sign(e.effect) === m.toward ? 'toward' : 'away';
  return { kind, z: e.effect / sigma(m) * m.toward, ...e };
}
// Height of a box in degrees: up for increased risk, down for reduced risk, 0 if not significant.
const sigmaHeight = (z) => EXTRUDE * Math.sqrt(Math.min(Math.abs(z), Z_CAP));
function heightOf(r) {
  if (r.kind === 'unclear') return 0;
  const h = Math.max(MIN_HEIGHT, sigmaHeight(r.z));
  return r.kind === 'toward' ? h : -h;
}

// The construction grid lies just below the deepest pit in any experiment, so the model keeps its shape when you switch.
let DEPTH = 26, RAISE = 20;
function measureBlock() {
  let down = 0, up = 0;
  for (const m of TIP.metrics) {
    for (const e of [...MCB_EXPS, 'SSP']) {
      const h = heightOf(result(m, e));
      down = Math.min(down, h); up = Math.max(up, h);
    }
  }
  DEPTH = -down + 2.5;
  RAISE = Math.max(up, CLOUD.top) + 1;
}

// ---------- the map's surface: cells, grid lines, coastlines ----------
// Drawn once per experiment and variable into a canvas that becomes the map sheet.

const TEX_W = 4096, TPX = TEX_W / MW, TEX_H = Math.round(MH * TPX);
const surface = document.createElement('canvas');
surface.width = TEX_W; surface.height = TEX_H;
const sctx = surface.getContext('2d');

function buildGrid() {
  const lat = MAPS.lat, lon = MAPS.lon, nlat = lat.length, nlon = lon.length;
  const latEdge = [-90];
  for (let i = 1; i < nlat; i++) latEdge.push((lat[i - 1] + lat[i]) / 2);
  latEdge.push(90);
  const dlon = 360 / nlon;
  const isLand = (i, j) => MAPS.land[i * nlon + (((j % nlon) + nlon) % nlon)] === '1';
  const segs = [];
  for (let i = 0; i < nlat; i++) {
    for (let j = 0; j < nlon; j++) {
      const here = isLand(i, j);
      if (here !== isLand(i, j + 1)) { const lo = lon[j] + dlon / 2; segs.push([lo, latEdge[i], lo, latEdge[i + 1]]); }
      if (i + 1 < nlat && here !== isLand(i + 1, j)) { const la = latEdge[i + 1]; segs.push([lon[j] - dlon / 2, la, lon[j] + dlon / 2, la]); }
    }
  }
  grid = { lat, lon, nlat, nlon, latEdge, dlon, isLand, segs };
}

const classOf = (v, step) => Math.max(-5, Math.min(5, Math.round(v / step))) + 5;

function mix(hex, toward, t) {
  const a = parseInt(hex.slice(1), 16), b = parseInt(toward.slice(1), 16);
  const m = (s) => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t);
  return `rgb(${m(16)},${m(8)},${m(0)})`;
}

// A cell, in surface units (degrees from the map's left and top edges). Cells that straddle the right edge are also
// drawn at the left.
function fillCell(i, j) {
  const { lon, latEdge, dlon } = grid;
  const x = ux(lon[j] - dlon / 2), y = LAT_N - latEdge[i + 1], h = latEdge[i + 1] - latEdge[i] + 0.06;
  sctx.fillRect(x, y, dlon + 0.06, h);
  if (x + dlon > MW + 0.01) sctx.fillRect(x - MW, y, dlon + 0.06, h);
}

function drawSurface() {
  sctx.setTransform(TPX, 0, 0, TPX, 0, 0);
  sctx.fillStyle = '#fff'; sctx.fillRect(0, 0, MW, MH);
  const sc = SCALES[state.variable];
  if (!sc) { // Variable: None. Only the model's land grid, in light grey.
    sctx.fillStyle = '#e6e6e6';
    for (let i = 0; i < grid.nlat; i++) for (let j = 0; j < grid.nlon; j++) if (grid.isLand(i, j)) fillCell(i, j);
  } else {
    const field = MAPS.vars[state.variable].fields[state.exp];
    const buckets = new Map();
    for (let i = 0; i < grid.nlat; i++) {
      for (let j = 0; j < grid.nlon; j++) {
        const k = i * grid.nlon + j;
        const key = classOf(field.v[k] * MAPS.scale, sc.step) * 2 + (field.sig[k] === '1' ? 1 : 0);
        if (!buckets.has(key)) buckets.set(key, []);
        buckets.get(key).push([i, j]);
      }
    }
    for (const [key, cells] of buckets) {
      sctx.fillStyle = key & 1 ? sc.colors[key >> 1] : mix(sc.colors[key >> 1], '#f2f2f2', 0.55);
      for (const [i, j] of cells) fillCell(i, j);
    }
  }
  // Faint lines every 30°.
  sctx.lineWidth = 0.06; sctx.strokeStyle = 'rgba(0,0,0,0.16)'; sctx.beginPath();
  for (let la = -60; la <= 60; la += 30) { sctx.moveTo(0, LAT_N - la); sctx.lineTo(MW, LAT_N - la); }
  for (let lo = -180; lo < 180; lo += 30) { const x = ux(lo); sctx.moveTo(x, 0); sctx.lineTo(x, MH); }
  sctx.stroke();
  // Coastlines from the model's land mask.
  sctx.strokeStyle = 'rgba(0,0,0,0.8)'; sctx.lineWidth = 0.13; sctx.lineCap = 'round'; sctx.beginPath();
  for (const [lo0, la0, lo1, la1] of grid.segs) {
    const x0 = ux(lo0), x1 = ux(lo1);
    if (Math.abs(x1 - x0) > MW / 2) continue;
    sctx.moveTo(x0, LAT_N - la0); sctx.lineTo(x1, LAT_N - la1);
  }
  sctx.stroke();
}

// The colour of each map cell, without the map's lines, for the box walls. The previous map's colours are kept so the
// walls fade with the map.
let cellRGB = null, prevCellRGB = null;
const toRGB = (c) => c[0] === '#' ? [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255) : c.match(/\d+/g).slice(0, 3).map((v) => v / 255);
function makeCellRGB() {
  const sc = SCALES[state.variable], cache = new Map();
  if (!sc) { const land = toRGB('#e6e6e6'), sea = [1, 1, 1]; return (i, j) => (grid.isLand(i, j) ? land : sea); }
  const field = MAPS.vars[state.variable].fields[state.exp];
  return (i, j) => {
    const k = i * grid.nlon + j;
    const key = classOf(field.v[k] * MAPS.scale, sc.step) * 2 + (field.sig[k] === '1' ? 1 : 0);
    if (!cache.has(key)) cache.set(key, toRGB(key & 1 ? sc.colors[key >> 1] : mix(sc.colors[key >> 1], '#f2f2f2', 0.55)));
    return cache.get(key);
  };
}
// The cell under a point of the map (x, y in degrees from its west and south edges).
function cellAt(x, y) {
  const lat = y + LAT_S, { latEdge, nlat, nlon, dlon, lon } = grid;
  let i = 0;
  while (i < nlat - 1 && latEdge[i + 1] <= lat) i++;
  const j = Math.floor((((x + LON0 - (lon[0] - dlon / 2)) % 360) + 360) % 360 / dlon) % nlon;
  return [i, j];
}
// A wall's foot, cut into runs of one colour: [ax, ay, bx, by, rgb]. Sampled just inside the box.
function footColours(s, fade) {
  if (!cellRGB) return [[s[0], s[1], s[2], s[3], [1, 1, 1]]];
  const L = Math.hypot(s[2] - s[0], s[3] - s[1]), n = Math.max(1, Math.ceil(L / 0.2)), runs = [];
  for (let q = 0; q < n; q++) {
    const f0 = q / n, f1 = (q + 1) / n, fm = (f0 + f1) / 2;
    const [i, j] = cellAt(s[0] + (s[2] - s[0]) * fm - s[4] * 0.05, s[1] + (s[3] - s[1]) * fm - s[5] * 0.05);
    const c1 = cellRGB(i, j), c0 = prevCellRGB ? prevCellRGB(i, j) : c1;
    const c = c0 === c1 || fade >= 1 ? c1 : c0.map((v, k) => v + (c1[k] - v) * fade);
    const last = runs[runs.length - 1];
    if (last && last[4].every((v, k) => Math.abs(v - c[k]) < 1e-4)) { last[2] = s[0] + (s[2] - s[0]) * f1; last[3] = s[1] + (s[3] - s[1]) * f1; continue; }
    runs.push([s[0] + (s[2] - s[0]) * f0, s[1] + (s[3] - s[1]) * f0, s[0] + (s[2] - s[0]) * f1, s[1] + (s[3] - s[1]) * f1, c]);
  }
  return runs;
}

// ---------- labels on the ground ----------
// Every label is drawn into one small canvas (an atlas) and laid on the map as a flat rectangle, so it reads as
// part of the map. Only the atlas is redrawn when a label is highlighted.

const atlas = document.createElement('canvas');
atlas.width = 1024; atlas.height = 1024;
const actx = atlas.getContext('2d');
const APX = 15; // atlas pixels per degree
let FONT = 'system-ui, sans-serif';
let labels = []; // { id, text, region, rect: {x0, x1, y0, y1}, right, uv }

function layoutLabels() {
  FONT = getComputedStyle(document.body).fontFamily || FONT;
  actx.font = `600 ${LABEL.size * APX}px ${FONT}`;
  const make = (text, box, at, extra) => {
    const size = at === 'up' ? LABEL.region : LABEL.size;
    actx.font = `600 ${size * APX}px ${FONT}`;
    const rows = text.split('\n');
    const w = Math.max(...rows.map((r) => actx.measureText(r).width)) / APX + 2 * LABEL.pad + LABEL.bar;
    const h = size * 1.45 + (rows.length - 1) * size * LINE, g = LABEL.gap;
    let x0, y1;
    if (at === 'w') { x0 = box.x0 - g - w; y1 = (box.y0 + box.y1) / 2 + h / 2; }
    else if (at === 'e') { x0 = box.x1 + g; y1 = (box.y0 + box.y1) / 2 + h / 2; }
    else if (at === 'se') { x0 = box.x1 - w; y1 = box.y0 - g; }
    else { x0 = box.x0; y1 = box.y0 - g; }
    if (at === 'up') return { text, size, tw: w, th: h, rot: true, rect: { x0: box.x0 - 1.2 - h, x1: box.x0 - 1.2, y0: box.y0, y1: box.y0 + w }, ...extra };
    x0 += (extra.id && LABEL_SHIFT[extra.id]) || 0;
    return { text, size, tw: w, th: h, rect: { x0, x1: x0 + w, y0: y1 - h, y1 }, right: at === 'w' || at === 'se', ...extra };
  };
  labels = tips.map((t) => make(MAP_NAME[t.m.id] || SHORT[t.m.id] || t.m.name, t, LABEL_AT[t.m.id] || 's', { id: t.m.id, tip: t }));
  for (const b of EXPS.R1R2R3.boxes) labels.push(make(b.label, boxRect(b), 'up', { region: b.label }));
  // Place each in the atlas.
  let x = 2, y = 2, rowH = 0;
  for (const l of labels) {
    const w = Math.ceil(l.tw * APX), h = Math.ceil(l.th * APX);
    if (x + w > atlas.width - 2) { x = 2; y += rowH + 6; rowH = 0; }
    l.px = [x, y, w, h];
    l.uv = [x / atlas.width, y / atlas.height, (x + w) / atlas.width, (y + h) / atlas.height];
    x += w + 6; rowH = Math.max(rowH, h);
  }
}

function drawAtlas() {
  actx.setTransform(1, 0, 0, 1, 0, 0);
  actx.clearRect(0, 0, atlas.width, atlas.height);
  actx.font = `600 ${LABEL.size * APX}px ${FONT}`;
  actx.textBaseline = 'alphabetic';
  const sel = cssVar('--sel-map', '#111'), selInk = cssVar('--sel-ink', '#fff');
  for (const l of labels) {
    const [x, y, w, h] = l.px, bar = LABEL.bar * APX, pad = LABEL.pad * APX;
    const on = l.id && (l.id === state.place || l.id === state.hover);
    actx.font = `600 ${l.size * APX}px ${FONT}`;
    actx.fillStyle = on ? sel : 'rgba(255,255,255,0.92)';
    actx.fillRect(x, y, w, h);
    if (l.region) {
      actx.clearRect(x, y, w, h);
      actx.textAlign = 'left'; actx.lineJoin = 'round';
      actx.lineWidth = 0.55 * APX; actx.strokeStyle = EDGE_TEXT;
      actx.strokeText(l.text, x + bar + pad, y + h * 0.74);
      actx.fillStyle = '#fff';
      actx.fillText(l.text, x + bar + pad, y + h * 0.74);
    } else {
      actx.fillStyle = on ? selInk : '#000';
      actx.textAlign = l.right ? 'right' : 'left';
      l.text.split('\n').forEach((row, i) =>
        actx.fillText(row, l.right ? x + w - bar - pad : x + bar + pad, y + l.size * APX * (1.45 * 0.74 + i * LINE)));
    }
  }
  atlasDirty = true;
}

// ---------- tipping elements ----------

let tips = [];
// Each box is drawn 0.3° inside its region, so boxes whose regions share an edge (Greenland and the subpolar gyre
// at 60°N; Greenland and North American permafrost at 60°W) keep a thin strip of map between their walls.
const INSET = 0.3;
function buildTips() {
  tips = TIP.metrics.map((m) => {
    const r = boxRect(m.box);
    return { m, x0: r.x0 + INSET, x1: r.x1 - INSET, y0: r.y0 + INSET, y1: r.y1 - INSET, d: 0, cur: 0, kind: 'unclear' };
  });
}
function updateTips() {
  for (const t of tips) {
    const r = result(t.m);
    t.kind = r.kind; t.d = heightOf(r);
    if (REDUCED_MOTION) t.cur = t.d;
  }
}
// Heights ease toward their new value when the experiment changes.
function stepHeights(dt) {
  let moving = false;
  for (const t of tips) {
    if (Math.abs(t.d - t.cur) < 0.02) { t.cur = t.d; continue; }
    t.cur += (t.d - t.cur) * (1 - Math.exp(-dt * 6));
    moving = true;
  }
  return moving;
}

// ---------- camera ----------
// A perspective view that orbits a point on the map, as in sketch 04.

const scene = document.getElementById('scene');
const stage = document.getElementById('stage');
const canvas = document.getElementById('gl');
const over = document.getElementById('ov');
const octx = over.getContext('2d');
let CW = 1, CH = 1, DPR = 1;
const FL = 1 / Math.tan(VIEW.lens / 2 * D2R);
const VIEWS = { persp: { az: VIEW.az, el: VIEW.el }, top: { az: 0, el: 0 }, front: { az: 0, el: 87 }, right: { az: 90, el: 87 } };
const cam = { tx: MW / 2, ty: MH / 2, az: VIEW.az * D2R, el: VIEW.el * D2R, dist: 700, ox: 0, oy: 0 };
let currentView = 'persp';

function basis(c) {
  const sa = Math.sin(c.az), ca = Math.cos(c.az), se = Math.sin(c.el), ce = Math.cos(c.el);
  return {
    eye: [c.tx + c.dist * se * sa, c.ty - c.dist * se * ca, c.dist * ce],
    r: [ca, sa, 0], u: [-sa * ce, ca * ce, se], f: [-se * sa, se * ca, -ce],
  };
}
let B = basis(cam);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function toView(b, p) {
  const d = [p[0] - b.eye[0], p[1] - b.eye[1], p[2] - b.eye[2]];
  return [dot(d, b.r), dot(d, b.u), dot(d, b.f)];
}
// Screen position (CSS pixels in the scene) of a point in the model, or null if it is behind the eye.
function project(p) {
  const [x, y, z] = toView(B, p);
  if (z < 1e-3) return null;
  const nx = x * FL / (CW / CH * z) + cam.ox, ny = y * FL / z + cam.oy;
  return [(nx + 1) / 2 * CW, (1 - ny) / 2 * CH];
}
// The ray from the eye through a point on the screen.
function rayAt(sx, sy) {
  const nx = sx / CW * 2 - 1 - cam.ox, ny = 1 - sy / CH * 2 - cam.oy;
  const a = nx * (CW / CH) / FL, b = ny / FL;
  return { o: B.eye, d: [0, 1, 2].map((i) => B.f[i] + B.r[i] * a + B.u[i] * b) };
}
// The matrix from the model to the screen, column by column, for WebGL.
function matrix() {
  const asp = CW / CH, near = Math.max(0.2, cam.dist * 0.02), far = cam.dist * 3 + 2000;
  const A = (far + near) / (far - near), Bz = -2 * far * near / (far - near);
  const row = (v, k) => [v[0] * k, v[1] * k, v[2] * k, -dot(v, B.eye) * k];
  const r0 = row(B.r, FL / asp), r1 = row(B.u, FL), r3 = row(B.f, 1);
  const r2 = r3.map((v, i) => v * A + (i === 3 ? Bz : 0));
  for (let i = 0; i < 4; i++) { r0[i] += cam.ox * r3[i]; r1[i] += cam.oy * r3[i]; }
  const m = new Float32Array(16);
  for (let c = 0; c < 4; c++) { m[c * 4] = r0[c]; m[c * 4 + 1] = r1[c]; m[c * 4 + 2] = r2[c]; m[c * 4 + 3] = r3[c]; }
  return m;
}

// The camera distance and screen offset that fit the whole map, deepest pit, clouds and tallest box in view.
function bounds(c) {
  const b = basis(c);
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const x of [0, MW]) for (const y of [0, MH]) for (const z of [-DEPTH, RAISE]) {
    const [vx, vy, vz] = toView(b, [x, y, z]);
    if (vz <= 0) return null;
    x0 = Math.min(x0, vx / vz); x1 = Math.max(x1, vx / vz); y0 = Math.min(y0, vy / vz); y1 = Math.max(y1, vy / vz);
  }
  return { x0, x1, y0, y1 };
}
const FIT = { x: 0.97, y: 0.9 };
// AVAIL: the share of the scene's width the model may use; the rest, on the right, holds the ranked list.
let AVAIL = 1;
function fit(c, asp = CW / CH) {
  let lo = Math.log(20), hi = Math.log(40000);
  for (let i = 0; i < 32; i++) {
    const m = (lo + hi) / 2, bb = bounds({ ...c, dist: Math.exp(m) });
    if (bb && (bb.x1 - bb.x0) * FL / asp <= 2 * FIT.x * AVAIL && (bb.y1 - bb.y0) * FL <= 2 * FIT.y) hi = m; else lo = m;
  }
  const out = { ...c, dist: Math.exp(hi) }, bb = bounds(out);
  out.ox = -(bb.x0 + bb.x1) / 2 * FL / asp - (1 - AVAIL); out.oy = -(bb.y0 + bb.y1) / 2 * FL;
  return out;
}
const viewCam = (name, asp) => fit({ tx: MW / 2, ty: MH / 2, az: VIEWS[name].az * D2R, el: VIEWS[name].el * D2R, dist: 1, ox: 0, oy: 0 }, asp);

let fly = null;
const ease = (u) => (u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2);
function goView(name) {
  currentView = name; syncViewButtons();
  const to = viewCam(name);
  to.az = cam.az + Math.atan2(Math.sin(to.az - cam.az), Math.cos(to.az - cam.az));
  if (REDUCED_MOTION) { Object.assign(cam, to); requestRender(); return; }
  fly = { from: { ...cam }, to, t0: performance.now(), dur: 900 };
  requestRender();
}
function stepFly(ts) {
  if (!fly) return false;
  const u = clamp((ts - fly.t0) / fly.dur, 0, 1), e = ease(u);
  for (const k in fly.to) cam[k] = k === 'dist' ? Math.exp(lerp(Math.log(fly.from[k]), Math.log(fly.to[k]), e)) : lerp(fly.from[k], fly.to[k], e);
  if (u >= 1) fly = null;
  return true;
}
function syncViewButtons() {
  for (const b of document.querySelectorAll('[data-view]')) b.setAttribute('aria-pressed', b.dataset.view === currentView);
}

// ---------- WebGL ----------

const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, stencil: true });
const NOISE = `
uniform float uT, uBase, uTop;
float hash(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vnoise(vec3 x){
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p, int oct){
  float a = 0.5, s = 0.0;
  for (int i = 0; i < 4; i++){ if (i >= oct) break; s += a * vnoise(p); p = p * 2.03 + vec3(3.1, 1.7, 5.3); a *= 0.5; }
  return s;
}
// 1 inside the brightened region, fading to 0 at its edge.
float edgeMask(vec2 q, vec4 r){
  float f = min(r.z - r.x, r.w - r.y) * 0.16;
  return smoothstep(0.0, f, min(min(q.x - r.x, r.z - q.x), min(q.y - r.y, r.w - q.y)));
}
// How high the cloud deck reaches here, as a share of the layer: a flat base with a lumpy top, drifting west.
float deckTop(vec3 p, int oct){
  float n = fbm(vec3((p.x + uT * ${CLOUD.drift.toFixed(3)}) * 0.15, p.y * 0.15, p.z * 0.2 + uT * 0.012), oct);
  return (n - 0.47) * 2.6 + 0.45;
}
float density(vec3 p, vec4 r, int oct){
  float m = edgeMask(p.xy, r);
  if (m <= 0.0) return 0.0;
  float h = (p.z - uBase) / (uTop - uBase);
  return smoothstep(0.0, 0.1, deckTop(p, oct) * m - h) * smoothstep(0.0, 0.1, h);
}
`;
const PROGRAMS = {
  // Flat colours: footprints under raised boxes, pit walls, the glass walls of raised boxes.
  col: [`#version 300 es
    layout(location=0) in vec3 aP; layout(location=1) in vec4 aC;
    uniform mat4 uM; out vec4 vC;
    void main(){ vC = aC; gl_Position = uM * vec4(aP, 1.0); }`,
  `#version 300 es
    precision highp float; in vec4 vC; out vec4 o; void main(){ o = vC; }`],
  // Textured: the map's surface with its pits cut out and cloud shadows, box tops, pit floors, labels.
  tex: [`#version 300 es
    layout(location=0) in vec3 aP; layout(location=1) in vec2 aUV; layout(location=2) in vec2 aS;
    uniform mat4 uM; out vec2 vUV; out vec3 vP; out vec2 vS;
    void main(){ vUV = aUV; vP = aP; vS = aS; gl_Position = uM * vec4(aP, 1.0); }`,
  `#version 300 es
    precision highp float;
    ${NOISE}
    in vec2 vUV; in vec3 vP; in vec2 vS;
    uniform sampler2D uTex, uPrev; uniform float uMix; uniform vec4 uHoles[16]; uniform int uNH; uniform vec4 uReg[3]; uniform int uNR; uniform float uShadow; uniform float uAlpha;
    out vec4 o;
    void main(){
      for (int i = 0; i < 16; i++){ if (i >= uNH) break; vec4 h = uHoles[i]; if (vP.x > h.x && vP.x < h.z && vP.y > h.y && vP.y < h.w) discard; }
      vec4 c = uMix >= 1.0 ? texture(uTex, vUV) : mix(texture(uPrev, vUV), texture(uTex, vUV), uMix);
      c.rgb *= vS.x;
      if (uShadow > 0.0){
        float zm = (uBase + uTop) * 0.5, s = 0.0;
        vec2 q = vP.xy + vec2(-0.35, -0.5) * zm / 0.9;
        for (int i = 0; i < 3; i++){ if (i >= uNR) break; vec4 r = uReg[i];
          if (q.x > r.x && q.x < r.z && q.y > r.y && q.y < r.w) s = max(s, smoothstep(0.1, 0.35, deckTop(vec3(q, zm), 2) * edgeMask(q, r))); }
        c.rgb *= 1.0 - uShadow * s;
      }
      c.rgb = mix(c.rgb, vec3(c.a), vS.y);
      o = c * uAlpha;
    }`],
  // The construction grid below the map, continuing the map's lines of latitude and longitude.
  grid: [`#version 300 es
    layout(location=0) in vec2 aP; uniform mat4 uM; uniform vec4 uExt; uniform float uZ; out vec3 vP;
    void main(){ vP = vec3(mix(uExt.xy, uExt.zw, aP), uZ); gl_Position = uM * vec4(vP, 1.0); }`,
  `#version 300 es
    precision highp float; in vec3 vP; uniform vec4 uCol; uniform vec2 uOff; uniform vec4 uMap; out vec4 o;
    float ln(float x, float s){ float w = fwidth(x); float g = abs(fract(x / s + 0.5) - 0.5) * s; return 1.0 - smoothstep(0.0, w * 1.2, g); }
    void main(){
      float lon = vP.x + uOff.x, lat = vP.y + uOff.y;
      float minor = max(ln(lon, 10.0), ln(lat, 10.0)), major = max(ln(lon, 30.0), ln(lat, 30.0));
      float fade = 1.0 - smoothstep(110.0, 380.0, length(vP.xy - (uMap.xy + uMap.zw) * 0.5));
      float a = max(minor * 0.45, major) * uCol.a * fade;
      o = vec4(uCol.rgb * a, a);
    }`],
  // Lines of any width: each segment is a strip facing the screen.
  line: [`#version 300 es
    layout(location=0) in vec2 aC; layout(location=1) in vec3 aA; layout(location=2) in vec3 aB; layout(location=3) in vec4 aCol; layout(location=4) in float aW;
    uniform mat4 uM; uniform vec2 uHalf; uniform vec3 uEye; out vec4 vC;
    void main(){
      vec3 a = uEye + (aA - uEye) * 0.9985, b = uEye + (aB - uEye) * 0.9985; // a touch nearer, so lines win over the faces they lie on
      vec4 ca = uM * vec4(a, 1.0), cb = uM * vec4(b, 1.0);
      vec2 sa = ca.xy / ca.w * uHalf, sb = cb.xy / cb.w * uHalf, d = sb - sa;
      float L = length(d); d = L > 1e-4 ? d / L : vec2(1.0, 0.0);
      vec4 c = mix(ca, cb, aC.x);
      c.xy += (vec2(-d.y, d.x) * aC.y + d * (aC.x * 2.0 - 1.0)) * aW * 0.5 / uHalf * c.w;
      gl_Position = c; vC = aCol;
    }`,
  `#version 300 es
    precision highp float; in vec4 vC; out vec4 o; void main(){ o = vC; }`],
  // Clouds: a ray marched through the cloud layer over each brightened region, lit from the north-west.
  cloud: [`#version 300 es
    layout(location=0) in vec3 aP; uniform mat4 uM; uniform vec4 uR; uniform float uBase, uTop; out vec3 vP;
    void main(){ vP = vec3(mix(uR.xy, uR.zw, aP.xy), mix(uBase, uTop, aP.z)); gl_Position = uM * vec4(vP, 1.0); }`,
  `#version 300 es
    precision highp float;
    ${NOISE}
    in vec3 vP; uniform vec3 uEye; uniform vec4 uR; uniform float uA; out vec4 o;
    void main(){
      vec3 rd = normalize(vP - uEye);
      rd = sign(rd) * max(abs(rd), vec3(1e-5));
      vec3 t0 = (vec3(uR.xy, uBase) - uEye) / rd, t1 = (vec3(uR.zw, uTop) - uEye) / rd;
      vec3 tl = min(t0, t1), th = max(t0, t1);
      float tn = max(max(tl.x, tl.y), tl.z), tf = min(min(th.x, th.y), th.z);
      if (tf <= tn || abs(length(vP - uEye) - tn) > 0.002 * tn + 0.02) discard; // draw each ray once, from where it enters
      const int N = 40;
      float dt = (tf - tn) / float(N), j = hash(vec3(gl_FragCoord.xy, 1.0));
      vec3 col = vec3(0.0); float a = 0.0;
      for (int i = 0; i < N; i++){
        vec3 p = uEye + rd * (tn + (float(i) + j) * dt);
        float d = density(p, uR, 4);
        if (d > 0.002){
          float l = density(p + vec3(-0.35, 0.5, 0.9) * 1.3, uR, 2);
          float h = clamp((p.z - uBase) / (uTop - uBase), 0.0, 1.0);
          float lit = mix(0.55, 1.0, exp(-2.4 * l)) * mix(0.86, 1.0, h);
          vec3 c = mix(vec3(0.6, 0.66, 0.74), vec3(1.0), lit);
          float al = 1.0 - exp(-d * dt * 0.95);
          col += (1.0 - a) * al * c; a += (1.0 - a) * al;
          if (a > 0.98) break;
        }
      }
      o = vec4(col, a) * uA;
    }`],
};

const P = {};
let VAO = {};
function compile(type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src); gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
  return s;
}
function initGL() {
  for (const [name, [vs, fs]] of Object.entries(PROGRAMS)) {
    const p = gl.createProgram();
    gl.attachShader(p, compile(gl.VERTEX_SHADER, vs)); gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {};
    for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) {
      const info = gl.getActiveUniform(p, i);
      u[info.name.replace(/\[0\]$/, '')] = gl.getUniformLocation(p, info.name);
    }
    P[name] = { p, u };
  }
  // Buffers that are refilled every frame, with their attribute layouts (floats per attribute).
  const dyn = (layout, divisor = 0) => {
    const vao = gl.createVertexArray(), buf = gl.createBuffer();
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    const stride = layout.reduce((a, b) => a + b, 0) * 4;
    let off = 0;
    layout.forEach((n, i) => {
      const loc = i + (divisor ? 1 : 0);
      gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, n, gl.FLOAT, false, stride, off);
      if (divisor) gl.vertexAttribDivisor(loc, 1);
      off += n * 4;
    });
    return { vao, buf, stride: stride / 4 };
  };
  VAO.col = dyn([3, 4]);
  VAO.tex = dyn([3, 2, 2]);
  VAO.line = dyn([3, 3, 4, 1], 1);
  gl.bindVertexArray(VAO.line.vao);
  const corner = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, corner);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, -1, 0, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const fixed = (data, n) => {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, n, gl.FLOAT, false, 0, 0);
    return vao;
  };
  VAO.quad = fixed([0, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 1], 2);
  // A unit cube, 36 corners.
  const cube = [];
  const F = [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [3, 2, 6, 7], [0, 3, 7, 4], [1, 2, 6, 5]];
  const V = [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0], [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]];
  for (const [a, b, c, d] of F) for (const k of [a, b, c, a, c, d]) cube.push(...V[k]);
  VAO.cube = fixed(cube, 3);
  gl.bindVertexArray(null);

  const tex = () => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    return t;
  };
  VAO.surfTex = tex(); VAO.prevTex = tex(); VAO.atlasTex = tex();
  gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
}

let surfaceDirty = false, atlasDirty = false;
function upload(texture, source, premultiply) {
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, premultiply);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
}

// ---------- building the model, every frame ----------

const hexRGB = (hex) => {
  let h = hex.replace('#', '');
  if (h.length === 3) h = h.replace(/./g, '$&$&');
  const n = parseInt(h, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};
const pm = (rgb, a, k = 1) => [rgb[0] * k * a, rgb[1] * k * a, rgb[2] * k * a, a];
// Faces are lit from the south-west and above: the darker the face, the more it faces away.
const shade = (nx, ny) => 0.86 + 0.12 * (nx * -0.45 + ny * -0.89);
// Walls of a box, in order south, east, north, west: [ax, ay, bx, by, nx, ny].
const sides = (t) => [[t.x0, t.y0, t.x1, t.y0, 0, -1], [t.x1, t.y0, t.x1, t.y1, 1, 0], [t.x1, t.y1, t.x0, t.y1, 0, 1], [t.x0, t.y1, t.x0, t.y0, -1, 0]];

// Box walls are tinted glass in the map's colours (tintA); a pit's walls darken from pitTop at the rim to pitBottom at
// the floor, so it reads as a hole.
// Where a sunken box lies under the map, the map is this opaque, so the box shows faintly through the ground.
const MAP_ALPHA = 0.7;
// Walls are plain glass (white raised walls, grey pits). Set this to true to colour them with the map along their foot.
const TINT_WALLS = false;
const PLAIN = { raised: [1, 1, 1], raisedA: 0.74, pit: [0.68, 0.68, 0.68], deep: [0.42, 0.42, 0.42] };
const WALL = { tintA: 0.85, base: [0.95, 0.95, 0.95], deepA: 0.9, pitTop: 0.85, pitBottom: 0.5, floor: 0.88 };

function pushCol(arr, p, c) { arr.push(p[0], p[1], p[2], c[0], c[1], c[2], c[3]); }
function quadCol(arr, a, b, c, d, ca, cb, cc, cd) { pushCol(arr, a, ca); pushCol(arr, b, cb); pushCol(arr, c, cc); pushCol(arr, a, ca); pushCol(arr, c, cc); pushCol(arr, d, cd); }
// A vertical wall from (ax, ay) to (bx, by), between heights zt (top) and zb, coloured ct at the top and cb at the bottom.
function wall(arr, s, zt, zb, ct, cb) { quadCol(arr, [s[0], s[1], zt], [s[2], s[3], zt], [s[2], s[3], zb], [s[0], s[1], zb], ct, ct, cb, cb); }
function pushTex(arr, x, y, z, u, v, k, wash) { arr.push(x, y, z, u, v, k, wash); }
// A flat rectangle at height z showing the part of the map directly beneath it.
function patch(arr, t, z, k, wash) {
  const uv = (x, y) => [x / MW, 1 - y / MH];
  const pts = [[t.x0, t.y0], [t.x1, t.y0], [t.x1, t.y1], [t.x0, t.y0], [t.x1, t.y1], [t.x0, t.y1]];
  for (const [x, y] of pts) pushTex(arr, x, y, z, ...uv(x, y), k, wash);
}
function pushLine(arr, a, b, c, w) { arr.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], c[3], w * DPR); }
function rectLines(arr, t, z, c, w) {
  for (const s of sides(t)) pushLine(arr, [s[0], s[1], z], [s[2], s[3], z], c, w);
}

// A polygon cut to the map's edges.
function clipToMap(poly) {
  for (const [k, lim, keepBelow] of [[0, 0, false], [0, MW, true], [1, 0, false], [1, MH, true]]) {
    const out = [], ins = (p) => (keepBelow ? p[k] <= lim : p[k] >= lim);
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length];
      if (ins(a)) out.push(a);
      if (ins(a) !== ins(b)) { const u = (lim - a[k]) / (b[k] - a[k]); out.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]); }
    }
    poly = out;
    if (!poly.length) break;
  }
  return poly;
}

function drawBuffer(vao, data, mode, count) {
  gl.bindVertexArray(vao.vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, vao.buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.DYNAMIC_DRAW);
  if (mode === 'lines') gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, data.length / vao.stride);
  else gl.drawArrays(gl.TRIANGLES, 0, count ?? data.length / vao.stride);
}

let THEME = {};
function readTheme() {
  THEME = { bg: hexRGB(cssVar('--soft', '#f2f2f2')), fg: hexRGB(cssVar('--fg', '#000')), fgHex: cssVar('--fg', '#000'), muted: cssVar('--muted', '#555'), sel: hexRGB(cssVar('--sel-map', '#111')) };
  // A selected box's walls: the selection colour as it is (the factor would lift it toward the background).
  THEME.selWall = THEME.sel.map((v, i) => v + (THEME.bg[i] - v) * 0);
}

function regions() { return EXPS[state.exp].boxes.map(boxRect); }

function draw(time) {
  if (surfaceDirty) { upload(VAO.surfTex, surface, false); surfaceDirty = false; }
  const fade = ease(clamp(mixT, 0, 1));
  if (atlasDirty) { upload(VAO.atlasTex, atlas, true); atlasDirty = false; }
  B = basis(cam);
  const M = matrix();
  gl.viewport(0, 0, canvas.width, canvas.height);
  gl.clearColor(...THEME.bg, 1);
  gl.clearStencil(0);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
  const on = (t) => t.m.id === state.place || t.m.id === state.hover;
  const regs = regions();

  // The construction grid.
  gl.depthMask(false);
  gl.useProgram(P.grid.p);
  gl.uniformMatrix4fv(P.grid.u.uM, false, M);
  gl.uniform4f(P.grid.u.uExt, -260, -220, MW + 260, MH + 220);
  gl.uniform1f(P.grid.u.uZ, -DEPTH);
  gl.uniform4f(P.grid.u.uCol, ...THEME.fg, 0.16);
  gl.uniform2f(P.grid.u.uOff, LON0, LAT_S);
  gl.uniform4f(P.grid.u.uMap, 0, 0, MW, MH); // the grid fades out around the map's centre
  gl.bindVertexArray(VAO.quad);
  gl.drawArrays(gl.TRIANGLES, 0, 6);

  // Solid parts: footprints under raised boxes; then the map's surface, box tops and pit floors.
  gl.depthMask(true);
  const col = [];
  const block = { x0: 0, y0: 0, x1: MW, y1: MH };
  for (const t of tips) {
    // Under a raised box the map has been lifted away, leaving a plain footprint.
    if (t.cur > 0.01) { const c = pm(WALL.base, 1); quadCol(col, [t.x0, t.y0, 0], [t.x1, t.y0, 0], [t.x1, t.y1, 0], [t.x0, t.y1, 0], c, c, c, c); }
  }
  gl.useProgram(P.col.p);
  gl.uniformMatrix4fv(P.col.u.uM, false, M);
  if (col.length) drawBuffer(VAO.col, col);

  gl.useProgram(P.tex.p);
  const U = P.tex.u;
  gl.uniformMatrix4fv(U.uM, false, M);
  gl.uniform1f(U.uT, time); gl.uniform1f(U.uBase, CLOUD.base); gl.uniform1f(U.uTop, CLOUD.top);
  const holes = new Float32Array(64);
  let nh = 0;
  for (const t of tips) if (Math.abs(t.cur) > 0.01 && nh < 16) holes.set([t.x0, t.y0, t.x1, t.y1], 4 * nh++);
  gl.uniform4fv(U.uHoles, holes); gl.uniform1i(U.uNH, nh);
  const rg = new Float32Array(12);
  regs.forEach((r, i) => rg.set([r.x0, r.y0, r.x1, r.y1], 4 * i));
  gl.uniform4fv(U.uReg, rg); gl.uniform1i(U.uNR, regs.length);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, VAO.prevTex); gl.uniform1i(U.uPrev, 1);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, VAO.surfTex); gl.uniform1i(U.uTex, 0);
  gl.uniform1f(U.uMix, fade);
  gl.useProgram(P.line.p);
  gl.uniformMatrix4fv(P.line.u.uM, false, M);
  gl.uniform2f(P.line.u.uHalf, canvas.width / 2, canvas.height / 2);
  gl.uniform3fv(P.line.u.uEye, B.eye);
  const ink = (t, a = 0.9) => [0, 0, 0, a];
  const wallsOf = (list) => {
    const glass = [];
    const sorted = list.map((t) => ({ t, far: Math.hypot((t.x0 + t.x1) / 2 - B.eye[0], (t.y0 + t.y1) / 2 - B.eye[1], t.cur / 2 - B.eye[2]) }))
      .sort((a, b) => b.far - a.far); // farthest first
    // Each wall takes the map's colour along its foot, carried straight up (or down), as if the map were extruded;
    // a pit's walls darken toward its floor. A selected box is in the selection colour.
    for (const { t } of sorted) {
      const act = on(t);
      for (const s of sides(t)) {
        const up = t.cur > 0, k = up ? shade(s[4], s[5]) : shade(-s[4], -s[5]); // a pit is mostly seen from inside
        if (act) {
          const top = pm(THEME.selWall, 0.9, k), bot = up ? top : pm(THEME.selWall, 0.9, k * 0.9);
          wall(glass, s, up ? t.cur : 0, up ? 0 : t.cur, top, bot);
          continue;
        }
        if (!TINT_WALLS) {
          if (up) { const c = pm(PLAIN.raised, PLAIN.raisedA, k); wall(glass, s, t.cur, 0, c, c); }
          else wall(glass, s, 0, t.cur, pm(PLAIN.pit, WALL.deepA, k), pm(PLAIN.deep, WALL.deepA, k));
          continue;
        }
        for (const [ax, ay, bx, by, rgb] of footColours(s, fade)) {
          const f = [ax, ay, bx, by];
          if (up) { const c = pm(rgb, WALL.tintA, k); wall(glass, f, t.cur, 0, c, c); }
          else wall(glass, f, 0, t.cur, pm(rgb, WALL.deepA, k * WALL.pitTop), pm(rgb, WALL.deepA, k * WALL.pitBottom));
        }
      }
    }
    return glass;
  };
  const boxLines = (lines, t) => {
    rectLines(lines, t, t.cur, ink(t, 0.8), 1);
    for (const s of sides(t)) pushLine(lines, [s[0], s[1], 0], [s[0], s[1], t.cur], ink(t, 0.6), 0.8);
  };

  // Underground first: the pits' floors, walls and edges. The map is then laid over them, slightly see-through, so a
  // pit shows faintly through the ground around its opening.
  const pits = tips.filter((t) => t.cur < -0.01), raised = tips.filter((t) => t.cur > 0.01);
  if (pits.length) {
    // Every pixel a pit covers is marked in the stencil, so only there is the map drawn see-through.
    gl.enable(gl.STENCIL_TEST);
    gl.stencilFunc(gl.ALWAYS, 1, 0xff); gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE);
    gl.useProgram(P.tex.p);
    gl.uniform1i(U.uNH, 0); gl.uniform1f(U.uShadow, 0); gl.uniform1f(U.uAlpha, 1);
    const floors = [];
    for (const t of pits) patch(floors, t, t.cur, on(t) ? 0.85 : WALL.floor, 0);
    drawBuffer(VAO.tex, floors);
    gl.useProgram(P.col.p);
    drawBuffer(VAO.col, wallsOf(pits));
    const under = [];
    for (const t of pits) boxLines(under, t);
    gl.depthMask(false);
    gl.useProgram(P.line.p);
    drawBuffer(VAO.line, under, 'lines');
    gl.depthMask(true);
    gl.disable(gl.STENCIL_TEST);
  }

  gl.useProgram(P.tex.p);
  gl.uniform1i(U.uNH, nh); gl.uniform1f(U.uShadow, 0.2);
  const top = [];
  patch(top, block, 0, 1, 0);
  // Solid where nothing lies beneath; see-through over the pits.
  gl.enable(gl.STENCIL_TEST); gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP);
  gl.stencilFunc(gl.EQUAL, 0, 0xff); gl.uniform1f(U.uAlpha, 1);
  drawBuffer(VAO.tex, top);
  gl.stencilFunc(gl.EQUAL, 1, 0xff); gl.uniform1f(U.uAlpha, MAP_ALPHA);
  drawBuffer(VAO.tex, top);
  gl.disable(gl.STENCIL_TEST);
  gl.uniform1i(U.uNH, 0); gl.uniform1f(U.uShadow, 0); gl.uniform1f(U.uAlpha, 1);
  const caps = [];
  for (const t of raised) patch(caps, t, t.cur, 1, 0);
  if (caps.length) drawBuffer(VAO.tex, caps);

  // See-through films on the map, which leave the depth alone: labels, shadows, highlighted flat boxes. Then the
  // walls, which do record their depth, so the edges and clouds drawn after them are hidden behind a wall just as the
  // map is (the walls are mostly opaque).
  gl.depthMask(false);
  gl.bindTexture(gl.TEXTURE_2D, VAO.atlasTex);
  gl.uniform1f(U.uMix, 1);
  const lab = [];
  const regionNames = new Set(EXPS[state.exp].boxes.map((b) => b.label));
  for (const l of labels) {
    if (l.region && !regionNames.has(l.region)) continue;
    const { x0, x1, y0, y1 } = l.rect, [u0, v0, u1, v1] = l.uv, w = 0, z = l.region ? CLOUD.base : 0.03;
    // Corners: north-west, north-east, south-east, south-west. A name on end has its start at the south and its top
    // to the west.
    const [nw, ne, se, sw] = l.rot ? [[u1, v0], [u1, v1], [u0, v1], [u0, v0]] : [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
    for (const [x, y, [u, v]] of [[x0, y1, nw], [x1, y1, ne], [x1, y0, se], [x0, y1, nw], [x1, y0, se], [x0, y0, sw]]) pushTex(lab, x, y, z, u, v, 1, w);
  }
  drawBuffer(VAO.tex, lab);

  const film = [];
  // Raised boxes cast soft shadows on the map, to the north-east, away from the light in the south-west.
  for (const t of tips) {
    if (t.cur <= 0.01) continue;
    const dx = t.cur * 0.2, dy = t.cur * 0.4, c = pm([0, 0, 0], 0.1);
    const poly = clipToMap([[t.x0, t.y0], [t.x1, t.y0], [t.x1 + dx, t.y0 + dy], [t.x1 + dx, t.y1 + dy], [t.x0 + dx, t.y1 + dy], [t.x0, t.y1]]);
    for (let i = 1; i + 1 < poly.length; i++) {
      pushCol(film, [...poly[0], 0.02], c); pushCol(film, [...poly[i], 0.02], c); pushCol(film, [...poly[i + 1], 0.02], c);
    }
  }
  for (const t of tips) {
    if (Math.abs(t.cur) <= 0.01 && on(t)) {
      const c = pm(THEME.selWall, 0.35);
      quadCol(film, [t.x0, t.y0, 0.02], [t.x1, t.y0, 0.02], [t.x1, t.y1, 0.02], [t.x0, t.y1, 0.02], c, c, c, c);
    }
  }
  gl.useProgram(P.col.p);
  if (film.length) drawBuffer(VAO.col, film);
  gl.depthMask(true);
  const glass = wallsOf(raised);
  if (glass.length) drawBuffer(VAO.col, glass);
  gl.depthMask(false);

  // Edges.
  const lines = [];
  rectLines(lines, block, 0, [0, 0, 0, 0.55], 1);
  for (const t of tips) rectLines(lines, t, 0, ink(t), on(t) ? 1.8 : 1.2);
  for (const t of raised) boxLines(lines, t);
  // Brightened regions: a white frame at the height of the cloud base, with a soft grey-blue edge, fine lines down to
  // the ground at its corners, and the region's name lying at the same height just south of it.
  const edge = hexRGB(EDGE);
  for (const r of regs) {
    for (const s of sides(r)) pushLine(lines, [s[0], s[1], 0], [s[0], s[1], CLOUD.base], pm(edge, 0.55), 1);
    rectLines(lines, r, CLOUD.base, pm(edge, 0.3), 8);
    rectLines(lines, r, CLOUD.base, pm(edge, 0.5), 4.5);
    rectLines(lines, r, CLOUD.base, [1, 1, 1, 1], 2.5);
  }
  gl.useProgram(P.line.p);
  drawBuffer(VAO.line, lines, 'lines');

  // Clouds.
  if (regs.length) {
    gl.useProgram(P.cloud.p);
    const C = P.cloud.u;
    gl.uniformMatrix4fv(C.uM, false, M);
    gl.uniform1f(C.uT, time); gl.uniform1f(C.uBase, CLOUD.base); gl.uniform1f(C.uTop, CLOUD.top);
    gl.uniform3fv(C.uEye, B.eye); gl.uniform1f(C.uA, 0.95);
    gl.bindVertexArray(VAO.cube);
    for (const r of regs) { gl.uniform4f(C.uR, r.x0, r.y0, r.x1, r.y1); gl.drawArrays(gl.TRIANGLES, 0, 36); }
  }
  gl.bindVertexArray(null);
  gl.depthMask(true);
  drawOverlay();
}

// ---------- flat to the screen: the height scale and the compass ----------

// Text with a thin outline in the viewport's colour, so it reads over the map or the grid.
function halo(t, x, y) {
  octx.save(); octx.globalAlpha = 1; octx.lineWidth = 3; octx.lineJoin = 'round'; octx.strokeStyle = cssVar('--soft', '#f2f2f2');
  octx.strokeText(t, x, y); octx.restore(); octx.fillText(t, x, y);
}

function drawOverlay() {
  octx.setTransform(DPR, 0, 0, DPR, 0, 0);
  octx.clearRect(0, 0, CW, CH);
  octx.font = `11px ${FONT}`;
  octx.lineWidth = 1;
  drawAxis();
  // Which way is north, east and up, in the bottom-left corner.
  const ox = 34, oy = CH - 34;
  octx.strokeStyle = THEME.fgHex; octx.fillStyle = THEME.fgHex; octx.textAlign = 'center'; octx.globalAlpha = 0.7;
  for (const [v, t] of [[[1, 0, 0], 'E'], [[0, 1, 0], 'N'], [[0, 0, 1], 'Up']]) {
    const dx = dot(v, B.r) * 18, dy = -dot(v, B.u) * 18;
    if (Math.hypot(dx, dy) < 2) { octx.beginPath(); octx.arc(ox, oy, 2, 0, 6.3); octx.fill(); continue; }
    octx.beginPath(); octx.moveTo(ox, oy); octx.lineTo(ox + dx, oy + dy); octx.stroke();
    octx.fillText(t, ox + dx * 1.45, oy + dy * 1.45 + 3.5);
  }
  octx.globalAlpha = 1;
}

// ---------- the axis: every tipping element at the height of its box ----------
// A straight post at the map's right-most corner is marked in σ, from the deepest pit to the tallest box, at the
// boxes' scale and perspective. Lines from its ends open out to a column on the right of the view, where each tipping
// element's name sits at its box's height on the same range: increases in risk above 0, reductions below, no
// significant change at 0. Names that would overlap are spread apart, with a short line to their true height. They
// follow the boxes as they ease to new heights, so the order re-forms when the experiment changes. The hovered or
// selected element is joined by a dashed line to the top of its box on the map.

const axis = document.getElementById('axis');
let axisEls = null, AXIS_ON = false;
const AX = { gap: 16, room: 240, top: 118, bottom: 46 };
function buildAxis() {
  axis.innerHTML = '<p class="ax-title" id="ax-title"></p>';
  axisEls = new Map();
  for (const m of TIP.metrics) {
    const e = document.createElement('button');
    e.type = 'button'; e.className = 'alab'; e.dataset.place = m.id; e.title = m.name;
    e.innerHTML = `<span class="av"></span><span class="an">${SHORT[m.id] || m.name}</span>`;
    axis.append(e);
    axisEls.set(m.id, e);
  }
}
function updateAxisText() {
  if (!axisEls) buildAxis();
  document.getElementById('ax-title').textContent = `Effect of ${EXPS[state.exp].applied} on tipping risks:`;
  for (const m of TIP.metrics) {
    const r = result(m), e = axisEls.get(m.id);
    e.className = `alab ${KINDS[r.kind].shape}`;
    e.querySelector('.av').textContent = r.kind === 'unclear' ? 'n.s.' : `${r.z > 0 ? '+' : '−'}${Math.abs(r.z).toFixed(1)}σ`;
  }
  styleRank();
}

// Spreads labels along a line: each keeps its order and stays as close to where it wants to be as the gap allows.
function spread(items, gap) {
  const cl = [];
  for (const it of items) {
    cl.push({ items: [it], sum: it.want });
    for (;;) {
      if (cl.length < 2) break;
      const b = cl[cl.length - 1], a = cl[cl.length - 2];
      const top = (c) => c.sum / c.items.length - (c.items.length - 1) * gap / 2;
      if (top(a) + a.items.length * gap <= top(b)) break;
      a.items.push(...b.items); a.sum += b.sum; cl.pop();
    }
  }
  for (const c of cl) {
    const t = c.sum / c.items.length - (c.items.length - 1) * gap / 2;
    c.items.forEach((it, i) => { it.y = t + i * gap; });
  }
}

function drawAxis() {
  if (!AXIS_ON || !axisEls || !tips.length) { axis.hidden = true; return; }
  axis.hidden = false;
  const hs = tips.map((t) => t.cur);
  let zt = Math.max(0, ...hs), zb = Math.min(0, ...hs);
  if (zt - zb < 1) { zt += 0.5; zb -= 0.5; }
  const x = CW - AX.room + 16, y0 = AX.top, y1 = Math.max(y0 + 160, CH - AX.bottom);
  const Y = (z) => y0 + (zt - z) / (zt - zb) * (y1 - y0);
  const seg = (ax, ay, bx, by) => { octx.beginPath(); octx.moveTo(ax, ay); octx.lineTo(bx, by); octx.stroke(); };
  const marks = [[0, '0'], ...[1, 4, 16, 25].flatMap((k) => [[sigmaHeight(k), `+${k}σ`], [-sigmaHeight(k), `−${k}σ`]])]
    .filter(([z]) => z <= zt + 0.01 && z >= zb - 0.01);
  octx.strokeStyle = THEME.fgHex; octx.fillStyle = THEME.fgHex; octx.lineWidth = 1;
  octx.font = `10px ${FONT}`;

  // The scale on the map: a straight post beside the map's right-most corner, as tall as the tallest box and as deep
  // as the deepest pit, at the same perspective. Lines run from its ends to the ends of the column of names.
  const corner = [[0, 0], [MW, 0], [0, MH], [MW, MH]].map((c) => ({ c, p: project([c[0], c[1], 0]) })).filter((o) => o.p)
    .reduce((a, o) => (!a || o.p[0] > a.p[0] ? o : a), null);
  const at = (z) => { const p = corner && project([corner.c[0], corner.c[1], z]); return p ? p[1] : null; };
  const yT = at(zt), yB = at(zb);
  // It stays on the map however small it gets when zoomed out; from straight above it has no length.
  const post = yT != null && yB != null && yB - yT > 1;
  if (post) {
    const px = Math.min(corner.p[0] + 14, x - 70);
    octx.globalAlpha = 0.3;
    seg(px, yT, x, y0); seg(px, yB, x, y1);
    octx.save(); octx.setLineDash([2, 3]); seg(px, at(0), x, Y(0)); octx.restore();
    octx.globalAlpha = 0.85;
    seg(px, yT, px, yB);
    octx.textAlign = 'left';
    // Marks that would crowd one another are left out, nearest 0 first kept.
    const kept = [];
    for (const [z, t] of [...marks].sort((a, b) => Math.abs(a[0]) - Math.abs(b[0]))) {
      const y = at(z);
      if (kept.some((k) => Math.abs(k - y) < 15)) continue;
      kept.push(y); seg(px, y, px + (z ? 4 : 7), y); halo(t, px + (z ? 7 : 10), y + 3.5);
    }
  }
  // The column of names, on its own line.
  octx.globalAlpha = 0.8;
  seg(x, y0, x, y1);
  const items = tips.map((t) => ({ t, want: Y(t.cur) })).sort((p, q) => p.want - q.want || q.t.cur - p.t.cur);
  spread(items, AX.gap);
  const first = items[0].y, last = items[items.length - 1].y;
  const shift = first < y0 ? y0 - first : Math.min(0, y1 - last);
  for (const it of items) it.y += shift;
  const lx = x + 24;
  for (const it of items) {
    const on = it.t.m.id === state.place || it.t.m.id === state.hover;
    octx.globalAlpha = on ? 1 : 0.6;
    octx.lineWidth = on ? 1.5 : 1;
    octx.beginPath(); octx.moveTo(x, it.want); octx.lineTo(x + 6, it.want); octx.lineTo(lx - 6, it.y); octx.lineTo(lx - 1, it.y); octx.stroke();
    axisEls.get(it.t.m.id).style.transform = `translate(${Math.round(lx)}px, ${Math.round(it.y - 8)}px)`;
    if (on) {
      // A dashed line across to the top of the box (or the floor of the pit).
      const t = it.t, p = project([(t.x0 + t.x1) / 2, (t.y0 + t.y1) / 2, t.cur]);
      if (p) {
        octx.save(); octx.setLineDash([3, 3]); octx.globalAlpha = 0.7; octx.lineWidth = 1;
        seg(x, it.want, p[0], p[1]);
        octx.restore();
      }
    }
  }
  // Arrowheads at the column's ends, captioned in italic just beyond each point.
  const ya = y0 - 22, yb = y1 + 22;
  octx.globalAlpha = 0.8; octx.lineWidth = 1;
  seg(x, y0, x, ya); seg(x, y1, x, yb);
  for (const [y, s] of [[ya, 1], [yb, -1]]) {
    octx.beginPath(); octx.moveTo(x, y - 2 * s); octx.lineTo(x - 3.5, y + 5 * s); octx.lineTo(x + 3.5, y + 5 * s); octx.closePath(); octx.fill();
  }
  octx.save();
  octx.font = `italic 11px ${FONT}`; octx.textAlign = 'center'; octx.fillStyle = THEME.muted;
  halo('increased risk', x, ya - 6);
  halo('reduced risk', x, yb + 14);
  octx.restore();
  document.getElementById('ax-title').style.transform = `translate(${Math.round(x - 8)}px, ${Math.round(ya - 24)}px) translateY(-100%)`;
  octx.globalAlpha = 1;
}
axis.addEventListener('click', (evt) => {
  const p = evt.target.closest('[data-place]');
  if (p) select(p.dataset.place === state.place ? null : p.dataset.place);
});
axis.addEventListener('mouseover', (evt) => {
  const p = evt.target.closest('[data-place]');
  setHover(p ? p.dataset.place : null);
});
axis.addEventListener('mouseleave', () => setHover(null));

// ---------- the render loop ----------

let raf = null, lastTs = 0, onScreen = true, glOK = false, mixT = 1, drawnOnce = false;
function requestRender() { if (glOK && !raf) raf = requestAnimationFrame(frame); }
function frame(ts) {
  raf = null;
  const dt = Math.min(0.1, lastTs ? (ts - lastTs) / 1000 : 0);
  lastTs = ts;
  if (mixT < 1) mixT = REDUCED_MOTION ? 1 : mixT + dt / 0.9;
  const moving = stepFly(ts) | stepHeights(REDUCED_MOTION ? 10 : dt) | (mixT < 1);
  draw(REDUCED_MOTION ? 0 : ts / 1000);
  const clouds = regions().length && !REDUCED_MOTION;
  if ((moving || clouds) && onScreen) raf = requestAnimationFrame(frame);
  else lastTs = 0;
}
new IntersectionObserver((es) => { onScreen = es[0].isIntersecting; if (onScreen) requestRender(); }).observe(scene);

// ---------- layout ----------
// The scene spans the window's width; its height is what the opening view needs to fill that width.

function layout() {
  const cw = scene.clientWidth;
  if (!cw) return;
  const side = window.matchMedia('(min-width: 901px)').matches;
  AXIS_ON = side;
  // The height is set by the width the model has with the panel shut, so it stays put while the panel opens.
  const full = side ? stage.clientWidth : cw;
  AVAIL = side ? clamp((full - AX.room) / full, 0.5, 1) : 1;
  let asp = 2;
  for (let i = 0; i < 3; i++) {
    const bb = bounds(viewCam('persp', asp));
    asp = ((bb.x1 - bb.x0) / FIT.x) / ((bb.y1 - bb.y0) / FIT.y) / AVAIL;
  }
  const ch = clamp(Math.round(full / asp), side ? 480 : 340, Math.round(window.innerHeight * 0.86));
  AVAIL = side ? clamp((cw - AX.room) / cw, 0.4, 1) : 1;
  scene.style.height = `${ch}px`;
  document.getElementById('panel').style.height = side ? `${ch}px` : '';
  CW = cw; CH = ch; DPR = Math.min(2, window.devicePixelRatio || 1);
  for (const c of [canvas, over]) { c.width = Math.round(CW * DPR); c.height = Math.round(CH * DPR); }
  if (currentView) Object.assign(cam, viewCam(currentView));
  // Resizing a canvas clears it, so draw at once rather than on the next frame; otherwise the model blinks while the
  // panel slides open.
  if (glOK) draw(REDUCED_MOTION ? 0 : performance.now() / 1000);
  requestRender();
}
let lastCW = 0;
new ResizeObserver(() => {
  if (scene.clientWidth === lastCW) return;
  lastCW = scene.clientWidth;
  if (TIP) layout();
}).observe(scene);

// A new map fades in over the old one, cell by cell, over about a second.
function render() {
  if (!MAPS || !TIP) return;
  const key = `${state.exp}|${state.variable}`;
  if (key !== render.key) {
    render.key = key;
    drawSurface();
    prevCellRGB = cellRGB; cellRGB = makeCellRGB();
    [VAO.prevTex, VAO.surfTex] = [VAO.surfTex, VAO.prevTex];
    surfaceDirty = true;
    mixT = drawnOnce && !REDUCED_MOTION ? 0 : 1;
    drawnOnce = true;
  }
  updateTips(); drawAtlas();
  requestRender();
}

// ---------- colour key ----------

function drawLegend() {
  const sc = SCALES[state.variable];
  let cells = '', ticks = '';
  if (sc) {
    const n = sc.colors.length, half = (n - 1) / 2;
    sc.colors.forEach((c, k) => { cells += `<i style="background:${c};grid-row:1;grid-column:${k + 1}"></i>`; });
    for (let k = 1; k < n; k += 2) ticks += `<b style="grid-column:${k + 1}">${signed((k - half) * sc.step, 2)}</b>`;
  }
  const key = document.getElementById('colorkey');
  key.hidden = !sc;
  key.innerHTML = sc ? `<span>${sc.label}, ${sc.unit}</span><span class="bar" aria-hidden="true">${cells}${ticks}</span>` : '';
}

// ---------- pointer ----------
// Drag to orbit, Shift-drag (or right-drag) to pan, scroll to zoom once the map has been clicked (or with
// Ctrl/⌘, or a pinch), double-click to go back to the opening view. A click without a drag selects.

function setReadout(cols) {
  document.getElementById('readout').innerHTML = cols.map((c) => `<span>${c}</span>`).join('');
}

function hitBox(o, d, b0, b1) {
  let tn = -Infinity, tf = Infinity;
  for (let i = 0; i < 3; i++) {
    if (Math.abs(d[i]) < 1e-9) { if (o[i] < b0[i] || o[i] > b1[i]) return null; continue; }
    let t0 = (b0[i] - o[i]) / d[i], t1 = (b1[i] - o[i]) / d[i];
    if (t0 > t1) [t0, t1] = [t1, t0];
    tn = Math.max(tn, t0); tf = Math.min(tf, t1);
  }
  return tf >= Math.max(tn, 0) ? Math.max(tn, 0) : null;
}
const inside = (p, r) => p[0] >= r.x0 && p[0] <= r.x1 && p[1] >= r.y0 && p[1] <= r.y1;
// What is under a point of the screen: { id, p } with p the point hit in the model, or nothing.
function pick(sx, sy) {
  const { o, d } = rayAt(sx, sy);
  let best = { t: Infinity, id: null, p: null };
  for (const t of tips) {
    if (t.cur <= 0.01) continue;
    const h = hitBox(o, d, [t.x0, t.y0, 0], [t.x1, t.y1, t.cur]);
    if (h != null && h < best.t) best = { t: h, id: t.m.id, p: [o[0] + d[0] * h, o[1] + d[1] * h] };
  }
  const hg = -o[2] / d[2];
  if (Number.isFinite(hg) && hg > 0) {
    const h = hg, p = [o[0] + d[0] * h, o[1] + d[1] * h];
    if (h < best.t && p[0] >= 0 && p[0] <= MW && p[1] >= 0 && p[1] <= MH) {
      const l = labels.find((x) => x.id && inside(p, x.rect));
      const t = tips.find((x) => x.cur <= 0.01 && inside(p, x));
      best = { t: h, id: l ? l.id : t ? t.m.id : null, p };
    }
  }
  return best;
}

function readoutAt(p) {
  if (!p || !MAPS) { setReadout(['', '', '', '', '']); return; }
  const lat = LAT_S + p[1], lon = (LON0 + p[0]) % 360;
  const j = Math.round(lon / grid.dlon) % grid.nlon;
  let i = grid.latEdge.findIndex((e) => e > lat) - 1;
  if (i < 0) i = grid.nlat - 1;
  const k = i * grid.nlon + j;
  const sc = SCALES[state.variable];
  const f = sc ? MAPS.vars[state.variable].fields[state.exp] : null;
  setReadout([latText(lat), lonText(lon), grid.isLand(i, j) ? 'Land' : 'Ocean',
    f ? `${signed(f.v[k] * MAPS.scale, 2)} ${sc.unit}` : '',
    f ? (f.sig[k] === '1' ? 'Significant (p < 0.05)' : 'Not significant (p ≥ 0.05)') : '']);
}

function setHover(id) {
  if (id !== state.hover) { state.hover = id; styleTips(); }
}
function styleTips() {
  if (TIP) { drawAtlas(); requestRender(); styleRank(); }
}

function moved() {
  if (currentView) { currentView = null; syncViewButtons(); }
}
function pan(dx, dy) {
  const ce = Math.cos(cam.el), s = 2 * cam.dist / (FL * CH), k = s / (Math.sign(ce || 1) * Math.max(Math.abs(ce), 0.3));
  const sa = Math.sin(cam.az), ca = Math.cos(cam.az);
  cam.tx = clamp(cam.tx - ca * dx * s - sa * dy * k, -60, MW + 60);
  cam.ty = clamp(cam.ty - sa * dx * s + ca * dy * k, -60, MH + 60);
}
function zoomAt(sx, sy, k) {
  const nd = clamp(cam.dist * k, 25, 6000);
  k = nd / cam.dist;
  const { o, d } = rayAt(sx, sy);
  const h = -o[2] / d[2];
  if (Number.isFinite(h) && h > 0) {
    const px = o[0] + d[0] * h, py = o[1] + d[1] * h;
    cam.tx = px + (cam.tx - px) * k; cam.ty = py + (cam.ty - py) * k;
  }
  cam.dist = nd;
  moved(); requestRender();
}

// The camera's angle from straight down runs from 0 (above) past 90° (level with the map) to 150° (below it).
const EL_MAX = 150 * D2R;
let drag = null, engaged = false;
const local = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
canvas.addEventListener('pointerdown', (e) => {
  engaged = true; fly = null;
  drag = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, moved: false, touch: e.pointerType === 'touch',
    pan: e.shiftKey || e.altKey || e.button === 1 || e.button === 2 };
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('pointermove', (e) => {
  const [sx, sy] = local(e);
  if (drag) {
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 4) return;
    drag.x = e.clientX; drag.y = e.clientY;
    if (!drag.moved) { drag.moved = true; canvas.classList.add('dragging'); moved(); }
    if (drag.pan) pan(dx, dy);
    else { cam.az -= dx * 0.005; if (!drag.touch) cam.el = clamp(cam.el - dy * 0.004, 0, EL_MAX); }
    requestRender();
    return;
  }
  const h = pick(sx, sy);
  setHover(h.id);
  canvas.style.cursor = h.id ? 'pointer' : '';
  readoutAt(h.p);
});
const endDrag = (e) => {
  if (drag && !drag.moved && e.type === 'pointerup') { const [sx, sy] = local(e); select(pick(sx, sy).id); }
  drag = null; canvas.classList.remove('dragging');
};
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);
canvas.addEventListener('pointerleave', () => { engaged = false; if (!drag) { setHover(null); readoutAt(null); } });
canvas.addEventListener('wheel', (e) => {
  if (!engaged && !e.ctrlKey && !e.metaKey) return; // otherwise the page scrolls
  e.preventDefault(); fly = null;
  const [sx, sy] = local(e);
  zoomAt(sx, sy, Math.exp(e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)));
}, { passive: false });
canvas.addEventListener('dblclick', () => goView('persp'));
canvas.addEventListener('keydown', (e) => {
  const k = { ArrowLeft: [0.08, 0], ArrowRight: [-0.08, 0], ArrowUp: [0, -0.06], ArrowDown: [0, 0.06] }[e.key];
  if (k) { cam.az += k[0]; cam.el = clamp(cam.el + k[1], 0, EL_MAX); }
  else if (e.key === '+' || e.key === '=') zoomAt(CW / 2, CH / 2, 0.85);
  else if (e.key === '-') zoomAt(CW / 2, CH / 2, 1 / 0.85);
  else return;
  e.preventDefault(); moved(); requestRender();
});
for (const b of document.querySelectorAll('[data-view]')) b.addEventListener('click', () => goView(b.dataset.view));

// ---------- the ranked list, for narrow screens ----------
// Below the map where there is no room for the axis beside it: every tipping element in order of its box's height,
// the tallest increase in risk at the top, the deepest reduction at the bottom. Rows glide when the experiment changes.

const rank = document.getElementById('rank');
const rankList = document.getElementById('rank-list');
const ROW = 21, HEAD = 26, BAR = 64;
const GROUPS = [
  { kind: 'toward', word: 'Increased risk' },
  { kind: 'unclear', word: 'No significant change' },
  { kind: 'away', word: 'Reduced risk' },
];
let rankRows = null;

function buildRank() {
  rankList.innerHTML = '';
  const heads = GROUPS.map((g) => {
    const e = document.createElement('div');
    e.className = 'rhead';
    rankList.append(e);
    return e;
  });
  const rows = new Map();
  for (const m of TIP.metrics) {
    const e = document.createElement('button');
    e.type = 'button'; e.className = 'rrow'; e.dataset.place = m.id; e.title = m.name;
    e.innerHTML = `<span class="rv"></span><span class="rb"><i></i></span><span class="rn">${SHORT[m.id] || m.name}</span>`;
    rankList.append(e);
    rows.set(m.id, e);
  }
  rankRows = { heads, rows };
}

function renderRank() {
  if (!TIP) return;
  if (!rankRows) buildRank();
  document.getElementById('rank-title').textContent = `Effect of ${EXPS[state.exp].applied} on tipping risks`;
  document.getElementById('rank-sub').textContent = state.exp === 'SSP'
    ? '2034–2043 relative to 1995–2014, in multiples of the model\'s natural variability (σ)'
    : '2034–2043 relative to SSP2-4.5 without MCB, in multiples of the model\'s natural variability (σ)';
  const items = TIP.metrics.map((m) => ({ m, r: result(m) }));
  let y = 0;
  GROUPS.forEach((g, k) => {
    const list = items.filter((x) => x.r.kind === g.kind).sort((a, b) => b.r.z - a.r.z);
    const h = rankRows.heads[k];
    h.textContent = `${g.word} (${list.length})`;
    h.style.top = `${y}px`;
    y += HEAD;
    for (const { m, r } of list) {
      const e = rankRows.rows.get(m.id);
      e.style.top = `${y}px`;
      e.className = `rrow ${KINDS[r.kind].shape}`;
      e.querySelector('.rv').textContent = `${r.z > 0 ? '+' : r.z < 0 ? '−' : ''}${Math.abs(r.z).toFixed(1)}σ`;
      e.querySelector('i').style.width = `${Math.max(2, Math.sqrt(Math.min(Math.abs(r.z), Z_CAP) / Z_CAP) * BAR)}px`;
      y += ROW;
    }
    if (!list.length) y += 4;
    y += 6;
  });
  rankList.style.height = `${y}px`;
  styleRank();
}
function styleRank() {
  if (axisEls) {
    for (const [id, e] of axisEls) {
      e.classList.toggle('on', id === state.place || id === state.hover);
    }
  }
  if (!rankRows) return;
  for (const [id, e] of rankRows.rows) {
    e.classList.toggle('on', id === state.place || id === state.hover);
  }
}
rank.addEventListener('click', (evt) => {
  const p = evt.target.closest('[data-place]');
  if (p) select(p.dataset.place === state.place ? null : p.dataset.place);
});
rank.addEventListener('mouseover', (evt) => {
  const p = evt.target.closest('[data-place]');
  setHover(p ? p.dataset.place : null);
});
rank.addEventListener('mouseleave', () => setHover(null));

// ---------- panel ----------

const panel = document.getElementById('panel');

function select(id) {
  state.place = id;
  syncURL(); styleTips(); renderPanel();
}

// The panel opens only while a tipping element is selected; on wide screens it takes a column on the model's right and
// the model narrows to make room.
function renderPanel() {
  const m = TIP && state.place ? TIP.metrics.find((x) => x.id === state.place) : null;
  const open = !!m;
  // The column eases open or shut (see .stage in index.html); the model follows it frame by frame through the
  // ResizeObserver below. On closing, the last element's details stay in place until the column has shut.
  stage.classList.toggle('open', open);
  panel.inert = !open;
  if (m) renderPlace(m);
}

// A footnote mark, linking to the numbered list under Sources.
const cite = (...n) => `<sup class="fn">${n.map((k) => `<a href="#ref-${k}">${k}</a>`).join(', ')}</sup>`;

// The authors' note on an indicator, without a first sentence that only restates the indicator's name.
function noteText(m) {
  if (!m.note) return '';
  const [first, ...rest] = m.note.split(/(?<=\.)\s+/);
  const head = (t) => t.toLowerCase().replace(/^the /, '').split(/\s+/).slice(0, 2).join(' ');
  const text = head(first) === head(m.measure) ? rest.join(' ') : m.note;
  return text.replace("NOAA Coral Reef Watch's", `NOAA Coral Reef Watch's${cite(18)}`);
}

function renderPlace(m) {
  const r = result(m), z = Math.abs(r.effect) / sigma(m);
  const vs = state.exp === 'SSP' ? 'relative to 1995–2014' : 'relative to SSP2-4.5 without MCB';
  const ww = result(m, 'SSP');
  const measure = /^March/.test(m.measure) ? m.measure : m.measure.charAt(0).toLowerCase() + m.measure.slice(1);
  panel.innerHTML = `<div class="pin">` +
    `<div class="phead"><h2>Tipping element:</h2><button type="button" class="x" id="closeplace" aria-label="Close">×</button></div>` +
    `<h3><span class="sel">${m.name}</span></h3>` +
    // One sentence: the direction of the change in risk, then its size against natural variability (σ). σ measures
    // how far the change stands out from the model's own fluctuations, not how much the risk changes.
    `<p class="verdict">${EXPS[state.exp].subject} ${KINDS[r.kind].verb} the ${m.name}` +
    (r.kind === 'unclear' ? '.' : `: a change ${z.toFixed(1)} times the model's natural variability.`) + `</p>` +
    `<p class="num">${signed(r.effect)} ${m.unit} ${vs}, 2034–2043 (${pText(r.p)}). Natural variability (σ), the spread between model runs without MCB: ${fmt(sigma(m), 2)} ${m.unit}.` +
    (state.exp === 'SSP' ? '' : ` Warming alone: ${signed(ww.effect)} ${m.unit} relative to 1995–2014.`) + `</p>` +
    `<h4>Indicator:</h4>` +
    `<p class="ind"><b>${measure.charAt(0).toUpperCase() + measure.slice(1)}</b>, over ${m.surface} cells in ${boxText(m.box)}.${noteText(m) ? ` ${noteText(m)}` : ''}</p>` +
    `<p class="src">Model output: CESM2, Hirasawa et al. (2023).</p></div>`;
}

panel.addEventListener('click', (evt) => {
  const t = evt.target;
  if (t.closest('#closeplace')) { select(null); return; }
  const p = t.closest('[data-place]'); if (p) select(p.dataset.place);
});
// Hovering a tipping element's name highlights its box on the map.
panel.addEventListener('mouseover', (evt) => {
  const p = evt.target.closest('[data-place]');
  setHover(p ? p.dataset.place : null);
});
panel.addEventListener('mouseleave', () => setHover(null));

// ---------- controls, URL ----------

function syncURL() {
  const q = new URLSearchParams({ exp: state.exp, var: state.variable });
  if (state.place) q.set('place', state.place);
  history.replaceState(null, '', `?${q}${location.hash}`);
}
function syncButtons() {
  for (const b of document.querySelectorAll('[data-exp]')) b.setAttribute('aria-pressed', b.dataset.exp === state.exp);
  for (const b of document.querySelectorAll('[data-var]')) b.setAttribute('aria-pressed', b.dataset.var === state.variable);
}
function refresh() { syncButtons(); syncURL(); drawLegend(); render(); renderRank(); if (TIP) updateAxisText(); renderPanel(); }
function setExp(e) { state.exp = e; refresh(); }

for (const b of document.querySelectorAll('[data-exp]')) b.addEventListener('click', () => setExp(b.dataset.exp));
for (const b of document.querySelectorAll('[data-var]')) b.addEventListener('click', () => { state.variable = b.dataset.var; refresh(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && state.place) select(null); });
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { readTheme(); drawLegend(); drawAtlas(); requestRender(); });

// The site header hides until you scroll up or move the pointer to the top of the window.
const header = document.getElementById('siteheader');
let lastY = window.scrollY;
const showHeader = (v) => header.classList.toggle('shown', v);
window.addEventListener('scroll', () => {
  const y = window.scrollY;
  if (y < lastY - 4) showHeader(true); else if (y > lastY + 4) showHeader(false);
  lastY = y;
}, { passive: true });
document.addEventListener('mousemove', (e) => {
  if (e.clientY < 24) showHeader(true);
  else if (e.clientY > header.offsetHeight + 24) showHeader(false);
});

// ---------- About: definitions beside the text ----------
// On a wide screen each definition sits in the right column level with its boxed term, joined to it by a line of the
// same weight as the box, continuing its bottom edge; definitions that would overlap are pushed down, and the line bends in the gap between the
// columns. On a narrow screen each definition follows its paragraph.

const aboutGrid = document.getElementById('aboutgrid');
const side = document.getElementById('side');
const glosses = [...side.querySelectorAll('.gloss')];
const leaders = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
leaders.classList.add('leaders');
leaders.setAttribute('aria-hidden', 'true');
aboutGrid.append(leaders);

function placeGlosses() {
  const wide = window.matchMedia('(min-width: 901px)').matches;
  aboutGrid.classList.toggle('wide', wide);
  leaders.innerHTML = '';
  if (!wide) {
    // Each definition goes after the paragraph that holds its term.
    for (const g of glosses) {
      const term = document.querySelector(`[data-gloss="${g.id}"]`);
      const para = term && term.closest('p');
      g.style.top = '';
      if (para) para.after(g);
    }
    side.style.minHeight = '';
    return;
  }
  for (const g of glosses) side.append(g);
  const box = aboutGrid.getBoundingClientRect(), sideBox = side.getBoundingClientRect();
  const text = aboutGrid.querySelector('.about-text').getBoundingClientRect();
  const color = cssVar('--gloss', '#b9e05a');
  const weight = parseFloat(cssVar('--gloss-line', '1.5')) || 1.5;
  let next = 0, path = '';
  for (const g of glosses) {
    const term = document.querySelector(`[data-gloss="${g.id}"]`);
    if (!term) continue;
    const rects = term.getClientRects(), last = rects[rects.length - 1];
    // The line continues the bottom edge of the term's box, so it runs below the rest of the line of text.
    const base = last.bottom - weight / 2;
    const first = parseFloat(getComputedStyle(g).lineHeight) || 20;
    const top = Math.max(base - sideBox.top - first + 4, next);
    g.style.top = `${top}px`;
    next = top + g.offsetHeight + 12;
    const x0 = last.right - weight - box.left, y0 = base - box.top;
    const gap = text.right - box.left + 18, x1 = sideBox.left - box.left - 6;
    const y1 = sideBox.top - box.top + top + first - 4;
    path += `M${x0} ${y0} H${gap} ${Math.abs(y1 - y0) > 1 ? `L${gap + 14} ${y1}` : ''} H${x1} `;
  }
  side.style.minHeight = `${next}px`;
  leaders.innerHTML = `<path d="${path}" fill="none" stroke="${color}" stroke-width="${weight}"/>`;
}
new ResizeObserver(placeGlosses).observe(aboutGrid.querySelector('.about-text'));
window.addEventListener('resize', placeGlosses);
document.fonts && document.fonts.ready.then(placeGlosses);

// ---------- start ----------

readTheme();
try {
  if (!gl) throw new Error('WebGL 2 is not available');
  initGL();
  glOK = true;
} catch (err) {
  console.error(err);
  document.getElementById('nogl').hidden = false;
}

const load = (path) => fetch(path).then((r) => { if (!r.ok) throw new Error(`${path}: ${r.status}`); return r.json(); });
Promise.all([
  load('data/tipping.json').then((tip) => { TIP = tip; if (!TIP.metrics.some((m) => m.id === state.place)) state.place = null; }),
  load('data/maps.json').then((maps) => { MAPS = maps; buildGrid(); }),
]).then(() => { measureBlock(); buildTips(); layoutLabels(); layout(); refresh(); })
  .catch((err) => { console.error(err); panel.textContent = `Could not load the data (${err.message}).`; });
refresh();
