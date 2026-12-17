// Two speculative skies over Daegwallyeong. Each drop is a real day (data/galton.json). Its three
// weeks of real weather (data/days.json) are rolled again, one day at a time, under two assumed interventions:
//
//   If the rite worked     a dry day turns rainy with chance P, taking the rain of a real rainy day
//                          from the same season; a rainy day gets P more. P is a slider: no one has
//                          measured a rite, so this is interpretive and modelled.
//   If seeding worked      flights on up to six "seedable" days (rain already falling, cloud 60 % or
//                          more) in the two weeks after the day, one or two hours each. Each flight
//                          day gains between 10 % of its rain (KMA) and 1 mm per flight hour (NIMS),
//                          at most 8.5 mm (NIMS, 2020-2024 maximum). Clear days gain nothing. Modelled.
//
// Each board is drawn over the real map (data/terrain.json, data/places.json): rite drops leave from
// the shrine, seeding drops from an approximate flight area over Gangneung and the coast. The
// flippers turn to the falling day's wind. Drops land on a strip at the foot of the map, by rain
// (mm), not by place: speculative in ink, the record behind in blue.
//
// The page first asks how much the viewer believes a rite can bring rain. The answer sets the rite's
// starting power and which pile is drawn strongest. It never changes the
// record. The answer stays in this browser only.

