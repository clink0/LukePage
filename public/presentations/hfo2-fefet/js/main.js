import { THREE, BG, ease, clamp, lerp } from './common.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import sTitle from './s_title.js';
import sMotivation from './s_motivation.js';
import sDipoles from './s_dipoles.js';
import sHysteresis from './s_hysteresis.js';
import sPhases from './s_phases.js';
import sAnneal from './s_anneal.js';
import sNucleation from './s_nucleation.js';
import sSynapse from './s_synapse.js';
import sImpact from './s_impact.js';

const canvas = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(); scene.background = BG;
const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true; controls.enablePan = false; controls.minDistance = 3; controls.maxDistance = 26;

scene.add(new THREE.HemisphereLight(0xffffff, 0xe8e2d8, 1.9));
const sun = new THREE.DirectionalLight(0xffffff, 2.0);
sun.position.set(4, 9, 6); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 8; sun.shadow.bias = -.0005;
Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 30 });
scene.add(sun);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.ShadowMaterial({ opacity: .10 }));
floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

const lineMat = new LineMaterial({ color: 0xffffff, vertexColors: true, linewidth: 1.7 });
let shift = 0, shiftTarget = 0;
function resize() {
  renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight;
  lineMat.resolution.set(innerWidth, innerHeight); applyShift();
}
// the side panel is drawn at 60% on small screens (see index.html), so the scene shifts 60% as far
const compact = matchMedia('(max-width:900px),(max-height:520px)');
function applyShift() { camera.setViewOffset(innerWidth, innerHeight, shift * (compact.matches ? .6 : 1), 0, innerWidth, innerHeight); }
addEventListener('resize', resize);

/* ---- labels projected from 3D ---- */
const labels = [], _v = new THREE.Vector3();
function addLabel(S, html, cls, getPos, vis) {
  const el = document.createElement('div'); el.className = 'lbl ' + (cls || ''); el.innerHTML = html;
  document.body.appendChild(el); labels.push({ S, el, getPos, vis }); return el;
}
function updateLabels() {
  for (const L of labels) {
    const show = L.S === cur && (!L.vis || L.vis(cur.i));
    if (!show) { L.el.style.opacity = 0; continue; }
    _v.copy(L.getPos()); L.S.group.localToWorld(_v); _v.project(camera);
    L.el.style.opacity = _v.z < 1 ? 1 : 0;
    L.el.style.transform = `translate(-50%,-50%) translate(${((_v.x * .5 + .5) * innerWidth).toFixed(1)}px,${((-_v.y * .5 + .5) * innerHeight).toFixed(1)}px)`;
  }
}
const panels = [];
function makePanel(html) {
  const el = document.createElement('div'); el.className = 'panel hidden'; el.innerHTML = html;
  document.body.appendChild(el); panels.push(el);
  el.addEventListener('click', e => { if (e.target.tagName === 'BUTTON') e.target.blur(); });
  return el;
}

const clock = new THREE.Clock();
const ctx = { scene, camera, controls, renderer, lineMat, clock, addLabel, makePanel };
let cur = null;
const scenes = [sTitle, sMotivation, sDipoles, sHysteresis, sPhases, sAnneal, sNucleation, sSynapse, sImpact].map(f => {
  const S = f(ctx); S.i = 0; S.group.visible = false; scene.add(S.group); return S;
});
const BEATS = []; const rail = document.getElementById('rail');
scenes.forEach((S, si) => {
  if (si) { const g = document.createElement('i'); g.className = 'gap'; rail.appendChild(g); }
  S.beats.forEach((b, i) => { const d = document.createElement('i'); const n = BEATS.length; d.onclick = () => go(n); d.title = b.title || 'Title';
    rail.appendChild(d); BEATS.push({ S, i, b, d }); });
});

const titleEl = document.getElementById('title'), capEl = document.getElementById('caption'), headEl = document.getElementById('head'),
  heroEl = document.getElementById('hero'), veil = document.getElementById('veil');
