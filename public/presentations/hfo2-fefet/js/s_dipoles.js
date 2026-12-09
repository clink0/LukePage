import { THREE, C, BG, INK, gloss, sphereGeo, makeArrow, ease, backOut, clamp } from './common.js';
import { Line2 } from 'three/addons/lines/Line2.js';
import { LineGeometry } from 'three/addons/lines/LineGeometry.js';

// Dipoles -> bulk polarization. Field lines are integrated from the actual point charges.
export default function (ctx) {
  const dip = new THREE.Group(), S = { group: dip };
  const matPos = gloss(C.pos), matNeg = gloss(C.neg);
  const matGhostP = new THREE.MeshStandardMaterial({ color: C.pos, transparent: true, opacity: .13, depthWrite: false });
  const matGhostN = new THREE.MeshStandardMaterial({ color: C.neg, transparent: true, opacity: .13, depthWrite: false });
  const coneGeo = new THREE.ConeGeometry(.5, 1.6, 12), coneMat = new THREE.MeshBasicMaterial({ color: INK });
  const CONFIGS = {
    A: { nx: 1, ny: 1, nz: 1, sx: 0, sy: 0, sz: 0, d: 1.1, r: .17, R: 4.6, h: .035, cone: .07 },
    B: { nx: 3, ny: 3, nz: 1, sx: 1.7, sy: 1.0, sz: 0, d: .5, r: .115, R: 4.8, h: .03, cone: .055 },
    C: { nx: 7, ny: 4, nz: 3, sx: .62, sy: .56, sz: .62, d: .28, r: .075, R: 5.0, h: .03, cone: .05 },
  };
  const D = { key: null, dipoles: [], meshes: [], lines: [], cones: [], surfaceMode: false, born: 0, lineBorn: 0 };
  const now = () => ctx.clock.elapsedTime;

  function build(key) {
    for (const m of D.meshes) dip.remove(m);
    D.key = key; D.dipoles = []; D.meshes = []; D.born = now();
    const c = CONFIGS[key];
    for (let ix = 0; ix < c.nx; ix++) for (let iy = 0; iy < c.ny; iy++) for (let iz = 0; iz < c.nz; iz++) {
      const p = new THREE.Vector3((ix - (c.nx - 1) / 2) * c.sx, (iy - (c.ny - 1) / 2) * c.sy, (iz - (c.nz - 1) / 2) * c.sz);
      const i = D.dipoles.length; D.dipoles.push({ p, s: 1, ix, iy, iz });
      for (const sign of [1, -1]) {
        const m = new THREE.Mesh(sphereGeo, sign > 0 ? matPos : matNeg); m.castShadow = true;
        m.userData = { dip: i, sign, delay: ix * .05 + iy * .07 + iz * .03, g: 1, surface: (sign > 0 && iy === c.ny - 1) || (sign < 0 && iy === 0) };
        dip.add(m); D.meshes.push(m);
      }
    }
    place(); buildLines();
  }
  function place() {
    const c = CONFIGS[D.key];
    for (const m of D.meshes) { const d = D.dipoles[m.userData.dip]; m.position.copy(d.p); m.position.y += m.userData.sign * d.s * c.d / 2; }
  }
  const _e = new THREE.Vector3(), _m = new THREE.Vector3();
  function fieldAt(p, ch, out) {
    let ex = 0, ey = 0, ez = 0;
    for (let i = 0; i < ch.length; i++) { const c = ch[i], dx = p.x - c.x, dy = p.y - c.y, dz = p.z - c.z, r2 = dx * dx + dy * dy + dz * dz + 1e-7, k = c.q / (r2 * Math.sqrt(r2)); ex += dx * k; ey += dy * k; ez += dz * k; }
    return out.set(ex, ey, ez);
  }
  function trace(seed, dir, ch, c) {
    const pts = [seed.clone()], p = seed.clone(); let end = 'max';
    for (let i = 0; i < 1100; i++) {
      if (fieldAt(p, ch, _e).lengthSq() < 1e-12) break;
      _m.copy(p).addScaledVector(_e.normalize(), dir * c.h / 2);
      fieldAt(_m, ch, _e).normalize(); p.addScaledVector(_e, dir * c.h); pts.push(p.clone());
      if (p.length() > c.R) { end = 'escape'; break; }
      let hit = false;
      for (const q of ch) if (q.q * dir < 0) { const dx = p.x - q.x, dy = p.y - q.y, dz = p.z - q.z; if (dx * dx + dy * dy + dz * dz < c.r * c.r * .8) { hit = true; break; } }
      if (hit) { end = 'hit'; break; }
    }
    if (dir < 0) pts.reverse();
    return { pts, end };
  }
  function dirs(thetas, phis) {
    const out = [];
    for (const t of thetas) for (const f of phis) { const tr = t * Math.PI / 180, fr = f * Math.PI / 180; out.push(new THREE.Vector3(Math.sin(tr) * Math.cos(fr), Math.cos(tr), Math.sin(tr) * Math.sin(fr))); }
    return out;
  }
  function buildLines() {
    for (const l of D.lines) { dip.remove(l); l.geometry.dispose(); }
    for (const k of D.cones) dip.remove(k.mesh);
    D.lines = []; D.cones = []; D.lineBorn = now();
    const c = CONFIGS[D.key], ch = D.meshes.map(m => ({ x: m.position.x, y: m.position.y, z: m.position.z, q: m.userData.sign })), results = [];
    const from = (m, ds) => { for (const d of ds) { const sgn = m.userData.sign, r = trace(m.position.clone().addScaledVector(d, c.r * 1.05), sgn, ch, c); if (sgn > 0 || r.end === 'escape') results.push(r); } };
    if (D.key === 'A') {
      for (const m of D.meshes) { const up = m.position.y > 0; from(m, dirs([25, 55, 85, 115, 148].map(t => up ? t : 180 - t), [0, 90, 180, 270])); }
    } else if (D.key === 'B') {
      for (const m of D.meshes) from(m, dirs([28, 62, 96, 130, 158], [0, 180]));
    } else {
      const mid = (c.nz - 1) / 2;
      for (const m of D.meshes) {
        const d = D.dipoles[m.userData.dip];
        if (d.s < 0) { from(m, dirs([40, 90, 140], [0, 90, 180, 270])); continue; }
        const side = [d.iz < mid ? 270 : 90];
        if (d.iy === c.ny - 1 && m.userData.sign > 0) from(m, d.iz === mid ? dirs([28, 58], [0, 180]).concat(dirs([0], [0])) : dirs([40], side));
        if (d.iy === 0 && m.userData.sign < 0) from(m, d.iz === mid ? dirs([152, 122], [0, 180]).concat(dirs([180], [0])) : dirs([140], side));
      }
      for (let ix = 0; ix < c.nx - 1; ix++) {          // lines threading the interior
        const s = new THREE.Vector3((ix - (c.nx - 2) / 2) * c.sx, 0, 0), a = trace(s, -1, ch, c), b = trace(s, 1, ch, c);
        results.push({ pts: a.pts.concat(b.pts.slice(1)), end: 'thru' });
      }
    }
    const col = new THREE.Color();
    for (const r of results) {
      if (r.pts.length < 4) continue;
      const pos = [], cols = [], cum = [0]; let len = 0;
      for (let i = 0; i < r.pts.length; i++) {
        const p = r.pts[i]; pos.push(p.x, p.y, p.z);
        col.copy(INK).lerp(BG, THREE.MathUtils.smoothstep(p.length(), c.R * .62, c.R)); cols.push(col.r, col.g, col.b);
        if (i) { len += p.distanceTo(r.pts[i - 1]); cum.push(len); }
      }
      const g = new LineGeometry(); g.setPositions(pos); g.setColors(cols);
      const line = new Line2(g, ctx.lineMat); line.userData.total = r.pts.length - 1; dip.add(line); D.lines.push(line);
      const n = len < .5 ? 0 : clamp(Math.round(len / 2.8), 1, 3);
      for (let k = 0; k < n; k++) { const mesh = new THREE.Mesh(coneGeo, coneMat); dip.add(mesh); D.cones.push({ mesh, pts: r.pts, cum, len, phase: (k + .5) / n }); }
    }
  }

  // bound-charge sheets and bulk P arrow
  const cC = CONFIGS.C, yFace = (cC.ny - 1) / 2 * cC.sy + cC.d / 2, hwX = cC.nx * cC.sx / 2;
  const sheetGeo = new THREE.BoxGeometry(cC.nx * cC.sx + .2, .05, cC.nz * cC.sz + .2);
  const sheetTop = new THREE.Mesh(sheetGeo, new THREE.MeshBasicMaterial({ color: C.pos, transparent: true, opacity: 0, depthWrite: false }));
  const sheetBot = new THREE.Mesh(sheetGeo, new THREE.MeshBasicMaterial({ color: C.neg, transparent: true, opacity: 0, depthWrite: false }));
  sheetTop.position.y = yFace; sheetBot.position.y = -yFace; dip.add(sheetTop, sheetBot);
  const pArrow = makeArrow(yFace * 2, 0x151515, .05); pArrow.position.set(hwX + .8, -yFace, 0); dip.add(pArrow);
  const pSingle = makeArrow(.62, 0x151515, .032); dip.add(pSingle);
  const _l = new THREE.Vector3();
  ctx.addLabel(S, '<span style="color:#d9453d">+q</span>', 'serif', () => _l.set(.45, .55, 0), i => i === 0);
  ctx.addLabel(S, '<span style="color:#2f55d4">−q</span>', 'serif', () => _l.set(.45, -.55, 0), i => i === 0);
  ctx.addLabel(S, 'p', 'serif', () => _l.set(-.28, 0, 0), i => i === 0);
  ctx.addLabel(S, 'P', 'serif', () => _l.set(hwX + 1.12, 0, 0), i => i === 3);
  ctx.addLabel(S, '<span style="color:#d9453d">+ bound charge</span>', '', () => _l.set(-hwX - 1.1, yFace + .5, 0), i => i === 3);
  ctx.addLabel(S, '<span style="color:#2f55d4">− bound charge</span>', '', () => _l.set(-hwX - 1.1, -yFace - .5, 0), i => i === 3);

  const _up = new THREE.Vector3(0, 1, 0), _t = new THREE.Vector3(); let sheetOp = 0;
  S.update = (dt, t) => {
    const c = CONFIGS[D.key]; if (!c) return;
    for (const m of D.meshes) {
      const u = m.userData, ghost = D.surfaceMode && !u.surface;
      u.g = THREE.MathUtils.lerp(u.g, ghost ? .6 : 1, .08);
      m.scale.setScalar(Math.max(.0001, c.r * backOut((t - D.born - u.delay) / .45) * u.g));
      m.material = ghost ? (u.sign > 0 ? matGhostP : matGhostN) : (u.sign > 0 ? matPos : matNeg); m.castShadow = !ghost;
    }
    const prog = clamp((t - D.lineBorn - .25) / 1.1, 0, 1);
    for (const l of D.lines) l.geometry.instanceCount = Math.floor(l.userData.total * ease(prog));
    for (const k of D.cones) {
      const u = (k.phase + t * .2 / Math.max(k.len, 1)) % 1, s = u * k.len;
      let i = 1; while (i < k.cum.length - 1 && k.cum[i] < s) i++;
      const a = k.pts[i - 1], b = k.pts[i]; _t.copy(b).sub(a).normalize();
      k.mesh.position.copy(a); k.mesh.quaternion.setFromUnitVectors(_up, _t);
      const fade = 1 - THREE.MathUtils.smoothstep(a.length(), c.R * .6, c.R * .95), env = Math.min(1, Math.sin(u * Math.PI) * 4);
      k.mesh.scale.setScalar(Math.max(.0001, c.cone * fade * env * (prog >= 1 ? 1 : 0)));
    }
    sheetOp = D.surfaceMode ? THREE.MathUtils.lerp(sheetOp, .28, .06) : 0;
    sheetTop.material.opacity = sheetBot.material.opacity = sheetOp; pArrow.visible = D.surfaceMode;
    const s0 = D.dipoles[0]?.s ?? 1; pSingle.visible = S.i === 0; pSingle.rotation.z = s0 < 0 ? Math.PI : 0; pSingle.position.y = s0 < 0 ? .31 : -.31;
  };
  S.click = ray => {
    const hit = ray.intersectObjects(D.meshes)[0]; if (!hit) return;
    D.dipoles[hit.object.userData.dip].s *= -1; place(); buildLines(); D.lineBorn -= .25;
  };
  const set = (key, surf) => () => { if (D.key !== key) build(key); D.surfaceMode = surf; };
  const T = 'Electric Dipole Moments';
  S.beats = [
    { title: T, head: 'Pull a + and a − charge apart and you have a dipole.', sub: 'The field runs from + to −. Click the dipole to flip it.', cam: [0, .5, 10.5], tgt: [0, 0, 0], m: { aspect: .9 }, enter: set('A', false) },
    { title: T, head: 'Stack dipoles and their fields begin to merge.', sub: 'Click any dipole to flip it and watch the field re-route around it.', cam: [3.2, 1.6, 11], tgt: [0, 0, 0], enter: set('B', false) },
    { title: T, head: 'Fill a crystal with aligned dipoles and the little loops add up to one bulk field.', sub: 'Every sphere is one of the charges from the first frame. Inside the slab the net field points against the polarization: the depolarizing field.', cam: [5, 3, 10.5], tgt: [0, 0, 0], enter: set('C', false) },
    { title: T, head: 'Inside, every + has a − next door. Only the two faces stay charged.', sub: 'These sheets of bound charge are what a transistor channel will feel.', cam: [4.2, 2.2, 9.8], tgt: [0, 0, 0], enter: set('C', true) },
  ];
  return S;
}
