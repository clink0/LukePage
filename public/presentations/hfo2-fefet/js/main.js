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
// The scene is drawn off-centre so it sits beside the side panel (desktop) or above the text sheet (phone):
// offX/offY are that offset in pixels, fitK how much farther back the camera stands than its desktop framing.
let offX = 0, offY = 0, tgtX = 0, tgtY = 0, fitK = 1, lastStack = null;
// Phones held upright get a stacked layout: the 3D scene on top, captions and controls in a sheet below.
const stackMQ = matchMedia('(orientation:portrait) and (max-width:900px)');
let stack = stackMQ.matches; document.documentElement.classList.toggle('stack', stack);
// the side panel is drawn at 60% on small landscape screens (see index.html), so the scene shifts 60% as far
const compact = matchMedia('(max-width:900px),(max-height:520px)');
function applyShift() { camera.setViewOffset(innerWidth, innerHeight, offX, offY, innerWidth, innerHeight); }
function resize() {
  stack = stackMQ.matches; document.documentElement.classList.toggle('stack', stack);
  renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight;
  lineMat.resolution.set(innerWidth, innerHeight);
  if (beat >= 0) reframe(); else applyShift();
}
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
const panels = [], sheetEl = document.getElementById('sheet');
function makePanel(html) {
  const el = document.createElement('div'); el.className = 'panel hidden'; el.innerHTML = html;
  sheetEl.appendChild(el); panels.push(el);
  el.addEventListener('click', e => { if (e.target.tagName === 'BUTTON') e.target.blur(); });
  return el;
}

const clock = new THREE.Clock();
const ctx = { scene, camera, controls, renderer, lineMat, clock, addLabel, makePanel, stack: () => stack };
let cur = null;
const scenes = [sTitle, sMotivation, sDipoles, sHysteresis, sPhases, sAnneal, sNucleation, sSynapse, sImpact].map(f => {
  const S = f(ctx); S.i = 0; S.group.visible = false; scene.add(S.group); return S;
});
// on touch screens "click" reads as "tap", and keyboard shortcuts are dropped from the captions
const touch = matchMedia('(pointer:coarse)').matches;
const forTouch = s => touch ? s.replace(/\bClick\b/g, 'Tap').replace(/\bclick\b/g, 'tap').replace(/ or press <kbd>[^<]*<\/kbd>/g, '') : s;
if (touch) for (const p of panels) {      // panel text too, node by node so the buttons keep their listeners
  const w = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) w.currentNode.nodeValue = forTouch(w.currentNode.nodeValue);
}
const BEATS = []; const rail = document.getElementById('rail');
scenes.forEach((S, si) => {
  if (si) { const g = document.createElement('i'); g.className = 'gap'; rail.appendChild(g); }
  S.beats.forEach((b, i) => { const d = document.createElement('i'); const n = BEATS.length; d.onclick = () => go(n); d.title = b.title || 'Title';
    rail.appendChild(d); BEATS.push({ S, i, b, d }); });
});

const titleEl = document.getElementById('title'), capEl = document.getElementById('caption'), headEl = document.getElementById('head'),
  heroEl = document.getElementById('hero'), veil = document.getElementById('veil');
let beat = -1, camTween = null;

// Where the scene goes for a beat. On a phone it is fitted into the gap between the title and the sheet:
// far enough back that the width it was framed at on a 1440x900 desktop (minus the side panel) fits the
// screen width, and its height fits the gap. A beat can override this with b.m = { cam, tgt, aspect, fit }.
function frame(b) {
  const s = b.shift ?? (b.panel ? 215 : 0);
  if (!stack) return { x: s * (compact.matches ? .6 : 1), y: 0, k: 1 };
  const W = innerWidth, H = innerHeight, m = b.m || {};
  const top = b.hero ? 14 : headEl.getBoundingClientRect().bottom + 6;
  const bottom = sheetEl.getBoundingClientRect().top - 6;
  const A = m.aspect ?? (1440 - 2 * Math.abs(s)) / 900;
  const k = Math.max(A * H / W, H / Math.max(140, bottom - top)) / (m.fit ?? 1.1);
  return { x: 0, y: H / 2 - (top + bottom) / 2, k };
}
function beatCam(b, k) {
  const m = (stack && b.m) || {};
  const t1 = new THREE.Vector3(...(m.tgt ?? b.tgt)), p1 = new THREE.Vector3(...(m.cam ?? b.cam)).sub(t1).multiplyScalar(k).add(t1);
  fitK = k; controls.maxDistance = 26 * Math.max(1, k);
  return [p1, t1];
}
// After a resize or rotation: move the offset at once, and only re-aim the camera if the fit really changed,
// so resizing a desktop window does not undo the user's orbiting.
function reframe() {
  const { S, b } = BEATS[beat];
  if (stack !== lastStack) S.onLayout?.();
  const F = frame(b);
  tgtX = offX = F.x; tgtY = offY = F.y; applyShift();
  if (stack !== lastStack || Math.abs(F.k / fitK - 1) > .03) {
    const [p1, t1] = beatCam(b, F.k);
    camTween = { t: 0, p0: camera.position.clone(), t0: controls.target.clone(), p1, t1 };
  }
  lastStack = stack;
}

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
  for (const p of panels) p.classList.toggle('hidden', p !== b.panel);
  const setCaption = () => { capEl.children[0].textContent = forTouch(b.head || ''); capEl.children[1].innerHTML = forTouch(b.sub || ''); };
  if (stack) {            // the sheet grows with its text, so fill it now and measure it in frame()
    setCaption(); capEl.style.opacity = ''; sheetEl.scrollTop = 0;
    sheetEl.classList.remove('fresh'); void sheetEl.offsetWidth; sheetEl.classList.add('fresh');
  } else {
    capEl.style.opacity = 0;
    setTimeout(() => { if (beat !== n) return; setCaption(); capEl.style.opacity = ''; }, 240);
  }
  BEATS.forEach((x, j) => x.d.classList.toggle('on', j === n));
  document.getElementById('count').textContent = `${n + 1} / ${BEATS.length}`;
  document.documentElement.style.setProperty('--progress', `${((n + 1) / BEATS.length * 100).toFixed(1)}%`);
  const F = frame(b); tgtX = F.x; tgtY = F.y; lastStack = stack;
  const [p1, t1] = beatCam(b, F.k);
  if (sceneChange) { controls.target.copy(t1); camera.position.copy(p1).sub(t1).multiplyScalar(1.3).add(t1); offX = tgtX; offY = tgtY; applyShift(); }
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
// swipe the sheet sideways to change slides (sliders and buttons keep their own gestures)
let swipe = null;
sheetEl.addEventListener('touchstart', e => {
  const t = e.touches[0];
  swipe = e.touches.length === 1 && !e.target.closest('input,button') ? { x: t.clientX, y: t.clientY, at: performance.now() } : null;
}, { passive: true });
sheetEl.addEventListener('touchend', e => {
  if (!swipe) return; const t = e.changedTouches[0], dx = t.clientX - swipe.x, dy = t.clientY - swipe.y;
  if (Math.abs(dx) > 55 && Math.abs(dx) > 1.6 * Math.abs(dy) && performance.now() - swipe.at < 700) go(beat + (dx < 0 ? 1 : -1));
  swipe = null;
}, { passive: true });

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
  if (Math.abs(offX - tgtX) > .5 || Math.abs(offY - tgtY) > .5) { offX = lerp(offX, tgtX, .08); offY = lerp(offY, tgtY, .08); applyShift(); }
  controls.update();
  cur.update?.(dt, t);
  updateLabels(); renderer.render(scene, camera);
});
