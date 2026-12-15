// A · I as a point-and-click page (after 'There Are No Gardens On The Internet'): the myths and proofs of the
// 'cloud factory' are hidden in the map. Things that open something glow white when pointed at:
// - the 3D model of the plant (region-model.js) opens the A · II text and animation in a large pop-up;
// - the Welzow-Süd mine, which supplies the plant (filled with its satellite cut-out, region-map.js), opens a
//   small archive pop-up just above it: the GDR atlas map of 1959;
// - the red box in the time-lapse (it follows the clouds) opens the video from the Wolkenberg viewpoint, 2014;
// - the cloud that drifts across the site once a minute (region-map.js) opens the two Instagram posts;
// - the grey rain cloud that drifts by further south now and then opens DWD Thema des Tages Teil 2 (2018);
// - after the rain (every 70 s, over a different lake each time) the lake shows as a puddle, its satellite cut-out;
//   it opens the DWD Thema des Tages 'Kohlekraftwerke – kleine Wettermaschinen (Teil 1)' (2018);
// - a swarm of small crystals (Anna-Lena's silver iodide model) floats across the screen every 95 s and opens the Weather Channel article (2019).
// - the second lake after the rain (then every other one) opens the dpa and Mimikama fact-checks; Nochten opens the
//   MIT fact sheet on Vattenfall's oxyfuel CCS pilot at Schwarze Pumpe.
// When everything is found, the Weather Machines text and a large pink-glowing cloud appear; the cloud opens A · III.
// More are added one by one, in THINGS below. What has been found is kept in the Archive (button below the
// text box). The bar at the bottom counts what has been found; after a while
// without a new find it turns blue and says HINT!, and a click on it makes one thing not yet found flash
// (and moves the map to it).

