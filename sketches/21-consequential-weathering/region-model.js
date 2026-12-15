// A · I: Anna-Lena Mueller's Blender model of Kraftwerk Schwarze Pumpe (models/schwarze-pumpe.glb), standing
// on the map once you zoom in close. It is drawn with three.js on a see-through canvas over the map, with a
// camera that copies the map's (region-map.js sends it with every redraw), so it turns and tilts with the map.
// A click on the model opens the A · II text and animation (discover.js makes the pop-up).
//
// Placement (interpretive, by eye): the model's ground plane is left out; its two towers are centred on the red
// box in Anna-Lena's time-lapse (map km 75.035 east, 74.92 south), and 1 Blender unit is taken as 1.75 m, which
// makes the main building as wide as on the Sentinel-2 picture (about 330 m) and the towers about 140 m tall.
// In the file, +x is east, +y up and +z south (Blender's x east, y north, z up, exported y-up).

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const box = document.getElementById('regmap');
if (box) {
  const stage = box.querySelector('.rmap-stage');
  const base = box.querySelector('.rmap-base');
  const SHOW = 6, FULL = 4;               // km from the camera: the model fades in between these distances
  const S = 0.00175;                      // km per Blender unit
  const K_MAX = 20;                       // the found model is drawn at most this many times its true size
  const AT = { x: 75.035, y: 74.92 };     // map km: the middle between the towers
  const MID = { x: 6.39, z: -47.84 };     // the same point in the model's own units

  const cv = document.createElement('canvas');
  cv.className = 'rmap-model';
  cv.setAttribute('aria-hidden', 'true');
  stage.appendChild(cv);
  let renderer = null;
  try { renderer = new THREE.WebGLRenderer({ canvas: cv, alpha: true, antialias: true }); } catch (e) { /* no WebGL: the map works without the model */ }

  // the scene, in three.js's own axes: x east, y north, z up (map km, with the map's y turned round)
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x4a5456, 1.7));
  const sun = new THREE.DirectionalLight(0xffffff, 2.2);
  sun.position.set(0.6, -1, 1.2);         // from the south-east and high, as at the satellite's late-morning pass
  scene.add(sun);
  const camera = new THREE.PerspectiveCamera(32, 1, 0.01, 1000);
  const group = new THREE.Group();
  group.matrixAutoUpdate = false;
  group.matrix.set(
    S, 0, 0, AT.x - MID.x * S,
    0, 0, -S, -AT.y + MID.z * S,
    0, S, 0, 0,
    0, 0, 0, 1);
  scene.add(group);
  let model = null, view = null, shown = 0, permanent = false;
  const BASE = group.matrix.clone();
  // once found, the model stays on the map at any distance: further out it is drawn larger (as at 4 km), so
  // that it can still be seen; and tiny dark particles stream from the two cooling towers and drift east.
  // The towers' tops in the model's own units (Blender markers Empty and Empty.001); the drift is interpretive.
  const TOPS = [[-37.47, 79.87, -47.96], [50.39, 79.87, -47.96]];
  const NP = 900, ppos = new Float32Array(NP * 3), page = box.closest('.page');
  const pvel = new Float32Array(NP * 3), plife = new Float32Array(NP);
  const pgeo = new THREE.BufferGeometry();
  pgeo.setAttribute('position', new THREE.BufferAttribute(ppos, 3));
  const points = new THREE.Points(pgeo, new THREE.PointsMaterial({ color: 0x1b1b1b, size: 2, sizeAttenuation: false, transparent: true, opacity: 0.85, depthWrite: false }));
  points.visible = false; points.frustumCulled = false;
  group.add(points);
  function spawn(i) {
    const t = TOPS[i % 2];
    ppos[i * 3] = t[0] + (Math.random() - 0.5) * 18; ppos[i * 3 + 1] = t[1] + Math.random() * 4; ppos[i * 3 + 2] = t[2] + (Math.random() - 0.5) * 18;
    pvel[i * 3] = 30 + Math.random() * 25;            // east
    pvel[i * 3 + 1] = 10 + Math.random() * 12;        // up, slowing as it goes
    pvel[i * 3 + 2] = (Math.random() - 0.5) * 14;     // spreading north and south
    plife[i] = Math.random() * 14;
  }
  for (let i = 0; i < NP; i++) spawn(i);
  function stepParticles(dt) {
    for (let i = 0; i < NP; i++) {
      plife[i] += dt;
      if (plife[i] > 14) { spawn(i); plife[i] = 0; continue; }
      ppos[i * 3] += pvel[i * 3] * dt; ppos[i * 3 + 1] += pvel[i * 3 + 1] * dt * Math.max(0.1, 1 - plife[i] / 6); ppos[i * 3 + 2] += pvel[i * 3 + 2] * dt;
    }
    pgeo.attributes.position.needsUpdate = true;
  }
  function placeModel(dist) {      // the model's size: true when close, larger further out once it stays
    // at most about 20 times its true size (about 6.5 km across on the map's scale, as Anna-Lena chose):
    // zoomed out further, it gets smaller with the map
    const k = permanent ? Math.min(K_MAX, Math.max(1, dist / FULL)) : 1;
    const c = new THREE.Vector3(AT.x, -AT.y, 0);
    group.matrix.copy(new THREE.Matrix4().makeTranslation(c.x, c.y, 0).multiply(new THREE.Matrix4().makeScale(k, k, k)).multiply(new THREE.Matrix4().makeTranslation(-c.x, -c.y, 0)).multiply(BASE));
    group.matrixWorldNeedsUpdate = true;
    group.updateMatrixWorld(true);
  }
  let last = 0;
  function tick(now) {             // while the model stays and its page is open: particles move, and it is redrawn
    const dt = Math.min(0.1, (now - last) / 1000 || 0); last = now;
    if (permanent && view && !page.hidden) { stepParticles(dt); render(view); }
    requestAnimationFrame(tick);
  }

  new GLTFLoader().load('models/schwarze-pumpe.glb', (gltf) => {
    model = gltf.scene;
    const drop = [];
    model.traverse((o) => { if (/EXPORT_GOOGLE_SAT_WM|smoke/i.test(o.name)) drop.push(o); });   // the ground plane, and the smoke picture
    drop.forEach((o) => o.removeFromParent());
    group.add(model);
    group.updateMatrixWorld(true);
    if (view) render(view);
  }, undefined, () => { /* the map works without the model */ });

  function render(d) {
    view = d;
    if (!renderer) return;
    shown = permanent ? 1 : Math.max(0, Math.min(1, (SHOW - d.dist) / (SHOW - FULL)));
    placeModel(d.dist);
    cv.style.opacity = String(shown);
    if (!shown || !model) return;
    cv.style.left = d.left + 'px'; cv.style.top = d.top + 'px';
    cv.style.width = d.cssW + 'px'; cv.style.height = d.cssH + 'px';
    if (cv.width !== d.W || cv.height !== d.H) { renderer.setPixelRatio(1); renderer.setSize(d.W, d.H, false); }
    const { eye, u, f } = d.B;
    camera.aspect = d.W / d.H;
    camera.near = d.dist * 0.01; camera.far = d.dist * 20;
    camera.position.set(eye[0], -eye[1], eye[2]);
    camera.up.set(u[0], -u[1], u[2]);
    camera.lookAt(eye[0] + f[0], -(eye[1] + f[1]), eye[2] + f[2]);
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  }
  const ray = new THREE.Raycaster();
  function hit(x, y) {                     // x, y in canvas pixels
    if (!model || shown < 0.3 || !view) return false;
    ray.setFromCamera(new THREE.Vector2(x / view.W * 2 - 1, -(y / view.H * 2 - 1)), camera);
    return ray.intersectObject(model, true).length > 0;
  }

  box.addEventListener('regmap:view', (e) => render(e.detail));
  box.addEventListener('regmap:hover', (e) => { const h = hit(e.detail.x, e.detail.y); cv.classList.toggle('over', h); base.classList.toggle('over-model', h); });
  box.addEventListener('regmap:click', (e) => { if (hit(e.detail.x, e.detail.y)) box.dispatchEvent(new CustomEvent('discover:open', { detail: { id: 'model' } })); });

  // the glow (always faint; flashing while it is the hint) and the click both belong to discover.js
  box.addEventListener('discover:state', (e) => {
    cv.classList.toggle('hinted', e.detail.hinted === 'model');
    if (!permanent && (e.detail.found || []).includes('model')) {      // found: it stays, and the particles begin
      permanent = true; points.visible = true;
      if (view) render(view);
      requestAnimationFrame(tick);
    }
  });
}
