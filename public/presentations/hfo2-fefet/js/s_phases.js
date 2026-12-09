import { THREE, C, CSS, std, gloss, sphereGeo, makeArrow, ease, clamp, lerp } from './common.js';

// The three HfO2 polymorphs as one morphing 12-atom cell.
// Every phase is a distortion of the same fluorite parent, so each atom keeps its identity through a morph.
// Sources: monoclinic P2_1/c and tetragonal P4_2/nmc from standard literature values; orthorhombic Pca2_1 oxygen
// sites from a published PBEsol relaxation, with the Hf site placed by a bond-valence fit to those oxygens.
const wrap = x => x - Math.round(x);
const P21c = [p => [p[0], p[1], p[2]], p => [-p[0], p[1] + .5, -p[2] + .5], p => [-p[0], -p[1], -p[2]], p => [p[0], -p[1] + .5, p[2] + .5]];
const Pca21 = [p => [p[0], p[1], p[2]], p => [-p[0], -p[1], p[2] + .5], p => [p[0] + .5, -p[1], p[2]], p => [-p[0] + .5, p[1], p[2] + .5]];
const orbit = (ops, p) => ops.map(o => o(p));
const HF0 = [[0, 0, 0], [.5, .5, 0], [.5, 0, .5], [0, .5, .5]];
const O0 = []; for (const x of [.25, .75]) for (const y of [.25, .75]) for (const z of [.25, .75]) O0.push([x, y, z]);

const RAW = {
  T: { name: 'Tetragonal', sg: 'P4₂/nmc', lat: [5.06, 5.06, 5.20, 90], hf: HF0, o: O0.map(p => [p[0], p[1], p[2] + ((p[0] < .5) === (p[1] < .5) ? .05 : -.05)]) },
  M: { name: 'Monoclinic', sg: 'P2₁/c', lat: [5.117, 5.175, 5.291, 99.2], hf: orbit(P21c, [.2755, .0397, .2080]), o: [...orbit(P21c, [.0742, .3316, .3467]), ...orbit(P21c, [.4487, .7581, .4801])] },
  O: { name: 'Orthorhombic', sg: 'Pca2₁', lat: [5.23, 5.01, 5.05, 90], hf: orbit(Pca21, [.033, .735, .238]), o: [...orbit(Pca21, [.86878, .07319, .37878]), ...orbit(Pca21, [.23670, .45860, .49162])] },
};
// Match each atom to a fluorite parent site (best rigid origin shift), store its displacement from that site.
function fit(raw, mirror) {
  const hf = raw.hf.map(p => [p[0], p[1], mirror ? -p[2] : p[2]]), o = raw.o.map(p => [p[0], p[1], mirror ? -p[2] : p[2]]);
  let best = null; const N = 16;
  const assign = (atoms, sites, s) => {
    const out = new Array(sites.length).fill(null); let cost = 0;
    for (const a of atoms) {
      let bi = -1, bd = 9, bv = null;
      sites.forEach((q, i) => { const v = [wrap(a[0] + s[0] - q[0]), wrap(a[1] + s[1] - q[1]), wrap(a[2] + s[2] - q[2])], d = v[0] * v[0] + v[1] * v[1] + v[2] * v[2]; if (d < bd) { bd = d; bi = i; bv = v; } });
      if (out[bi]) return null; out[bi] = bv; cost += bd;
    }
    return { out, cost };
  };
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) for (let k = 0; k < N; k++) {
    const s = [i / N, j / N, k / N], A = assign(hf, HF0, s); if (!A) continue; const B = assign(o, O0, s); if (!B) continue;
    if (!best || A.cost + B.cost < best.cost) best = { cost: A.cost + B.cost, hf: A.out, o: B.out };
  }
  if (!best) throw new Error('phase fit failed for ' + raw.name);
  const mean = [0, 1, 2].map(k => best.hf.reduce((a, v) => a + v[k], 0) / 4);        // centre on the Hf sublattice
  const disp = [...best.hf, ...best.o].map(v => [v[0] - mean[0], v[1] - mean[1], v[2] - mean[2]]);
  return { name: raw.name, sg: raw.sg, lat: raw.lat, disp };
}