(() => {
  const box = document.getElementById('regmap');
  if (!box) return;
  const page = box.closest('.page');
  const stage = box.querySelector('.rmap-stage');
  const pop = document.getElementById('sp-pop');
  const popText = pop.querySelector('.sp-pop-text');
  const popMedia = pop.querySelector('.sp-pop-media');
  const bar = box.querySelector('.disc-bar');
  const fillEl = bar.querySelector('.disc-fill');
  const labelEl = bar.querySelector('.disc-label');
  const HINT_AFTER = 30;                  // seconds without a new find before the bar offers a hint

  // what can be found: where the map flies for a hint (km), and what opens
  const THINGS = [
    { id: 'model', big: true, at: [75.03, 74.92], dist: 2.6 },
    { id: 'welzow', items: ['media/a1-gdr-economy-1959-elbe-watershed.jpg'], title: 'The lignite field, 1959', at: [67.7, 70.9] },
    { id: 'redbox', items: ['media/a2-kraftwerk-schwarze-pumpe-wolkenberg-2014.webm'], title: 'Seen from the Wolkenberg, 2014', at: [75, 74.9], dist: 14, point: true },
    { id: 'cloud', items: ['media/a2-instagram-felix89-dd-2020.png', 'media/a2-instagram-blitz-kaiser-2025.png'], title: 'The cloud factory on Instagram', at: [75, 72.6], point: true },
    { id: 'raincloud', items: ['media/a3-dwd-2018-02-06-wettermaschinen-teil-2.jpg'], title: 'Small weather machines (part 2)', at: [75, 81.5], point: true },
    { id: 'puddle', items: ['media/a3-dwd-2018-02-05-wettermaschinen-teil-1.jpg'], title: 'Small weather machines (part 1)', point: true },
    { id: 'puddle2', items: ['media/a1-dpa-2024-07-09-schwarze-pumpe-clouds.jpg', 'link:mimikama-wolkenkraftwerk'], title: 'Fact-checks: the cloud power station', point: true },
    { id: 'nochten', items: ['media/a1-mit-ccs-schwarze-pumpe-oxyfuel.jpg'], title: 'Capturing the carbon: the oxyfuel pilot', at: [88.9, 79.9] },
    { id: 'swarm', items: ['media/a3-weathercom-2019-03-13-coal-plants-rainfall.jpg'], title: 'Coal plants and rainfall', at: [75, 75], point: true },
  ];
  const byId = Object.fromEntries(THINGS.map((t) => [t.id, t]));
  const found = new Set();
  let hinted = null, hintReady = false, idle = 0, view = null;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };

  // captions and credits of archive items come from media/media.json
  let MEDIA = [];
  fetch('media/media.json').then((r) => r.json()).then((list) => { MEDIA = list; }).catch(() => {});

  // the small archive pop-up, which sits just above the place that opened it and follows the map
  const small = el('div', 'disc-small');
  small.hidden = true;
  small.setAttribute('role', 'dialog');
  const smallClose = el('button', 'sp-pop-close', '×');
  smallClose.type = 'button'; smallClose.setAttribute('aria-label', 'Close');
  const smallBody = el('div', 'disc-small-body');
  small.append(smallClose, smallBody);
  stage.appendChild(small);
  let smallFor = null;
  let smallAt = null;               // the point clicked, for things that move (the red box, the cloud)
  function placeSmall() {
    if (small.hidden || !view || !view.pickBox) return;
    let b = null;
    if (smallAt) { const s = view.proj(smallAt[0], smallAt[1]); if (s) b = { x: s[0], top: s[1] - 6 * view.dpr, bottom: s[1] + 6 * view.dpr }; }
    else b = view.pickBox(smallFor);
    if (!b) return;
    const w = small.offsetWidth, h = small.offsetHeight, sw = stage.clientWidth;
    let x = view.left + b.x / view.dpr;
    const y = view.top + b.top / view.dpr - 10;      // its bottom edge, just above the place
    x = Math.max(w / 2 + 8, Math.min(sw - w / 2 - 8, x));
    small.style.left = x + 'px'; small.style.top = y + 'px';
    return y - h - 8;                                // room left above it (negative: it does not fit)
  }
  function makeRoom() {                              // no room above the place: the map glides down
    const room = placeSmall();
    if (room < 0) box.dispatchEvent(new CustomEvent('regmap:nudge', { detail: { dx: 0, dy: -room + 6 } }));
  }
  box.addEventListener('regmap:view', (e) => { view = e.detail; placeSmall(); });
  box.addEventListener('discover:open', (e) => open(e.detail.id, e.detail.at));
  // Page Navigation's 'A cloud factory?' opens the pop-up of the 3D model on this page
  document.querySelectorAll('[data-open-thing]').forEach((a) => a.addEventListener('click', () => setTimeout(() => open(a.dataset.openThing), 60)));

  function found1(id) {
    if (!found.has(id)) { found.add(id); idle = 0; hintReady = false; if (byId[id].items) collect(byId[id]); }
    if (hinted === id) hinted = null;
  }
  function open(id, at) {
    const t = byId[id];
    if (!t) return;
    found1(id);
    if (t.big) openBig(); else openSmall(t, t.point ? (at || t.at) : null);
    update();
  }
  // archive items (from media/media.json): a picture (opens full size in a new tab) or a video, its caption,
  // and its credit, licence and source
  function renderItems(t, into) {
    const wrap = el('div', 'disc-items' + (t.items.length > 1 ? ' two' : ''));
    for (const src of t.items) {
      const m = MEDIA.find((q) => q.src === src) || {};
      const it = el('div', 'disc-item');
      if (src.startsWith('link:')) {
        // a page that could not be captured: only its text and link
      } else if (/\.webm$/.test(src)) {
        const v = el('video');
        Object.assign(v, { src, muted: true, loop: true, playsInline: true, controls: true, preload: 'metadata' });
        v.setAttribute('aria-label', m.alt || m.caption || 'Video');
        it.append(v);
        v.play().catch(() => {});
      } else {
        const a = el('a', 'disc-small-img');
        const article = m.type === 'article' && /^https?:\/\//.test(m.source || '');   // an article: the screen grab opens it
        Object.assign(a, { href: article ? m.source : src, target: '_blank', rel: 'noopener', title: article ? 'Open the article (new tab)' : 'Open the full image (new tab)' });
        const img = el('img'); img.src = src; img.alt = m.alt || m.caption || '';
        a.append(img);
        it.append(a);
      }
      if (m.headline) it.append(el('p', 'hl', m.headline));
      if (m.caption) it.append(el('p', '', m.caption));
      const cr = el('p', 'cr', [m.kind, /credit to come/i.test(m.credit || '') ? '' : (m.credit || m.outlet), m.date].filter(Boolean).join(' · '));
      if (m.licence) {
        const lic = /^https?:\/\//.test(m.licence_url || '') ? Object.assign(el('a', '', m.licence), { href: m.licence_url, target: '_blank', rel: 'noopener' }) : m.licence;
        cr.append(cr.textContent ? ' · ' : '', lic);
      }
      if (m.changes) cr.append(cr.textContent ? ' · ' : '', m.changes);
      if (/^https?:\/\//.test(m.source || '')) cr.append(cr.textContent ? ' · ' : '', Object.assign(el('a', '', 'source'), { href: m.source, target: '_blank', rel: 'noopener' }));
      if (cr.textContent) it.append(cr);
      if ((m.type === 'article' || m.type === 'link') && /^https?:\/\//.test(m.source || '')) {
        const p = el('p'); p.append(Object.assign(el('a', 'disc-source', 'Read the article (opens in a new tab)'), { href: m.source, target: '_blank', rel: 'noopener' }));
        it.append(p);
      }
      wrap.append(it);
    }
    into.append(wrap);
    return wrap;
  }
  function openSmall(t, at) {
    smallBody.replaceChildren();
    smallBody.append(el('p', 'disc-small-head', 'Archive'));
    const wrap = renderItems(t, smallBody);
    small.classList.toggle('two', t.items.length > 1);
    small.setAttribute('aria-label', t.title);
    smallFor = t.id; smallAt = at;
    small.hidden = false;
    wrap.querySelectorAll('img, video').forEach((m) => m.addEventListener(m.tagName === 'IMG' ? 'load' : 'loadedmetadata', makeRoom));
    makeRoom();
  }
  function closeSmall() { small.hidden = true; smallFor = null; smallAt = null; smallBody.querySelectorAll('video').forEach((v) => v.pause()); smallBody.replaceChildren(); showFinale(); }
  smallClose.addEventListener('click', closeSmall);

  function openBig() {
    popText.replaceChildren(document.getElementById('cloud-factory-text').content.cloneNode(true));
    popMedia.replaceChildren();
    const v = el('video');
    // as on the former A · II page: muted, looping, starting by itself (set as attributes too, which browsers
    // check before they let a video start on its own)
    v.muted = true; v.defaultMuted = true; v.loop = true; v.playsInline = true; v.autoplay = true; v.preload = 'auto';
    for (const at of ['muted', 'loop', 'playsinline', 'autoplay']) v.setAttribute(at, '');
    v.poster = 'media/a2-cloud-animation-schwarze-pumpe-poster.jpg';
    v.src = 'media/a2-cloud-animation-schwarze-pumpe.webm';
    v.title = 'Click to pause or play';
    v.setAttribute('aria-label', 'Animation of the Schwarze Pumpe power station: clouds rise from its two cooling towers above the plant.');
    v.addEventListener('click', () => (v.paused ? v.play() : v.pause()));
    popMedia.append(v, el('p', 'label sp-pop-credit', '3D animation, interpretive: Anna-Lena Mueller, Blender. Ground: satellite image (source and rights to check). Click to pause.'));
    pop.hidden = false;
    page.classList.add('pop-open');
    const start = () => v.play().catch(() => { v.controls = true; });   // if the browser still refuses: its play button
    start();
    v.addEventListener('canplay', () => { if (v.paused) start(); }, { once: true });
  }
  function closeBig() {
    pop.hidden = true;
    page.classList.remove('pop-open');
    popMedia.querySelectorAll('video').forEach((v) => v.pause());
    popMedia.replaceChildren();
    showFinale();
  }
  pop.querySelector('.sp-pop-close').addEventListener('click', closeBig);
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (!pop.hidden) closeBig(); else if (!small.hidden) closeSmall();
  });
  new MutationObserver(() => { if (page.hidden) { closeBig(); closeSmall(); } }).observe(page, { attributes: true, attributeFilter: ['hidden'] });

  // the Archive: everything found so far, opened with the Archive button below the text box (on A · I and on
  // A · III, the radar map); a click outside it closes it
  const ARCH = [...document.querySelectorAll('.arch-btn')].map((btn) => {
    const box = document.getElementById(btn.getAttribute('aria-controls'));
    return { btn, box, body: box.querySelector('.archive-body'), page: box.closest('.page') };
  });
  const collected = [];
  let archAt = 0;
  function collect(t) {
    collected.push(t);
    archAt = collected.length - 1;
    ARCH.forEach((A) => { if (!A.box.hidden) fillArchive(A); A.btn.classList.remove('new'); void A.btn.offsetWidth; A.btn.classList.add('new'); });   // a short flash: something new
  }
  function fillArchive(A) {
    const many = collected.length > 1;
    A.box.querySelector('.archive-prev').hidden = !many;
    A.box.querySelector('.archive-next').hidden = !many;
    A.box.querySelector('.archive-n').textContent = many ? `${archAt + 1} of ${collected.length}` : '';
    A.body.querySelectorAll('video').forEach((v) => v.pause());
    A.body.replaceChildren();
    if (!collected.length) { A.body.append(el('p', 'archive-empty', 'Nothing found yet. Point at things on the Narrative Map: what glows white can be opened.')); return; }
    renderItems(collected[archAt], A.body);
  }
  function setArchive(A, open) { A.box.hidden = !open; A.btn.setAttribute('aria-expanded', String(open)); if (open) fillArchive(A); else A.body.querySelectorAll('video').forEach((v) => v.pause()); }
  for (const A of ARCH) {
    A.box.querySelector('.archive-prev').addEventListener('click', () => { archAt = (archAt - 1 + collected.length) % collected.length; fillArchive(A); });
    A.box.querySelector('.archive-next').addEventListener('click', () => { archAt = (archAt + 1) % collected.length; fillArchive(A); });
    A.btn.addEventListener('click', () => setArchive(A, A.box.hidden));
    new MutationObserver(() => { if (A.page.hidden) setArchive(A, false); }).observe(A.page, { attributes: true, attributeFilter: ['hidden'] });
  }
  document.addEventListener('pointerdown', (e) => { for (const A of ARCH) if (!A.box.hidden && !A.box.contains(e.target) && !A.btn.contains(e.target)) setArchive(A, false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && pop.hidden && small.hidden) ARCH.forEach((A) => { if (!A.box.hidden) setArchive(A, false); }); });

  // The end: once everything has been found (and the last pop-up is closed), a text box with the A · III text
  // (Weather Machines) appears at the top left of the map, and a large cloud (cut out of the Sentinel-2 square of
  // 2 September 2015) bounces slowly around the map, glowing pink. A click on the cloud opens the radar map (A · III).
  // The end: the Weather Machines text (in place of the Schwarze Pumpe text) and a sky full of small clouds cut
  // out of the Sentinel-2 squares, around the text. One cloud is grey and a little larger: pointed at, it glows
  // pink and asks 'Am I geological?'; a click opens Geology and weather modification (the radar map). Leaving
  // the page clears the end; a click on the full bar (100% found) brings it back.
  let finale = null;
  const CLOUDS = ['images/region-map/cloud-2016-09-16.png', 'images/region-map/big-cloud-2015-09-02.png'];
  function showFinale() {
    if (found.size < THINGS.length || !pop.hidden || !small.hidden) return;
    if (finale) { hideFinale(); }
    page.classList.add('finale-on');
    const txt = el('div', 'text finale-text');
    txt.append(document.getElementById('weather-machines-text').content.cloneNode(true));
    const sky = el('div', 'finale-sky');
    stage.append(sky, txt);
    finale = { txt, sky };
    // places for the clouds, around the text box and not on top of each other
    const sw = stage.clientWidth, sh = stage.clientHeight, tr = txt.getBoundingClientRect(), sr = stage.getBoundingClientRect();
    const keep = { x0: tr.left - sr.left - 20, y0: tr.top - sr.top - 20, x1: tr.right - sr.left + 20, y1: tr.bottom - sr.top + 20 };
    const placed = [];
    const free = (x, y, w, h) => !(x < keep.x1 && x + w > keep.x0 && y < keep.y1 && y + h > keep.y0)
      && placed.every((p) => x + w < p.x || x > p.x + p.w || y + h < p.y || y > p.y + p.h);
    const tryPlace = (w, h) => {
      for (let i = 0; i < 400; i++) {
        const x = 8 + Math.random() * (sw - w - 16), y = 8 + Math.random() * (sh - h - 70);
        if (free(x, y, w, h)) { placed.push({ x, y, w, h }); return { x, y }; }
      }
      return null;
    };
    // the grey cloud first, so that it always finds a place
    const gw = 120, gh = 210, gp = tryPlace(gw, gh) || { x: sw * 0.6, y: sh * 0.4 };
    for (let i = 0; i < 46; i++) {
      const big = Math.random() < 0.35, w = big ? 90 + Math.random() * 70 : 50 + Math.random() * 50, h = big ? w * 0.48 : w * 0.93;
      const p = tryPlace(w, h);
      if (!p) continue;
      const c = el('img', 'finale-small');
      c.src = big ? CLOUDS[1] : CLOUDS[0]; c.alt = '';
      Object.assign(c.style, { left: p.x + 'px', top: p.y + 'px', width: w + 'px', animationDelay: `${(Math.random() * 6).toFixed(2)}s, ${(Math.random() * 1.2).toFixed(2)}s` });
      sky.append(c);
    }
    const grey = el('img', 'finale-grey');
    grey.src = 'images/region-map/rain-cloud-2016-07-28.png';
    grey.alt = 'A grey cloud asking: Am I geological? Click it to open Geology and weather modification.';
    grey.setAttribute('role', 'button'); grey.tabIndex = 0;
    Object.assign(grey.style, { left: gp.x + 'px', top: gp.y + 'px', width: gw + 'px' });
    const tip = el('span', 'finale-tip', 'Am I geological?');
    Object.assign(tip.style, { left: (gp.x + gw / 2) + 'px', top: gp.y + 'px' });
    sky.append(grey, tip);
    // only the cloud itself counts, not the see-through space around it
    let alpha = null;
    grey.addEventListener('load', () => {
      const c = document.createElement('canvas'); c.width = grey.naturalWidth; c.height = grey.naturalHeight;
      const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(grey, 0, 0);
      alpha = g.getImageData(0, 0, c.width, c.height).data;
    });
    const onCloud = (e) => {
      if (!alpha) return true;
      const r = grey.getBoundingClientRect();
      const x = Math.floor((e.clientX - r.left) / r.width * grey.naturalWidth), y = Math.floor((e.clientY - r.top) / r.height * grey.naturalHeight);
      return alpha[(y * grey.naturalWidth + x) * 4 + 3] > 50;
    };
    const over = (on) => { grey.classList.toggle('over', on); tip.classList.toggle('show', on); };
    grey.addEventListener('pointermove', (e) => over(onCloud(e)));
    grey.addEventListener('pointerleave', () => over(false));
    grey.addEventListener('focus', () => over(true));
    grey.addEventListener('blur', () => over(false));
    const go = () => {
      grey.classList.add('reveal'); tip.classList.remove('show');
      setTimeout(() => { if (typeof showId === 'function') showId('a3'); else location.hash = '#a3'; }, 700);
    };
    grey.addEventListener('click', (e) => { if (onCloud(e)) go(); });
    grey.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
  }
  function hideFinale() {
    if (!finale) return;
    finale.txt.remove(); finale.sky.remove(); finale = null;
    page.classList.remove('finale-on');
  }
  new MutationObserver(() => { if (page.hidden) hideFinale(); }).observe(page, { attributes: true, attributeFilter: ['hidden'] });

  // the bar and the hint
  function update() {
    const pct = Math.round(found.size / THINGS.length * 100);
    bar.classList.toggle('hint', hintReady);
    bar.classList.toggle('done', found.size >= THINGS.length);
    fillEl.style.width = (hintReady ? 100 : pct) + '%';
    labelEl.textContent = hintReady ? 'HINT!' : `${pct}% found`;
    bar.setAttribute('aria-label', hintReady ? 'Hint: show something not yet found' : `${pct}% found`);
    box.dispatchEvent(new CustomEvent('discover:state', { detail: { hinted, found: [...found] } }));
  }
  bar.addEventListener('click', () => {
    if (found.size >= THINGS.length) { if (!finale) showFinale(); return; }   // all found: the end again
    if (!hintReady) return;
    const left = THINGS.filter((t) => !found.has(t.id));
    if (!left.length) return;
    const t = left[Math.floor(Math.random() * left.length)];
    hinted = t.id; hintReady = false; idle = 0;
    if (t.at) box.dispatchEvent(new CustomEvent('regmap:goto', { detail: { x: t.at[0], y: t.at[1], dist: t.dist || Math.min(view ? view.dist : 45, 45) } }));   // (the puddle: the map flies there itself)
    update();
  });
  setInterval(() => {
    if (page.hidden || !pop.hidden || hintReady || found.size >= THINGS.length) return;
    idle += 1;
    if (idle >= HINT_AFTER) { hintReady = true; update(); }
  }, 1000);
  update();
})();