(() => {
const canvases = { rite: document.getElementById('spec-rite'), seed: document.getElementById('spec-seed') };
if (!canvases.rite || !canvases.seed) return;
const $ = id => document.getElementById(id);
const ink = getComputedStyle(document.body).color;
const paper = getComputedStyle(document.body).backgroundColor;
const dark = matchMedia('(prefers-color-scheme: dark)').matches;
const BLUE = dark ? '57,135,229' : '42,120,214';   // the record

// Board: the map fills the canvas; the pile sits on a strip along its foot.
const W = 1800, H = 1300;
const MAP = { west: 128.55, east: 129.05, south: 37.55, north: 37.835 };   // about 44 km by 32 km
const mx = lon => (lon - MAP.west) / (MAP.east - MAP.west) * W;
const my = lat => (MAP.north - lat) / (MAP.north - MAP.south) * H;
const STRIP = 1000, LEFT = 70, RIGHT = W - 40, AXIS_Y = H - 90;
const ROWS = [740, 820, 900];
const MAX_MM = 250, HEAVY = 50, WAIT = 21, CAMPAIGN = 14, MAX_FLIGHT_DAYS = 6;
const BIN = 12, LAYER = 4;
// Motion, in canvas pixels and frames of 1/60 s. Gravity pulls; each flipper knocks a drop up a little.
const G = 0.45, BOUNCE = 3.2, SLOW = 0.3, POP_FRAMES = 14;
const FIRST_DROPS = 12, FIRST_GAP = 18, MAX_RATE = 2.5;   // a slow start, then faster
const FLIPPERS = 13, SPRING = 0.07, DAMP = 0.8, KNOCK = 0.18;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const SEEDABLE_CLOUD = 60, KMA_SHARE = 0.10, NIMS_MM_PER_HOUR = 1, NIMS_MAX = 8.5;
const RITE_DATE = '2025-08-23', FLIGHTS_FROM = '2025-08-26', FLIGHTS_TO = '2025-09-06';
// Approximate flight area: reports say "Gangneung and the east coast"; the paths are not public.
const FLIGHT_AREA = { lon: 128.95, lat: 37.78, rx: 150, ry: 110 };

const BELIEFS = {
  none:   { power: 0,  strong: 'record' },
  little: { power: 5,  strong: 'record' },
  quite:  { power: 15, strong: 'speculative' },
  fully:  { power: 40, strong: 'speculative' },
};

let galton, years, terrain, places, pool = [], days = [], queue = [], falling = [], landed = [];
let ritePower = 0.10, rollSeed = { rite: 1, seed: 1 }, belief = null;
let dryOnly = false, running = false, frame = 0, launched = 0, due = 0, lastTime = 0, inView = false;
let pops = [];
let act = null;
const bases = {};

const xOf = mm => LEFT + Math.min(mm, MAX_MM) / MAX_MM * (RIGHT - LEFT);
const index = date => { const d = new Date(date + 'T00:00:00Z'); return { y: String(d.getUTCFullYear()), i: (d.getUTCMonth() === 7 ? 0 : 31) + d.getUTCDate() - 1 }; };

// A small seeded random generator, so a roll can be replayed when the slider moves.
function rng(seed) {
  return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const hash = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h; };

function after(date, n = WAIT) {
  const { y, i } = index(date), r = years[y].rain, c = years[y].cloud;
  return { rain: r.slice(i + 1, i + 1 + n), cloud: c.slice(i + 1, i + 1 + n) };
}

function riteWorld(date) {
  const r = rng(hash(date) ^ rollSeed.rite * 7919), { rain } = after(date);
  return Math.max(...rain.map(mm => {
    const u = r(), v = r();
    if (mm < 1) return u < ritePower ? pool[Math.floor(v * pool.length)] : mm;
    return mm * (1 + ritePower);
  }));
}

function seedWorld(date, start = 1, end = CAMPAIGN) {
  const r = rng(hash(date) ^ rollSeed.seed * 104729), { rain, cloud } = after(date);
  let flights = 0;
  return Math.max(...rain.map((mm, k) => {
    const hours = r() < 0.7 ? 2 : 1, w = r();
    const seedable = k + 1 >= start && k + 1 <= end && mm >= 0.1 && (cloud[k] ?? 0) >= SEEDABLE_CLOUD;
    if (!seedable || flights >= MAX_FLIGHT_DAYS) return mm;
    flights++;
    const a = KMA_SHARE * mm, b = NIMS_MM_PER_HOUR * hours;
    return mm + Math.min(NIMS_MAX, Math.min(a, b) + w * Math.abs(a - b));
  }));
}

const offset = (a, b) => Math.round((new Date(b) - new Date(a)) / 864e5);
const real2025 = () => Math.max(...after(RITE_DATE).rain);
const rite2025 = () => riteWorld(RITE_DATE);
const seed2025 = () => seedWorld(RITE_DATE, offset(RITE_DATE, FLIGHTS_FROM), offset(RITE_DATE, FLIGHTS_TO));

const memo = f => { const c = new Map(); const m = date => { if (!c.has(date)) c.set(date, f(date)); return c.get(date); }; m.clear = () => c.clear(); return m; };
const MACHINES = {
  rite: { model: memo(riteWorld), act: rite2025, name: 'Rain ritual', title: 'Daegwallyeong Pass',
          origin: () => { const s = places.find(p => p.id === 'shrine'); return [mx(s.lon), my(s.lat)]; } },
  seed: { model: memo(date => seedWorld(date)), act: seed2025, name: 'Cloud seeding', title: 'Gangneung coast',
          origin: big => { if (big) return [mx(FLIGHT_AREA.lon), my(FLIGHT_AREA.lat)]; const a = Math.random() * 2 * Math.PI, r = Math.sqrt(Math.random());
            return [mx(FLIGHT_AREA.lon) + Math.cos(a) * r * FLIGHT_AREA.rx, my(FLIGHT_AREA.lat) + Math.sin(a) * r * FLIGHT_AREA.ry]; } },
};

Promise.all(['galton', 'days', 'terrain', 'places'].map(n => fetch(`data/${n}.json`).then(r => r.json()))).then(([g, d, t, p]) => {
  galton = g; years = d.years; terrain = t; places = p.places;
  for (const [y, v] of Object.entries(years)) if (y < '2025') v.rain.slice(15, 60).forEach(mm => { if (mm >= 1) pool.push(mm); });
  bases.rite = drawMap('rite'); bases.seed = drawMap('seed');
  restart();
  let saved = null;
  try { saved = localStorage.getItem('23-belief'); } catch (e) { /* storage unavailable: ask every time */ }
  if (saved && BELIEFS[saved]) choose(saved, false);
  new IntersectionObserver(entries => {
    inView = entries.some(e => e.isIntersecting);
    if (inView && belief) go();
  }).observe($('spec-skies'));
}).catch(err => { $('spec-status').textContent = 'Could not load the data: ' + err.message; });

// The map, drawn once per board into an offscreen canvas.
function drawMap(id) {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = paper; g.fillRect(0, 0, W, H);   // opaque, so each frame paints over the last
  const { rows, cols, heights } = terrain, f = terrain.frame;
  const px = col => mx(f.west + col * f.step), py = row => my(f.south + row * f.step);
  const h = (r, k) => heights[r * cols + k];
  g.strokeStyle = ink;
  for (const level of [0.5, 200, 400, 600, 800, 1000, 1200]) {
    g.globalAlpha = level < 1 ? 0.55 : level % 400 === 0 ? 0.16 : 0.08;
    g.lineWidth = level < 1 ? 2.5 : 1.2;
    g.beginPath();
    for (let r = 0; r < rows - 1; r++) for (let k = 0; k < cols - 1; k++) {
      const corners = [[r, k], [r, k + 1], [r + 1, k + 1], [r + 1, k]], pts = [];
      for (let q = 0; q < 4; q++) {
        const [r0, k0] = corners[q], [r1, k1] = corners[(q + 1) % 4], a = h(r0, k0), b = h(r1, k1);
        if ((a < level) !== (b < level)) { const s = (level - a) / (b - a); pts.push([px(k0 + (k1 - k0) * s), py(r0 + (r1 - r0) * s)]); }
      }
      for (let q = 0; q + 1 < pts.length; q += 2) { g.moveTo(...pts[q]); g.lineTo(...pts[q + 1]); }
    }
    g.stroke();
  }
  g.globalAlpha = 1; g.lineWidth = 1;
  g.fillStyle = ink; g.font = '34px system-ui, sans-serif';
  g.globalAlpha = 0.6; g.fillText('East Sea', mx(128.99), my(37.64)); g.globalAlpha = 1;

  const halo = (t, x, y) => { g.save(); g.strokeStyle = paper; g.lineWidth = 6; g.lineJoin = 'round'; g.strokeText(t, x, y); g.restore(); g.fillText(t, x, y); };
  for (const p of places.filter(p => ['pass', 'shrine', 'gangneung', 'hoenggye'].includes(p.id))) {
    const x = mx(p.lon), y = my(p.lat);
    g.beginPath();
    if (p.kind === 'ritual') {
      g.moveTo(x, y - 12); g.lineTo(x + 12, y); g.lineTo(x, y + 12); g.lineTo(x - 12, y); g.closePath();
      g.fillStyle = paper; g.fill(); g.lineWidth = id === 'rite' ? 4 : 2; g.stroke(); g.lineWidth = 1; g.fillStyle = ink;
    } else { g.arc(x, y, 6, 0, 2 * Math.PI); g.fill(); }
    g.textAlign = p.id === 'hoenggye' ? 'right' : 'left';
    halo(p.id === 'shrine' ? 'Daegwallyeong shrine' : p.name, x + (p.id === 'hoenggye' ? -16 : 18), y + (p.id === 'shrine' ? -12 : p.id === 'pass' ? 30 : 8));
  }
  // The flight area, approximate.
  g.save(); g.setLineDash([10, 8]); g.lineWidth = id === 'seed' ? 3 : 1.5; g.globalAlpha = id === 'seed' ? 1 : 0.4;
  g.beginPath(); g.ellipse(mx(FLIGHT_AREA.lon), my(FLIGHT_AREA.lat), FLIGHT_AREA.rx, FLIGHT_AREA.ry, 0, 0, 2 * Math.PI); g.stroke(); g.restore();
  g.textAlign = 'left';
  g.globalAlpha = id === 'seed' ? 1 : 0.4;
  halo('Approx. flight area', mx(FLIGHT_AREA.lon) - 120, my(FLIGHT_AREA.lat) - FLIGHT_AREA.ry - 14);
  g.globalAlpha = 1;
  // Scale and north.
  const km10 = 10 / (111.32 * Math.cos(37.7 * Math.PI / 180)) / (MAP.east - MAP.west) * W;
  g.fillRect(W - 40 - km10, STRIP - 40, km10, 4); g.textAlign = 'right'; g.fillText('10 km · N ↑', W - 40, STRIP - 52);
  // The strip where drops land, over the foot of the map.
  g.globalAlpha = 0.88; g.fillStyle = paper; g.fillRect(0, STRIP, W, H - STRIP); g.globalAlpha = 1;
  g.textAlign = 'left';
  return c;
}

function shuffled(list) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// Flippers: each one has its own angle and turns, on a spring, to the wind of the last day that hit it.
const pegX = (r, i) => { const step = (RIGHT - LEFT) / FLIPPERS; return LEFT + (r % 2 ? step / 2 : step / 4) + i * step; };
const newFlippers = () => ROWS.map(() => Array.from({ length: FLIPPERS }, () => ({ a: 0, v: 0, to: 0 })));
for (const m of Object.values(MACHINES)) m.flippers = newFlippers();
const turn = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

function restart() {
  const cut = galton.acts[0].prior;
  days = dryOnly ? galton.drops.filter(d => d.prior <= cut) : galton.drops;
  queue = shuffled(days); falling = []; landed = []; pops = []; act = null; launched = 0; due = 0;
  if (still) { landed = queue; queue = []; }
  $('spec-act').disabled = !still || !belief;
  draw(); describe();
}

function go() {
  if (running || !belief) return;
  running = true; lastTime = 0; requestAnimationFrame(loop);
}

// Where the day's wind blows towards, as an angle on the canvas.
const windAngle = day => { const a = (day.wdir + 180) * Math.PI / 180; return Math.atan2(-Math.cos(a), Math.sin(a)); };

// A falling body: x moves evenly, y falls under gravity, starting with an upward knock vy.
function hop([ax, ay], [bx, by], vy) {
  const dy = by - ay, T = (-vy + Math.sqrt(vy * vy + 2 * G * Math.max(dy, 1))) / G;
  return { ax, ay, bx, by, vy, T };
}
const at = (s, t) => [s.ax + (s.bx - s.ax) * t / s.T, s.ay + s.vy * t + G * t * t / 2];

// The path down the map: from the start, onto one flipper in each row, chosen by the rain and the wind.
function route(day, mm, start) {
  const kick = Math.sin((day.wdir + 180) * Math.PI / 180) * Math.min(day.wspd || 10, 40) * 3;
  const target = xOf(mm), hits = [];
  let p = start;
  const segs = [];
  ROWS.forEach((y, r) => {
    if (y <= p[1] + 20) return;
    const f = (r + 1) / (ROWS.length + 1), want = start[0] + (target - start[0]) * f + kick * (1 - f) * (r % 2 ? -0.6 : 1);
    let best = 0;
    for (let i = 1; i < FLIPPERS; i++) if (Math.abs(pegX(r, i) - want) < Math.abs(pegX(r, best) - want)) best = i;
    const q = [pegX(r, best), y - 8];
    segs.push(hop(p, q, segs.length ? -BOUNCE : 0)); hits.push([r, best]);
    p = q;
  });
  return { segs, hits, end: p };
}

function launch(day, big = false) {
  const d = { day, big, t: 0, seg: 0, by: {}, trail: [] };
  for (const [id, m] of Object.entries(MACHINES)) {
    const rm = big ? real2025() : day.mm;
    d.by[id] = route(day, rm, m.origin(big));
  }
  falling.push(d);
}

// The last fall, onto the top of the pile, worked out when the drop leaves the last flipper.
function landing(id, from, mm, spec) {
  const m = MACHINES[id], cols = (m.cols || { real: [], spec: [] })[spec ? 'spec' : 'real'];
  const i = Math.floor((xOf(mm) - LEFT) / BIN), x = LEFT + i * BIN + BIN / 2, h = (cols[i] || 0) * LAYER;
  return hop(from, [x, AXIS_Y - h - 4], from[1] < ROWS[0] ? 0 : -BOUNCE);
}

// Advances one drop on one board; returns the positions of its two balls, or null once both have landed.
function step(d, id, dt) {
  const r = d.by[id], m = MACHINES[id];
  const st = d.state?.[id] || ((d.state ||= {})[id] = { k: 0, t: 0, real: null, spec: null, landed: { real: false, spec: false } });
  st.t += dt;
  while (st.k < r.segs.length && st.t >= r.segs[st.k].T) {
    st.t -= r.segs[st.k].T;
    const [row, i] = r.hits[st.k], fl = m.flippers[row][i];
    fl.to = windAngle(d.day); fl.v += (Math.random() < 0.5 ? -1 : 1) * KNOCK;
    st.k++;
  }
  if (st.k < r.segs.length) { const p = at(r.segs[st.k], st.t); return { real: p, spec: p }; }
  if (!st.real) {
    const rm = d.big ? real2025() : d.day.mm, sm = d.big ? m.act() : m.model(d.day.date);
    st.real = landing(id, r.end, rm, false); st.spec = landing(id, r.end, sm, true);
  }
  const out = {};
  for (const k of ['real', 'spec']) {
    const s = st[k];
    if (st.t >= s.T) {
      if (!st.landed[k]) { st.landed[k] = true; pops.push({ id, x: s.bx, y: s.by, blue: k === 'real', age: 0, big: d.big }); }
    } else out[k] = at(s, st.t);
  }
  return out;
}

function loop(now) {
  if (!inView) { running = false; return; }
  const dt = lastTime ? Math.min(3, (now - lastTime) / (1000 / 60)) : 1;
  lastTime = now;
  const bigFalling = falling.some(d => d.big);

  // Release: one drop at a time at first, so the eye can follow, then faster. Paused while 2025 falls.
  if (!bigFalling && queue.length) {
    due += dt * (launched < FIRST_DROPS ? 1 / FIRST_GAP : Math.min(MAX_RATE, 0.1 + (launched - FIRST_DROPS) / 80));
    while (due >= 1 && queue.length) { launch(queue.pop()); launched++; due--; }
  }

  // Move: 2025 falls in slow motion; the others wait.
  for (const d of falling) {
    if (bigFalling && !d.big) continue;
    const t = dt * (d.big ? SLOW : 1);
    d.pos = {}; let done = true;
    for (const id of Object.keys(MACHINES)) { d.pos[id] = step(d, id, t); if (Object.keys(d.pos[id]).length) done = false; }
    if (d.big) { d.trail.push(d.pos); if (d.trail.length > 40) d.trail.shift(); }
    d.done = done;
  }
  for (const d of falling.filter(d => d.done)) { if (d.big) act.done = true; else landed.push(d.day); }
  falling = falling.filter(d => !d.done);

  // Flippers swing back to their wind on a spring.
  for (const m of Object.values(MACHINES)) for (const row of m.flippers) for (const f of row) {
    f.v = (f.v + turn(f.a, f.to) * SPRING * dt) * Math.pow(DAMP, dt); f.a += f.v * dt;
  }
  pops.forEach(p => { p.age += dt; }); pops = pops.filter(p => p.age < (p.big ? POP_FRAMES * 3 : POP_FRAMES));

  draw();
  if (++frame % 20 === 0) describe();
  if (queue.length || falling.length || pops.length) requestAnimationFrame(loop);
  else { running = false; describe(); $('spec-act').disabled = !!act; }
}

function columns(values) {
  const cols = new Array(Math.ceil((RIGHT - LEFT) / BIN) + 1).fill(0);
  for (const mm of values) cols[Math.floor((xOf(mm) - LEFT) / BIN)]++;
  return cols;
}
const chance = v => v.length ? Math.round(100 * v.filter(x => x >= HEAVY).length / v.length) : 0;
function overlap(a, b) {
  if (!a.length) return 100;
  const bin = v => Math.floor(Math.min(v, MAX_MM) / 10), A = {}, B = {};
  a.forEach(v => { A[bin(v)] = (A[bin(v)] || 0) + 1; }); b.forEach(v => { B[bin(v)] = (B[bin(v)] || 0) + 1; });
  let s = 0; for (const k in A) s += Math.min(A[k], B[k] || 0);
  return Math.round(100 * s / a.length);
}

function drawMachine(id) {
  const m = MACHINES[id], g = canvases[id].getContext('2d');
  const strongRecord = !belief || belief.strong === 'record';
  const realFill = `rgba(${BLUE},${strongRecord ? 0.7 : 0.3})`, realLine = `rgba(${BLUE},${strongRecord ? 1 : 0.55})`;
  const specAlpha = strongRecord ? 0.5 : 1;
  const real = landed.map(d => d.mm), spec = landed.map(d => m.model(d.date));
  const bigFalling = falling.some(d => d.big);
  m.cols = { real: columns(real), spec: columns(spec) };
  g.drawImage(bases[id], 0, 0);
  g.fillStyle = g.strokeStyle = ink;

  // Title, top left over the map. The numbers are in the comparison board under the graphs.
  const halo = (t, x, y) => { g.save(); g.strokeStyle = paper; g.lineWidth = 8; g.lineJoin = 'round'; g.strokeText(t, x, y); g.restore(); g.fillText(t, x, y); };
  g.textAlign = 'left'; g.font = 'bold 54px system-ui, sans-serif';
  halo(m.title, 40, 76);
  g.font = '34px system-ui, sans-serif';

  // Flippers, each pointing where the wind blew on the last day that hit it.
  g.lineWidth = 3; g.lineCap = 'round';
  ROWS.forEach((y, r) => m.flippers[r].forEach((f, i) => {
    const x = pegX(r, i), len = 18, c = Math.cos(f.a), s = Math.sin(f.a), x1 = x + len * c, y1 = y + len * s;
    g.beginPath(); g.moveTo(x - len * c, y - len * s); g.lineTo(x1, y1);
    g.lineTo(x1 - 8 * Math.cos(f.a - 0.5), y1 - 8 * Math.sin(f.a - 0.5));
    g.moveTo(x1, y1); g.lineTo(x1 - 8 * Math.cos(f.a + 0.5), y1 - 8 * Math.sin(f.a + 0.5));
    g.stroke();
    g.beginPath(); g.arc(x, y, 2.5, 0, 2 * Math.PI); g.fill();
  }));
  g.lineWidth = 1; g.lineCap = 'butt';

  // The record behind, in blue; the speculative pile in front, as narrower stacked days.
  g.fillStyle = realFill;
  m.cols.real.forEach((c, i) => { if (c) g.fillRect(LEFT + i * BIN, AXIS_Y - c * LAYER, BIN - 1, c * LAYER); });
  g.fillStyle = ink; g.globalAlpha = specAlpha;
  m.cols.spec.forEach((c, i) => { for (let j = 0; j < c; j++) g.fillRect(LEFT + i * BIN + 3, AXIS_Y - (j + 1) * LAYER, BIN - 7, LAYER - 1); });
  g.globalAlpha = 1;

  // Axis: rain, not place.
  g.beginPath(); g.moveTo(LEFT, AXIS_Y); g.lineTo(RIGHT, AXIS_Y); g.stroke();
  g.textAlign = 'center';
  for (const mm of [0, 50, 100, 150, 200, 250]) {
    g.beginPath(); g.moveTo(xOf(mm), AXIS_Y); g.lineTo(xOf(mm), AXIS_Y + 8); g.stroke();
    g.fillText(mm === MAX_MM ? '250+ mm' : `${mm}`, Math.min(xOf(mm), RIGHT - 50), AXIS_Y + 40);
  }
  g.textAlign = 'left'; g.fillText('← less rain', LEFT, AXIS_Y + 80);
  g.textAlign = 'right'; g.fillText('more rain →', RIGHT, AXIS_Y + 80);
  g.textAlign = 'center'; g.globalAlpha = 0.7; g.fillText('Maximum daily rainfall over 21 days', W / 2, AXIS_Y + 80); g.globalAlpha = 1;
  g.save(); g.setLineDash([3, 6]); g.globalAlpha = 0.5;
  g.beginPath(); g.moveTo(xOf(HEAVY), STRIP + 10); g.lineTo(xOf(HEAVY), AXIS_Y); g.stroke(); g.restore();

  // 2025, once it has landed: the record in blue, this roll in ink.
  if (act && act.done) {
    const r = real2025(), s = m.act(), top = STRIP + 30;
    g.lineWidth = 3;
    g.strokeStyle = realLine; g.beginPath(); g.arc(xOf(r), top + 50, 12, 0, 2 * Math.PI); g.stroke();
    g.beginPath(); g.moveTo(xOf(r), top + 64); g.lineTo(xOf(r), AXIS_Y); g.stroke();
    g.strokeStyle = ink; g.beginPath(); g.arc(xOf(s), top, 12, 0, 2 * Math.PI); g.stroke();
    g.beginPath(); g.moveTo(xOf(s), top + 14); g.lineTo(xOf(s), AXIS_Y); g.stroke();
    g.lineWidth = 1; g.textAlign = 'left';
    g.font = 'bold 36px system-ui, sans-serif';
    g.fillStyle = realLine; halo(`2025 record · ${r.toFixed(1)} mm`, xOf(Math.max(r, s)) + 22, top + 58);
    g.fillStyle = ink; halo(`${m.name} · ${s.toFixed(1)} mm`, xOf(Math.max(r, s)) + 22, top + 8);
    g.font = '34px system-ui, sans-serif';
  }

  // Landings: a small ring where each ball meets its pile.
  for (const p of pops) {
    const life = p.big ? POP_FRAMES * 3 : POP_FRAMES, u = p.age / life;
    if (p.id !== id) continue;
    g.strokeStyle = p.blue ? realLine : ink; g.globalAlpha = (1 - u) * (p.blue ? 1 : specAlpha);
    g.lineWidth = p.big ? 3 : 1.5;
    g.beginPath(); g.ellipse(p.x, p.y, (p.big ? 14 : 5) + u * (p.big ? 40 : 12), (p.big ? 5 : 2) + u * (p.big ? 10 : 3), 0, 0, 2 * Math.PI); g.stroke();
  }
  g.globalAlpha = 1; g.lineWidth = 1;

  // Falling drops: blue for the record, ink for the speculative sky, one ball until the last flipper.
  const ball = (p, r, colour, alpha) => { if (!p) return; g.fillStyle = colour; g.globalAlpha = alpha; g.beginPath(); g.arc(p[0], p[1], r, 0, 2 * Math.PI); g.fill(); };
  for (const d of falling) {
    const pos = d.pos?.[id]; if (!pos) continue;
    const dim = bigFalling && !d.big ? 0.15 : 1, rad = d.big ? 12 : 5;
    if (d.big) d.trail.forEach((q, k) => {
      const a = (k + 1) / d.trail.length * 0.35;
      ball(q[id].real, rad * 0.6, realLine, a); ball(q[id].spec, rad * 0.45, ink, a * specAlpha);
    });
    ball(pos.real, rad, realLine, dim);
    ball(pos.spec, rad * 0.65, ink, dim * (pos.spec === pos.real ? 1 : specAlpha));
  }
  g.globalAlpha = 1;
  return { real, spec };
}

function draw() { if (galton) { MACHINES.rite.last = drawMachine('rite'); MACHINES.seed.last = drawMachine('seed'); } }

// The comparison board and the status line, in plain words.
function describe() {
  if (!galton) return;
  if (!belief) { $('spec-status').textContent = 'Select a response under “Rain ritual” to begin.'; return; }
  const n = landed.length, total = days.length, settled = !queue.length && !falling.length;
  const R = MACHINES.rite.last || { real: [], spec: [] }, S = MACHINES.seed.last || { real: [], spec: [] };
  const v = { real: chance(R.real), rite: chance(R.spec), seed: chance(S.spec) };
  const sign = d => (d > 0 ? '+' : d < 0 ? '−' : '±') + Math.abs(d);
  const bar = (id, x, d) => { $(`${id}-bar`).style.width = (n ? x : 0) + '%'; $(id).textContent = n ? `${x}%` + (d ? ` (${sign(x - v.real)} pts)` : '') : '–'; };
  for (const k of ['rite', 'seed']) { bar(`cmp-${k}-real`, v.real, false); bar(`cmp-${k}`, v[k], true); }
  const count = total.toLocaleString('en-US');
  $('spec-status').textContent = act && act.done ? 'Day 21 · September 13, 2025'
    : act ? 'August 23, 2025'
    : settled ? `1940–2024 · ${count} dates`
    : `${n.toLocaleString('en-US')} of ${count} dates`;

  const say = $('cmp-say'), year = $('cmp-2025');
  if (act && act.done) {
    const previous = Math.max(...after(RITE_DATE, WAIT - 1).rain).toFixed(1);
    const r = real2025().toFixed(1), a = MACHINES.rite.act().toFixed(1), b = MACHINES.seed.act().toFixed(1);
    say.textContent = `In the first twenty days following the ritual, the highest daily rainfall over Daegwallyeong was ${previous} mm. On the twenty-first day, September 13, it reached ${r} mm.`;
    year.textContent = `The corresponding three-week maximum is ${a} mm in the ritual simulation and ${b} mm in the cloud seeding simulation. The last flight took place a week before the heaviest rain.`;
  } else {
    year.textContent = '';
    if (!settled || act) { say.textContent = ''; return; }
    // Count crossings before rounding the percentages in the bars.
    const crossings = sky => sky.spec.filter((mm, i) => mm >= HEAVY && sky.real[i] < HEAVY).length;
    say.textContent = `Of the three-week periods that fell below the ${HEAVY} mm daily threshold in the historical record, ${crossings(R)} reach it in the ritual simulation and ${crossings(S)} in the cloud seeding simulation.`;
  }
}

// The belief question.
function choose(key, remember = true) {
  belief = BELIEFS[key];
  $('spec-roll').disabled = $('spec-power').disabled = $('spec-dry').disabled = false;
  if (still && !act) $('spec-act').disabled = false;
  if (remember) { try { localStorage.setItem('23-belief', key); } catch (e) { /* not remembered */ } }
  ritePower = belief.power / 100;
  $('spec-power').value = belief.power; $('spec-power-out').textContent = `${belief.power}%`;
  MACHINES.rite.model.clear();
  document.querySelectorAll('[data-belief]').forEach(b => b.setAttribute('aria-pressed', b.dataset.belief === key));
  $('belief-ask').hidden = true; $('belief-said').hidden = false;
  const answer = document.querySelector('[data-belief][aria-pressed="true"]').textContent;
  $('spec-rite-lead').textContent = `${answer} · Initial value ${belief.power}%`;
  draw(); describe();
  if (inView) go();
}

document.querySelectorAll('[data-belief]').forEach(b => b.addEventListener('click', () => choose(b.dataset.belief)));
$('belief-again').addEventListener('click', () => { $('belief-ask').hidden = false; $('belief-said').hidden = true; });

$('spec-power').addEventListener('input', e => {
  ritePower = +e.target.value / 100;
  $('spec-power-out').textContent = `${e.target.value}%`;
  MACHINES.rite.model.clear(); draw(); describe();
});
$('spec-roll').addEventListener('click', () => {
  rollSeed.rite++; rollSeed.seed++;
  $('iteration').textContent = `Simulation ${rollSeed.rite.toLocaleString('en-US')}`;
  MACHINES.rite.model.clear(); MACHINES.seed.model.clear(); draw(); describe();
});
$('spec-act').addEventListener('click', () => {
  if (act) return;
  act = { done: false }; $('spec-act').disabled = true;
  const a = galton.acts[0], day = { date: RITE_DATE, mm: real2025(), wdir: a.wdir, wspd: a.wspd };
  if (still) { act.done = true; draw(); describe(); return; }
  launch(day, true); describe();
  go();
});
$('spec-dry').addEventListener('click', e => {
  dryOnly = !dryOnly;
  e.target.setAttribute('aria-pressed', dryOnly);
  restart(); go();
});
})();
