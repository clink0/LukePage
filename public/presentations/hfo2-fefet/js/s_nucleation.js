import { THREE, C, CSS, std, box, rng, clamp, lerp, plotCtx } from './common.js';
import { Film } from './film.js';

// Nucleation-limited switching with an inhomogeneous local field.
// Each o-phase grain waits a random time t ~ Exp(tau), tau = tau0 * exp((Ea / (E * f))^2), f = its local-field factor.
// When the wait ends, a reversed nucleus appears at one spot and a domain wall sweeps the grain.
export default function (ctx) {
  const group = new THREE.Group(), S = { group, floorY: -.7 };
  const film = new Film({ nx: 62, nz: 40, cs: .07 }); group.add(film.mesh);
  group.add(box(film.W + .3, .3, film.D + .3, std(C.si), 0, -.16, 0));
  const TAU0 = 1e-9, EA = 2.6, LT0 = -9, LT1 = -2, DUR = 9;
  let overlay = null, rand = rng(1);
  const ovMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });

  function build(sd) {
    film.reset(sd, .3); rand = rng(sd + 100);
    for (let k = 0; k < 58; k++) film.nucleate(); film.finish();
    for (const g of film.grains) {
      const r = film.rand(); g.s = -1; film.setPhase(g, r < .1 ? 'm' : r < .17 ? 't' : 'o'); g.hk = g.hT = 1;
      g.nucT = null; g.tsw = Infinity; g.growing = false;
    }
    if (overlay) group.remove(overlay);
    overlay = film.overlay(g => g.phase === 'o' ? clamp((g.f - .62) / 1.0, 0, 1) : 0, 0xf4f1ec, C.crimson);
    overlay.material = ovMat; overlay.position.y = film.H + .012; group.add(overlay);
    st.trace = []; st.lt = LT0; st.running = false;
  }
  const oGrains = () => film.grains.filter(g => g.phase === 'o');
  const st = { running: false, u: 0, lt: LT0, E: 1, trace: [], showField: false };
  function pulse() {
    st.E = +Ein.value; st.running = true; st.u = 0; st.trace = [];
    for (const g of oGrains()) { g.nucT = null; const tau = TAU0 * Math.exp((EA / (st.E * g.f)) ** 2); g.tsw = g.cells.some(i => film.pol[i] < 0) ? -tau * Math.log(rand() + 1e-12) : Infinity; }
  }
  function seedAt(g, i) {
    film.pol[i] = 1; g.growing = true; if (g.nucT == null) g.nucT = st.lt;
    const r = rings.find(r => r.life <= 0); if (r) { r.life = 1; r.m.position.copy(cellPos(i)); }
  }
  const cellPos = i => new THREE.Vector3(-film.W / 2 + film.cs / 2 + (i % film.nx) * film.cs, film.H + .03, -film.D / 2 + film.cs / 2 + ((i / film.nx) | 0) * film.cs);
  const rings = Array.from({ length: 16 }, () => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(1, .09, 8, 40), new THREE.MeshBasicMaterial({ color: C.crimson, transparent: true, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; group.add(m); return { m, life: 0 };
  });
  let acc = 0;
  function growDomains() {
    for (const g of film.grains) {
      if (!g.growing) continue; const add = [];
      for (const i of g.cells) if (film.pol[i] < 0) { let k = false; film.neighbours(i, j => { if (film.grain[j] === g.id && film.pol[j] > 0) k = true; }); if (k && rand() < .42) add.push(i); }
      for (const i of add) film.pol[i] = 1;
      if (!g.cells.some(i => film.pol[i] < 0)) g.growing = false;
    }
  }
  function switched() { let up = 0, n = 0; for (const g of oGrains()) for (const i of g.cells) { n++; if (film.pol[i] > 0) up++; } return n ? up / n : 0; }

  const panel = ctx.makePanel(`
    <canvas width="800" height="560" style="height:280px"></canvas>
    <div class="row"><span style="width:110px">Pulse amplitude</span><input type="range" class="E" min="0.7" max="1.5" step="0.01" value="1"><b class="Ev" style="width:44px;text-align:right"></b></div>
    <div class="row" style="margin-top:14px"><button class="go on">Apply pulse</button><button class="reset">Reset to P down</button><button class="fld">Show local field</button></div>
    <div class="row"><span>Click any orange-or-teal grain to plant a nucleus yourself.</span></div>`);
  const cv = panel.querySelector('canvas'), Ein = panel.querySelector('.E'), fldBtn = panel.querySelector('.fld');
  const syncE = () => panel.querySelector('.Ev').textContent = (+Ein.value).toFixed(2) + '×'; syncE();
  Ein.addEventListener('input', syncE);
  panel.querySelector('.go').addEventListener('click', pulse);
  panel.querySelector('.reset').addEventListener('click', () => { for (const g of oGrains()) { g.growing = false; g.nucT = null; for (const i of g.cells) film.pol[i] = -1; } st.running = false; st.trace = []; st.lt = LT0; });
  const setField = on => { st.showField = on; fldBtn.classList.toggle('on', on); };
  fldBtn.addEventListener('click', () => setField(!st.showField));

  function draw() {
    const g = plotCtx(cv), W = 400, Hh = 280, L = 40, R = W - 10, T = 14, B = Hh - 46;
    const X = lt => L + (lt - LT0) / (LT1 - LT0) * (R - L), Y = f => B - f * (B - T);
    g.strokeStyle = '#151515'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(L, T - 4); g.lineTo(L, B); g.lineTo(R, B); g.stroke();
    g.fillStyle = '#151515'; g.font = '12px system-ui, sans-serif';
    for (const [lt, s] of [[-9, '1 ns'], [-6, '1 µs'], [-3, '1 ms']]) { g.fillText(s, X(lt) - 12, B + 16); g.beginPath(); g.moveTo(X(lt), B); g.lineTo(X(lt), B + 4); g.stroke(); }
    g.fillText('pulse time (log scale)', R - 120, B + 32);
    g.save(); g.translate(13, (T + B) / 2 + 52); g.rotate(-Math.PI / 2); g.fillText('fraction switched', 0, 0); g.restore();
    g.fillText('1', L - 12, Y(1) + 4); g.fillText('0', L - 12, Y(0) + 4);
    g.strokeStyle = '#e4e0d8'; g.lineWidth = 1; g.beginPath(); g.moveTo(L, Y(1)); g.lineTo(R, Y(1)); g.stroke();
    if (st.trace.length > 1) { g.strokeStyle = '#151515'; g.lineWidth = 2.6; g.beginPath(); st.trace.forEach((p, i) => i ? g.lineTo(X(p[0]), Y(p[1])) : g.moveTo(X(p[0]), Y(p[1]))); g.stroke(); }
    g.strokeStyle = CSS.crimson; g.lineWidth = 2;                   // rug: one tick per nucleation event
    for (const gr of film.grains) if (gr.nucT != null) { g.beginPath(); g.moveTo(X(gr.nucT), B - 2); g.lineTo(X(gr.nucT), B - 12); g.stroke(); }
    if (st.running) { g.strokeStyle = '#b9b4ab'; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(X(st.lt), T); g.lineTo(X(st.lt), B); g.stroke(); g.setLineDash([]); }
    g.fillStyle = CSS.crimson; g.font = '12px system-ui, sans-serif'; g.fillText('| = one grain nucleates', L + 8, T + 10);
  }

  S.update = (dt, t) => {
    if (st.running) {
      st.u += dt; st.lt = LT0 + Math.min(1, st.u / DUR) * (LT1 - LT0); const now = Math.pow(10, st.lt);
      for (const g of oGrains()) if (g.tsw < now) { g.tsw = Infinity; const neg = g.cells.filter(i => film.pol[i] < 0); if (neg.length) seedAt(g, neg[Math.floor(rand() * neg.length)]); }
      st.trace.push([st.lt, switched()]);
      if (st.u >= DUR) st.running = false;
    }
    acc += dt; while (acc > .045) { acc -= .045; growDomains(); }
    for (const r of rings) { if (r.life <= 0) { r.m.visible = false; continue; } r.life -= dt / .7; r.m.visible = true; const s = .05 + (1 - r.life) * .32; r.m.scale.setScalar(s); r.m.material.opacity = r.life; }
    ovMat.opacity = lerp(ovMat.opacity, st.showField ? .62 : 0, .1); overlay.visible = ovMat.opacity > .01;
    film.paint(); draw();
  };
  S.click = ray => {
    const h = ray.intersectObject(film.mesh)[0]; if (!h || h.instanceId == null) return;
    const g = film.grains[film.grain[h.instanceId]]; if (!g || g.phase !== 'o') return;
    if (film.pol[h.instanceId] < 0) seedAt(g, h.instanceId);
  };
  const _l = new THREE.Vector3();
  ctx.addLabel(S, 'm-phase: never switches', 'soft', () => { const g = film.grains.find(g => g.phase === 'm'); return g ? cellPos(g.cells[0]).add(_l.set(0, .25, 0)) : _l.set(0, -9, 0); }, i => i === 1);

  const begin = (field, amp = 1) => () => { build(8); setField(field); Ein.value = amp; syncE(); setTimeout(() => { if (S.group.visible) pulse(); }, 900); };
  const T = 'Grains, domains and nucleation';
  S.beats = [
    { title: T, head: 'Switching does not happen everywhere at once. It starts at a nucleus.',
      sub: 'Apply a field and, somewhere in a grain, a tiny reversed region forms (the ring). Its domain wall then sweeps outward until it hits the grain boundary, which stops it cold.',
      cam: [1.1, 3.3, 4.4], tgt: [-.3, 0, 0], panel, enter: begin(false, .9) },
    { title: T, head: 'Every grain waits for its own random nucleation event.',
      sub: 'Same pulse, same film, yet some grains flip in nanoseconds and others after milliseconds. The ticks on the plot are individual events; the S-curve on a log-time axis is the signature of nucleation-limited switching. Lower the amplitude and stop halfway: partial polarization again.',
      cam: [0, 6.6, 6.9], tgt: [0, 0, .25], panel, enter: begin(false) },
    { title: T, head: 'Why the spread? Each grain feels a different local field.',
      sub: 'Grain orientation, defects and neighbours make the field inside each grain uneven: darker means stronger. Strong-field grains nucleate first, weak ones last. This is the inhomogeneous field mechanism that extends the NLS model.',
      cam: [0, 6.6, 6.9], tgt: [0, 0, .25], panel, enter: begin(true) },
  ];
  build(8);
  return S;
}
