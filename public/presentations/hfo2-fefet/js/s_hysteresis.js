import { THREE, C, CSS, std, gloss, sphereGeo, makeArrow, clamp, lerp, ease, rng, plotCtx, dot } from './common.js';

// Hysteresis as a ball in a tilting double well.
//  beat 0: one ideal grain (deterministic Landau double well)
//  beat 1: 24 grains, each waiting for a random, field-assisted nucleation event (discrete hops)
//  beat 2: partial polarization: pulses that stop early leave the film at an intermediate level
export default function (ctx) {
  const hys = new THREE.Group(), S = { group: hys };
  const EMAX = .55, SX = 1.75, SY = 1.55, PMAX = 1.5, COLS = 72, NU = 40;
  const U = (P, e, E) => e * (P * P * P * P / 4 - P * P / 2) - E * P;

  const panel = ctx.makePanel(`
    <canvas width="800" height="680" style="height:340px"></canvas>
    <div class="row"><span>−</span><input type="range" class="field" min="-0.55" max="0.55" step="0.005" value="0"><span>+</span></div>
    <div class="row"><span style="flex:1">Electric field, E — drag me</span><button class="sweep">Sweep</button><button class="reset">Reset</button></div>
    <div class="row pulses"><button class="pm">− pulse</button><input type="range" class="amp" min="0.18" max="0.55" step="0.01" value="0.3"><button class="pp">+ pulse</button></div>
    <div class="row pulses" style="margin-top:4px"><span style="flex:1;text-align:center">pulse height</span></div>`);
  const cv = panel.querySelector('canvas'), fieldEl = panel.querySelector('.field'), sweepBtn = panel.querySelector('.sweep'), ampEl = panel.querySelector('.amp');

  const H = { n: 1, e: [1], Ea: [0], s: [-1], P: [-1], hop: [null], ph: [0], z: [0], E: 0, mode: 'manual', phase: 0, queue: [], pulse: null, trace: [], ec: [], rem: [], lastMean: -1, balls: [] };
  const ribbonMat = std(0xdcd6cb, { roughness: .8, side: THREE.DoubleSide });
  const ionMat = gloss(C.pos), upMat = gloss(C.up), downMat = gloss(C.down);
  const well = new THREE.Group(); hys.add(well); let ribbon = null, rand = rng(21);

  function setLanes(n) {
    if (ribbon) { well.remove(ribbon); ribbon.geometry.dispose(); } for (const b of H.balls) well.remove(b);
    rand = rng(21 + n); H.n = n;
    H.Ea = Array.from({ length: n }, () => .3 + .4 * rand());
    H.e = n === 1 ? [1] : H.Ea.map(a => 1.5 + 2.2 * (a - .3));
    H.z = n === 1 ? [0] : H.e.map((_, i) => (i / (n - 1) - .5) * 4.2);
    H.s = H.e.map(() => -1); H.P = H.e.map(() => -1); H.hop = H.e.map(() => null); H.ph = H.e.map(() => rand() * 6.28);
    H.trace = []; H.ec = []; H.rem = []; H.lastMean = -1; H.E = 0; H.queue = []; H.pulse = null;
    const rows = 2 * n, hw = n === 1 ? .75 : .06, g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(rows * COLS * 3), 3));
    const idx = []; for (let l = 0; l < n; l++) for (let c = 0; c < COLS - 1; c++) { const a = 2 * l * COLS + c, b = a + 1, d = a + COLS, f = d + 1; idx.push(a, b, d, b, f, d); }
    g.setIndex(idx); ribbon = new THREE.Mesh(g, ribbonMat); ribbon.castShadow = ribbon.receiveShadow = true; well.add(ribbon);
    ribbon.userData = { rowZ: H.z.flatMap(z => [z + hw, z - hw]), rowE: H.e.flatMap(e => [e, e]) };
    const r = n === 1 ? .17 : .066;
    H.balls = H.e.map(() => { const b = new THREE.Mesh(sphereGeo, n === 1 ? ionMat : downMat); b.scale.setScalar(r); b.userData.r = r; b.castShadow = true; well.add(b); return b; });
    well.position.set(n === 1 ? 1.7 : .9, n === 1 ? -.2 : -.1, 0); cell.visible = n === 1;
  }

  // cartoon cell for the single-grain beat: Hf cage, one oxygen ion, two electrodes
  const cell = new THREE.Group(); cell.position.set(-2.6, .1, 0); hys.add(cell);
  const hfMat = gloss(C.hf);
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) { const m = new THREE.Mesh(sphereGeo, hfMat); m.scale.setScalar(.2); m.position.set(x * .7, y * .7, z * .7); m.castShadow = true; cell.add(m); }
  cell.add(new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.4, 1.4, 1.4)), new THREE.LineBasicMaterial({ color: 0x9a968f })));
  const ion = new THREE.Mesh(sphereGeo, ionMat); ion.scale.setScalar(.17); ion.castShadow = true; cell.add(ion);
  const plateGeo = new THREE.BoxGeometry(1.9, .07, 1.9);
  const plateT = new THREE.Mesh(plateGeo, std(0x8a8780)), plateB = new THREE.Mesh(plateGeo, std(0x8a8780));
  plateT.position.y = 1.35; plateB.position.y = -1.35; plateT.castShadow = plateB.castShadow = true; cell.add(plateT, plateB);
  const pCell = makeArrow(1, 0x151515, .04); pCell.position.set(1.5, 0, 0); cell.add(pCell);
  const GREY = new THREE.Color(0x8a8780), CPOS = new THREE.Color(C.pos), CNEG = new THREE.Color(C.neg);

  const _l = new THREE.Vector3(), zf = () => H.n > 1 ? 2.4 : .95;
  ctx.addLabel(S, 'one oxygen ion', '', () => _l.set(-4.15, .1 + ion.position.y, 0), i => i === 0);
  ctx.addLabel(S, 'P', 'serif', () => _l.set(-.8, .1, 0), i => i === 0);
  ctx.addLabel(S, 'electrode', 'soft', () => _l.set(-2.6, 1.75, 0), i => i === 0);
  ctx.addLabel(S, 'P down', '', () => _l.copy(well.position).add(_o.set(-SX * .85, -1.2, zf())));
  ctx.addLabel(S, 'P up', '', () => _l.copy(well.position).add(_o.set(SX * .85, -1.2, zf())));
  ctx.addLabel(S, 'energy barrier', 'soft', () => _l.copy(well.position).add(_o.set(0, 1.0, -zf())));
  ctx.addLabel(S, 'one track = one grain', 'soft', () => _l.copy(well.position).add(_o.set(-SX - 1.2, .2, 0)), i => i > 0);
  const _o = new THREE.Vector3();

  fieldEl.addEventListener('input', () => { H.mode = 'manual'; H.queue = []; H.pulse = null; H.E = +fieldEl.value; sweepBtn.classList.remove('on'); });
  sweepBtn.addEventListener('click', () => { H.mode = H.mode === 'loop' ? 'manual' : 'loop'; H.queue = []; H.pulse = null; H.phase = Math.asin(clamp(H.E / EMAX, -1, 1)); sweepBtn.classList.toggle('on', H.mode === 'loop'); });
  panel.querySelector('.reset').addEventListener('click', () => S.beats[S.i].enter());
  const fire = sgn => { H.queue.push(sgn * +ampEl.value); if (H.mode !== 'pulse') { H.mode = 'pulse'; sweepBtn.classList.remove('on'); } };
  panel.querySelector('.pp').addEventListener('click', () => fire(1));
  panel.querySelector('.pm').addEventListener('click', () => fire(-1));

  function drive(dt) {
    if (H.mode === 'intro' || H.mode === 'loop') {
      H.phase += dt * (H.n === 1 ? 1.5 : 1.0); H.E = EMAX * Math.sin(H.phase);
      if (H.mode === 'intro' && H.phase >= 3 * Math.PI) { H.mode = 'manual'; H.E = 0; }
    } else if (H.mode === 'pulse') {
      if (!H.pulse) { if (!H.queue.length) { H.mode = 'manual'; return; } H.pulse = { A: H.queue.shift(), t: 0 }; }
      const p = H.pulse; p.t += dt; const u = p.t / 1.5;
      H.E = u < 1 ? p.A * (1 - Math.abs(2 * u - 1)) : 0;
      if (u >= 1.35) { H.rem.push(meanP()); H.pulse = null; }
    }
    fieldEl.value = H.E;
  }
  const meanP = () => H.n === 1 ? H.P[0] : H.s.reduce((a, b) => a + b, 0) / H.n + .16 * H.E / EMAX;

  S.update = (dt, t) => {
    drive(dt);
    const n = H.n, E = H.E;
    for (let i = 0; i < n; i++) {
      if (n > 1) {                                   // random nucleation: Merz-law rate, one discrete hop per grain
        if (!H.hop[i] && E * H.s[i] < 0 && Math.abs(E) > .03 && rand() < 1 - Math.exp(-NU * Math.exp(-((H.Ea[i] / E) ** 2)) * dt)) {
          H.s[i] = -H.s[i]; H.hop[i] = { t: 0, from: H.P[i], to: H.s[i] * 1.02 }; H.balls[i].material = H.s[i] > 0 ? upMat : downMat;
        }
        const h = H.hop[i];
        if (h) { h.t += dt / .32; H.P[i] = lerp(h.from, h.to, ease(Math.min(1, h.t))); if (h.t >= 1) H.hop[i] = null; continue; }
      }
      for (let k = 0; k < 4; k++) { const P = H.P[i]; H.P[i] = clamp(P - dt / 4 * 7 * (H.e[i] * (P * P * P - P) - E), -PMAX, PMAX); }
    }
    const { rowZ, rowE } = ribbon.userData, pos = ribbon.geometry.attributes.position;
    for (let r = 0; r < rowZ.length; r++) for (let c = 0; c < COLS; c++) { const P = (c / (COLS - 1) * 2 - 1) * PMAX; pos.setXYZ(r * COLS + c, P / PMAX * SX, U(P, rowE[r], E) * SY, rowZ[r]); }
    pos.needsUpdate = true; ribbon.geometry.computeVertexNormals();
    for (let i = 0; i < n; i++) {
      const b = H.balls[i], P = H.P[i] + (n > 1 && !H.hop[i] ? .03 * Math.sin(t * 9 + H.ph[i]) : 0);   // thermal jitter
      b.position.set(P / PMAX * SX, U(P, H.e[i], E) * SY + b.userData.r, H.z[i]);
    }
    const mean = meanP();
    ion.position.y = mean * .3; pCell.scale.y = Math.max(.02, Math.abs(mean) * .9); pCell.rotation.z = mean < 0 ? Math.PI : 0; pCell.position.y = (mean < 0 ? .45 : -.45) * Math.abs(mean);
    const k = Math.abs(E) / EMAX;
    plateT.material.color.copy(GREY).lerp(E > 0 ? CNEG : CPOS, k); plateB.material.color.copy(GREY).lerp(E > 0 ? CPOS : CNEG, k);
    const last = H.trace[H.trace.length - 1];
    if (!last || Math.abs(last[0] - E) + Math.abs(last[1] - mean) > .006) { H.trace.push([E, mean]); if (H.trace.length > 6000) H.trace.shift(); }
    if (Math.sign(mean) !== Math.sign(H.lastMean) && mean !== 0 && Math.abs(E) > .02) { H.ec = H.ec.filter(x => Math.sign(x) !== Math.sign(E)); H.ec.push(E); }
    H.lastMean = mean; draw(mean);
  };

  function draw(mean) {
    const g = plotCtx(cv), W = 400, Hh = 340, X = E => W / 2 + E / .66 * (W / 2 - 14), Y = P => Hh / 2 - P / 1.55 * (Hh / 2 - 26);
    g.strokeStyle = '#151515'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(8, Hh / 2); g.lineTo(W - 8, Hh / 2); g.moveTo(W / 2, 10); g.lineTo(W / 2, Hh - 6); g.stroke();
    g.fillStyle = '#151515'; g.font = '14px system-ui, sans-serif'; g.fillText('Polarization, P', W / 2 + 10, 20); g.fillText('Electric field, E', W - 112, Hh / 2 + 22);
    if (H.n > 1) {                                  // every reachable remanent level
      g.strokeStyle = '#b9b4ab'; g.lineWidth = 1; g.beginPath();
      for (let k = 0; k <= H.n; k++) { const y = Y(-1 + 2 * k / H.n); g.moveTo(W / 2 - 5, y); g.lineTo(W / 2 + 5, y); } g.stroke();
      const up = H.s.filter(s => s > 0).length; g.fillStyle = '#6d6a66'; g.font = '13px system-ui, sans-serif';
      g.fillText(`${up} of ${H.n} grains up`, 10, Hh - 10);
    }
    if (H.trace.length > 1) { g.strokeStyle = '#151515'; g.lineWidth = H.n > 1 ? 2.2 : 3.2; g.beginPath(); H.trace.forEach((p, i) => i ? g.lineTo(X(p[0]), Y(p[1])) : g.moveTo(X(p[0]), Y(p[1]))); g.stroke(); }
    g.font = 'bold 14px system-ui, sans-serif';
    if (S.i < 2) {
      for (const e of H.ec) { dot(g, X(e), Y(0), '#58c878'); g.fillStyle = '#151515'; g.fillText(e > 0 ? '+Ec' : '−Ec', X(e) + (e > 0 ? 10 : -38), Y(0) - 10); }
      if (H.ec.length > 1) { dot(g, X(0), Y(1), CSS.up); dot(g, X(0), Y(-1), CSS.down); g.fillStyle = CSS.up; g.fillText('+Pr', X(0) - 38, Y(1) - 8); g.fillStyle = CSS.down; g.fillText('−Pr', X(0) - 38, Y(-1) + 20); }
    }
    for (const p of H.rem) { g.beginPath(); g.arc(X(0), Y(p), 4.5, 0, 7); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 2; g.strokeStyle = CSS.crimson; g.stroke(); }
    dot(g, X(H.E), Y(mean), CSS.crimson, 7);
  }

  const start = (n, mode, queue = []) => () => {
    setLanes(n); H.mode = mode; H.phase = 0; H.queue = queue.slice(); sweepBtn.classList.remove('on');
    panel.querySelectorAll('.pulses').forEach(el => el.style.display = S.i === 2 ? '' : 'none');
  };
  setLanes(1);
  const T = 'Fe in FeFET';
  S.beats = [
    { title: T, head: 'A field tilts the energy landscape until the ion rolls over. Remove the field and it stays.',
      sub: 'Drag the field slider. The loop on the right is nothing more than this ball’s history: the coercive field E<sub>c</sub> is where it tips, the remanent polarization P<sub>r</sub> is where it rests.',
      cam: [1.2, 3.4, 14.5], tgt: [0, -.2, 0], panel, m: { aspect: 1.35 }, enter: start(1, 'intro') },
    { title: T, head: 'A real film is many grains, and each one hops only when a random nucleation event lets it.',
      sub: 'No grain here ever loses its barrier. Each waits for a chance kick, more likely the harder the field pushes, then snaps across in one go. The loop is built from 24 sudden steps, in a different order every sweep.',
      cam: [2.6, 5.0, 11.5], tgt: [.6, -.95, 0], panel, m: { aspect: 1.35 }, enter: start(24, 'intro') },
    { title: T, head: 'Stop the field early and only some grains have flipped. The film holds a partial polarization.',
      sub: 'Each pulse climbs a little higher, then returns to zero. The ringed dots mark where the film comes to rest: stable levels between −P<sub>r</sub> and +P<sub>r</sub>, one per grain. Fire your own pulses below.',
      cam: [2.6, 5.0, 11.5], tgt: [.6, -.95, 0], panel, m: { aspect: 1.35 }, enter: start(24, 'pulse', [.2, .23, .26, .3, .34, .39, .46, .55]) },
  ];
  return S;
}
