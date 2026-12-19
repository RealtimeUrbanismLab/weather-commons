// Geology and weather modification (A · III): Anna-Lena Mueller's Blender model of Kraftwerk Schwarze Pumpe
// stands on the radar map in place of the white cross. The radar map is drawn flat and then turned and leant back
// as a whole with CSS (perspective 1100 px, rotateX(tilt) rotateZ(turn), around the middle of the map). This
// draws the model on a see-through canvas over it, with a three.js camera that copies that projection, so the
// model stands upright on the map at any turn and tilt. radar-map.js sends the plant's place and the view after
// every redraw.
// Size: at the radar map's scale the real plant would be under a pixel, so the model is drawn at a readable
// size (about 50 px across), and at true size once the map is zoomed in that far. Interpretive.

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const box = document.getElementById('rmap');
if (box) {
  const stage = box.querySelector('.rmap-stage');
  const D = 1100;                         // px: the CSS perspective of the map
  const S_KM = 0.00175;                   // km per Blender unit
  const MID = { x: 6.39, z: -47.84 };     // the middle between the towers, in the model's own units
  const FOOT = 50;                        // px: the model's width on screen when the map is zoomed out

  const cv = document.createElement('canvas');
  cv.className = 'rmap-model3d';
  cv.setAttribute('aria-hidden', 'true');
  stage.appendChild(cv);
  let renderer = null;
  try { renderer = new THREE.WebGLRenderer({ canvas: cv, alpha: true, antialias: true }); } catch (e) { /* no WebGL: the cross stays */ }

  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x4a5456, 1.7));
  const sun = new THREE.DirectionalLight(0xffffff, 2.2);
  sun.position.set(0.6, -1, 1.2);
  scene.add(sun);
  const camera = new THREE.PerspectiveCamera(30, 1, 1, 10000);
  const tiltTurn = new THREE.Group();     // the map's turn and tilt
  tiltTurn.matrixAutoUpdate = false;
  const place = new THREE.Group();        // the plant's place and size on the flat map
  place.matrixAutoUpdate = false;
  tiltTurn.add(place);
  scene.add(tiltTurn);
  let model = null, view = null;

  if (renderer) {
    new GLTFLoader().load('models/schwarze-pumpe.glb', (gltf) => {
      model = gltf.scene;
      const drop = [];
      model.traverse((o) => { if (/EXPORT_GOOGLE_SAT_WM|smoke/i.test(o.name)) drop.push(o); });   // no ground plane
      drop.forEach((o) => o.removeFromParent());
      // the model's own axes: +x east, +y up, +z south -> on the map plane: x east, y north, z towards the viewer
      const inner = new THREE.Group();
      inner.add(model);
      model.position.set(-MID.x, 0, -MID.z);
      inner.rotation.x = Math.PI / 2;
      place.add(inner);
      box.dispatchEvent(new CustomEvent('rmap:model-ready'));
      if (view) render(view);
    }, undefined, () => { /* the cross stays */ });
  }

  function render(d) {
    view = d;
    if (!renderer || !model) return;
    cv.style.left = d.left + 'px'; cv.style.top = d.top + 'px';
    cv.style.width = d.cssW + 'px'; cv.style.height = d.cssH + 'px';
    const pr = Math.min(2, devicePixelRatio || 1);
    if (cv.width !== Math.round(d.cssW * pr) || cv.height !== Math.round(d.cssH * pr)) { renderer.setPixelRatio(pr); renderer.setSize(d.cssW, d.cssH, false); }
    // the camera of a CSS perspective: D px in front of the middle of the map, seeing exactly its height there
    camera.aspect = d.cssW / d.cssH;
    camera.fov = 2 * Math.atan(d.cssH / 2 / D) * 180 / Math.PI;
    camera.position.set(0, 0, D); camera.lookAt(0, 0, 0);
    camera.near = 1; camera.far = D * 4;
    camera.updateProjectionMatrix();
    // CSS turns first (rotateZ, clockwise on screen) and then leans back (rotateX); three.js has y up, so both
    // angles change sign
    const rz = new THREE.Matrix4().makeRotationZ(-d.turn * Math.PI / 180);
    const rx = new THREE.Matrix4().makeRotationX(-d.tilt * Math.PI / 180);
    tiltTurn.matrix.copy(rx.multiply(rz));
    // the plant on the flat map, in px from the middle (y up), at a readable size or true size if larger
    const kTrue = S_KM * d.pxPerKm, k = Math.max(kTrue, FOOT / 190);
    place.matrix.compose(new THREE.Vector3(d.plantX - d.cssW / 2, -(d.plantY - d.cssH / 2), 0), new THREE.Quaternion(), new THREE.Vector3(k, k, k));
    scene.updateMatrixWorld(true);
    renderer.render(scene, camera);
  }
  box.addEventListener('rmap:view', (e) => render(e.detail));
}