export default function (ctx) {
  const group = new THREE.Group(), S = { group, floorY: -2.4 };
  const PH = { T: fit(RAW.T), M: fit(RAW.M), 'O+': fit(RAW.O, false), 'O-': fit(RAW.O, true) };
  // make "O+" the variant whose dipole points up
  const pz = ph => -2 * ph.disp.slice(4).reduce((a, v) => a + v[2], 0);
  if (pz(PH['O+']) < 0) [PH['O+'], PH['O-']] = [PH['O-'], PH['O+']];
  PH['O+'].name = 'Orthorhombic, P up'; PH['O-'].name = 'Orthorhombic, P down';

  const SC = .46, cellG = new THREE.Group(); group.add(cellG);
  const hfMat = gloss(C.hf), bondMat = std(0x8f8b85, { roughness: .5 });
  const sites = [];                         // displayed atoms: parent index + lattice shift
  HF0.forEach((p, i) => { for (const sx of [0, 1]) for (const sy of [0, 1]) for (const sz of [0, 1]) if (p[0] + sx <= 1 && p[1] + sy <= 1 && p[2] + sz <= 1) sites.push({ i, hf: true, p, s: [sx, sy, sz] }); });
  O0.forEach((p, i) => sites.push({ i: 4 + i, hf: false, p, s: [0, 0, 0] }));
  for (const a of sites) {
    a.mesh = new THREE.Mesh(sphereGeo, a.hf ? hfMat : gloss(C.neg)); a.mesh.scale.setScalar(a.hf ? .2 : .145); a.mesh.castShadow = true; a.pos = new THREE.Vector3(); cellG.add(a.mesh);
  }
  const hfs = sites.filter(a => a.hf), oxs = sites.filter(a => !a.hf);
  const bondGeo = new THREE.CylinderGeometry(.032, .032, 1, 10), bonds = Array.from({ length: 40 }, () => { const m = new THREE.Mesh(bondGeo, bondMat); cellG.add(m); return m; });
  const edgeGeo = new THREE.BufferGeometry(); edgeGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(72), 3));
  cellG.add(new THREE.LineSegments(edgeGeo, new THREE.LineBasicMaterial({ color: 0x6f6b66 })));
  const pArrow = makeArrow(1, 0x151515, .045); group.add(pArrow);
  const hit = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.6, 2.6), new THREE.MeshBasicMaterial({ visible: false })); group.add(hit);

  const panel = ctx.makePanel(`
    <h3 class="nm"></h3>
    <div class="kv"><span>Space group</span><span class="sg"></span><span>Cell volume</span><span class="vol"></span>
      <span>Threefold oxygens</span><span class="three"></span><span>Net dipole</span><span class="dip"></span></div>
    <div class="row" style="margin-top:20px"><button data-k="T">Tetragonal</button><button data-k="M">Monoclinic</button></div>
    <div class="row"><button data-k="O+">Orthorhombic ↑</button><button data-k="O-">Orthorhombic ↓</button></div>
    <div class="row" style="margin-top:20px"><span class="chip"><i style="background:${CSS.hf}"></i>Hf</span>
      <span class="chip"><i style="background:${CSS.pos}"></i>O, threefold</span><span class="chip"><i style="background:${CSS.neg}"></i>O, fourfold</span></div>
    <div class="row"><span>Positions morph between phases because all three are distortions of one parent lattice.</span></div>`);
  const q = s => panel.querySelector(s);
  panel.querySelectorAll('button[data-k]').forEach(b => b.addEventListener('click', () => morphTo(b.dataset.k)));

  let key = '', from = PH.T, to = PH.T, k = 1;
  function morphTo(nk) {
    if (nk === key && k >= 1) return;
    from = { lat: curLat.slice(), disp: curDisp.map(v => v.slice()) }; to = PH[nk]; key = nk; k = 0;
    q('.nm').textContent = to.name; q('.sg').textContent = to.sg;
    panel.querySelectorAll('button[data-k]').forEach(b => b.classList.toggle('on', b.dataset.k === nk));
  }
  let curLat = PH.T.lat.slice(), curDisp = PH.T.disp.map(v => v.slice());
  const va = new THREE.Vector3(), vb = new THREE.Vector3(), vc = new THREE.Vector3(), ctr = new THREE.Vector3(), _d = new THREE.Vector3(), _y = new THREE.Vector3(0, 1, 0);
  const RED = new THREE.Color(C.pos), BLUE = new THREE.Color(C.neg);
  const cart = (f, out) => out.set(0, 0, 0).addScaledVector(va, f[0]).addScaledVector(vb, f[1]).addScaledVector(vc, f[2]).sub(ctr);
  const CORN = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]], EDG = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  let shown = '';

  S.update = (dt) => {
    if (k < 1) k = Math.min(1, k + dt / 1.1);
    const e = ease(k);
    for (let i = 0; i < 4; i++) curLat[i] = lerp(from.lat[i], to.lat[i], e);
    for (let i = 0; i < 12; i++) for (let j = 0; j < 3; j++) curDisp[i][j] = lerp(from.disp[i][j], to.disp[i][j], e);
    const [a, b, c, beta] = curLat, br = beta * Math.PI / 180;
    va.set(a * Math.sin(br), a * Math.cos(br), 0); vb.set(0, 0, -b); vc.set(0, c, 0);     // crystal c is "up"
    ctr.set(0, 0, 0).addScaledVector(va, .5).addScaledVector(vb, .5).addScaledVector(vc, .5);
    for (const s of sites) { const d = curDisp[s.i]; cart([s.p[0] + s.s[0] + d[0], s.p[1] + s.s[1] + d[1], s.p[2] + s.s[2] + d[2]], s.pos); s.mesh.position.copy(s.pos).multiplyScalar(SC); }
    let nb = 0, three = 0;
    for (const o of oxs) {
      const ds = [];
      for (const h of hfs) { const d = o.pos.distanceTo(h.pos); ds.push(d); if (d < 2.62 && nb < bonds.length) {
        const m = bonds[nb++]; m.visible = true; m.position.copy(o.pos).add(h.pos).multiplyScalar(SC / 2); m.scale.set(1, d * SC, 1);
        m.quaternion.setFromUnitVectors(_y, _d.copy(h.pos).sub(o.pos).normalize()); } }
      ds.sort((x, y) => x - y); const f = THREE.MathUtils.smoothstep(ds[3], 2.45, 2.8); if (f > .5) three++;
      o.mesh.material.color.copy(BLUE).lerp(RED, f);
    }
    for (; nb < bonds.length; nb++) bonds[nb].visible = false;
    const ep = edgeGeo.attributes.position; EDG.forEach((ed, n) => ed.forEach((ci, m) => { cart(CORN[ci], _d).multiplyScalar(SC); ep.setXYZ(n * 2 + m, _d.x, _d.y, _d.z); })); ep.needsUpdate = true;
    // point-charge dipole of the cell relative to the centrosymmetric parent (Hf 4+, O 2−), along c
    let dz = 0; for (let i = 4; i < 12; i++) dz += curDisp[i][2]; const vol = a * b * c * Math.sin(br);
    const P = -2 * dz * c * 1.602e-19 * 1e-10 / (vol * 1e-30) * 100;      // µC/cm²
    const L = clamp(Math.abs(P) / 45, 0, 1.6); pArrow.visible = L > .04;
    pArrow.scale.set(1, Math.max(L, .01), 1); pArrow.rotation.z = P < 0 ? Math.PI : 0; pArrow.position.set(1.85, (P < 0 ? L : -L) / 2, 0);
    const txt = `${vol.toFixed(1)}|${three}|${Math.abs(P) < 1 ? 0 : P.toFixed(0)}`;
    if (txt !== shown) { shown = txt; q('.vol').textContent = `${vol.toFixed(1)} Å³`; q('.three').textContent = `${three} of 8`;
      q('.dip').textContent = Math.abs(P) < 1 ? 'none: charges balance' : `${P > 0 ? 'up' : 'down'}, ≈ ${Math.abs(P).toFixed(0)} µC/cm² (point charges)`; }
  };
  const flip = () => { if (key === 'O+') morphTo('O-'); else if (key === 'O-') morphTo('O+'); };
  S.click = ray => { if (ray.intersectObject(hit).length) flip(); };
  S.key = e => { if (e.code === 'KeyF') flip(); };
  const _l = new THREE.Vector3();
  ctx.addLabel(S, 'P', 'serif', () => _l.set(2.15, 0, 0), () => pArrow.visible);

  const T = 'M, T and O phases', cam = [5.2, 3.2, 8.6], tgt = [0, 0, 0];
  S.beats = [
    { title: T, head: 'Tetragonal: the symmetric parent.', sub: 'Every oxygen (blue) bonds to four hafnium atoms and the charges balance around the centre of the cell, so there is no net dipole. Crystallites are born in this phase. Drag to orbit.', cam, tgt, m: { aspect: .95 }, panel, enter: () => morphTo('T') },
    { title: T, head: 'Monoclinic: what bulk HfO₂ wants to be.', sub: 'The cell shears and swells by about 4%. Half the oxygens drop to threefold (red), but their shifts cancel in pairs, so the cell is distorted and still non-polar.', cam, tgt, m: { aspect: .95 }, panel, enter: () => morphTo('M') },
    { title: T, head: 'Orthorhombic: the ferroelectric one.', sub: 'Here the threefold oxygens all sit off-centre the same way, and the cell carries a dipole. They have two equivalent seats, up and down. Click the cell or press <kbd>F</kbd> to move them.', cam, tgt, m: { aspect: .95 }, panel, enter: () => morphTo('O+') },
  ];
  morphTo('T'); k = 1;
  return S;
}