let beat = -1, camTween = null;
function go(n) {
  n = clamp(n, 0, BEATS.length - 1); if (n === beat) return;
  const { S, i, b, d } = BEATS[n]; const sceneChange = S !== cur;
  if (sceneChange) {
    if (cur) { cur.leave?.(); cur.group.visible = false; }
    cur = S; S.group.visible = true;
    veil.style.transition = 'none'; veil.style.opacity = 1; void veil.offsetWidth; veil.style.transition = 'opacity .7s'; veil.style.opacity = 0;
  }
  beat = n; S.i = i; b.enter?.();
  floor.position.y = b.floor ?? S.floorY ?? -2.9;
  headEl.classList.toggle('hidden', !!b.hero); heroEl.classList.toggle('hidden', !b.hero); capEl.classList.toggle('hidden', !!b.hero);
  controls.autoRotate = !!b.hero; controls.autoRotateSpeed = .7;
  titleEl.textContent = b.title || '';
  capEl.style.opacity = 0;
  setTimeout(() => { if (beat !== n) return; capEl.children[0].textContent = b.head || ''; capEl.children[1].innerHTML = b.sub || ''; capEl.style.opacity = ''; }, 240);
  for (const p of panels) p.classList.toggle('hidden', p !== b.panel);
  shiftTarget = b.shift ?? (b.panel ? 215 : 0);
  BEATS.forEach((x, j) => x.d.classList.toggle('on', j === n));
  document.getElementById('count').textContent = `${n + 1} / ${BEATS.length}`;
  const p1 = new THREE.Vector3(...b.cam), t1 = new THREE.Vector3(...b.tgt);
  if (sceneChange) { controls.target.copy(t1); camera.position.copy(p1).sub(t1).multiplyScalar(1.3).add(t1); shift = shiftTarget; applyShift(); }
  camTween = { t: 0, p0: camera.position.clone(), t0: controls.target.clone(), p1, t1 };
  try { history.replaceState(null, '', '#' + (n + 1)); } catch (e) { /* sandboxed frames may refuse */ }
}
addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT' && e.code.startsWith('Arrow')) return;
  if (e.code === 'Space' || e.code === 'ArrowRight' || e.code === 'PageDown') { e.preventDefault(); go(beat + (e.shiftKey ? -1 : 1)); }
  else if (e.code === 'ArrowLeft' || e.code === 'PageUp') { e.preventDefault(); go(beat - 1); }
  else if (e.code === 'Home') go(0);
  else cur?.key?.(e);
});
const ray = new THREE.Raycaster(), mouse = new THREE.Vector2(); let down = null;
canvas.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; camTween = null; });
canvas.addEventListener('pointerup', e => {
  if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return;
  mouse.set(e.clientX / innerWidth * 2 - 1, -e.clientY / innerHeight * 2 + 1); ray.setFromCamera(mouse, camera);
  cur?.click?.(ray);
});

document.getElementById('prevBtn').addEventListener('click', e => { e.currentTarget.blur(); go(beat - 1); });
document.getElementById('nextBtn').addEventListener('click', e => { e.currentTarget.blur(); go(beat + 1); });
document.getElementById('rotateOk').addEventListener('click', () => document.getElementById('rotate').classList.add('dismissed'));

resize();
const focusHint = document.getElementById('focusHint');
const syncFocus = () => { focusHint.style.display = document.hasFocus() ? 'none' : ''; };
addEventListener('focus', syncFocus); addEventListener('blur', syncFocus); syncFocus();
addEventListener('hashchange', () => go((parseInt(location.hash.slice(1)) || 1) - 1));
go(Math.max(0, (parseInt(location.hash.slice(1)) || 1) - 1));
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), .05), t = clock.elapsedTime;
  if (camTween) {
    camTween.t = Math.min(1, camTween.t + dt / 1.4); const k = ease(camTween.t);
    camera.position.lerpVectors(camTween.p0, camTween.p1, k); controls.target.lerpVectors(camTween.t0, camTween.t1, k);
    if (camTween.t >= 1) camTween = null;
  }
  if (Math.abs(shift - shiftTarget) > .5) { shift = lerp(shift, shiftTarget, .08); applyShift(); }
  controls.update();
  cur.update?.(dt, t);
  updateLabels(); renderer.render(scene, camera);
});
