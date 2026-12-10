import { THREE, C, CSS, gloss, sphereGeo, rng, gauss, clamp, lerp, plotCtx, dot } from './common.js';
import { buildDevice } from './device.js';

// The crystal synapse: identical gate pulses flip a few grains each; the channel responds in steps.
export default function (ctx) {
  const group = new THREE.Group(), S = { group, floorY: -1.2 };
  const dev = buildDevice({ n: 14, seed: 3, dead: { 3: 'm', 9: 't' } }); group.add(dev.group);
  const r = rng(77); for (const G of dev.live) G.f = Math.exp(.35 * gauss(r));
  const liveW = dev.live.reduce((a, G) => a + G.w, 0);
  const gateMat = dev.gate.material; gateMat.emissiveIntensity = 1;

  const eMat = gloss(C.neg, { emissive: C.neg, emissiveIntensity: .25 }), NE = 90;
  const els = Array.from({ length: NE }, (_, k) => { const m = new THREE.Mesh(sphereGeo, eMat); m.scale.setScalar(.045); group.add(m);
    return { m, x: -2.2 + 4.4 * r(), z: 1.05 + r() * .05, y: -.05 - r() * .12, sp: .6 + r() * .5, k }; });

  const st = { pts: [], queue: [], wait: 0, flash: 0, sign: 0, pending: [] };
  const frac = () => dev.live.reduce((a, G) => a + (G.s < 0 ? G.w : 0), 0) / liveW;   // P down attracts electrons
  const current = () => .06 + .94 * frac();
  function pulse(sgn) {
    st.flash = 1; st.sign = sgn;
    for (const G of dev.live) {
      if (G.s !== sgn) continue;                         // already pointing where this pulse pushes
      const p = 1 - Math.exp(-.13 * Math.pow(G.f, 3));
      if (r() < p) st.pending.push({ G, at: .08 + r() * .3 });
    }
    st.after = { sgn, t: .55 };
  }
  function reset() { for (const G of dev.live) dev.setState(G, 1); st.pts = []; st.queue = []; st.pending = []; st.after = null; }

  const panel = ctx.makePanel(`
    <canvas width="800" height="560" style="height:280px"></canvas>
    <div class="row" style="margin-top:14px"><button class="pp">+V pulse</button><button class="pm">−V pulse</button><button class="tr on">Train: 14 up, 14 down</button><button class="rs">Reset</button></div>
    <div class="row"><span class="chip"><i class="sq" style="background:${CSS.up}"></i>P up</span><span class="chip"><i class="sq" style="background:${CSS.down}"></i>P down</span>
      <span class="chip"><i class="sq" style="background:${CSS.m}"></i>m</span><span class="chip"><i class="sq" style="background:${CSS.t}"></i>t</span><span class="chip"><i style="background:${CSS.neg}"></i>electron</span></div>`);
  const cv = panel.querySelector('canvas');
  panel.querySelector('.pp').addEventListener('click', () => st.queue.push(1));
  panel.querySelector('.pm').addEventListener('click', () => st.queue.push(-1));
  panel.querySelector('.tr').addEventListener('click', () => { reset(); st.queue = [...Array(14).fill(1), ...Array(14).fill(-1)]; });
  panel.querySelector('.rs').addEventListener('click', reset);

  function draw() {
    const g = plotCtx(cv), W = 400, Hh = 280, L = 40, R = W - 10, T = 26, B = Hh - 40;
    g.strokeStyle = '#151515'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(L, T - 10); g.lineTo(L, B); g.lineTo(R, B); g.stroke();
    g.fillStyle = '#151515'; g.font = '12px system-ui, sans-serif'; g.fillText('pulse number', R - 80, B + 20);
    g.save(); g.translate(14, B - 20); g.rotate(-Math.PI / 2); g.fillText('drain current (synaptic weight)', 0, 0); g.restore();
    g.font = '600 12px system-ui, sans-serif'; g.fillStyle = CSS.pos; g.fillText('Potentiation (+V)', L + 8, 14); g.fillStyle = CSS.neg; g.fillText('Depression (−V)', R - 100, 14);
    const n = Math.max(24, st.pts.length), X = k => L + 10 + k / (n - 1) * (R - L - 20), Y = v => B - 6 - v * (B - T - 10);
    g.strokeStyle = '#ece8e0'; g.lineWidth = 1; for (let k = 0; k <= dev.live.length; k++) { g.beginPath(); g.moveTo(L, Y(.06 + .94 * k / dev.live.length)); g.lineTo(L + 5, Y(.06 + .94 * k / dev.live.length)); g.stroke(); }
    st.pts.forEach((p, k) => {
      g.lineWidth = 1.6; g.strokeStyle = p.s > 0 ? CSS.pos : CSS.neg; g.fillStyle = '#fff';
      if (p.s > 0) { g.beginPath(); g.arc(X(k), Y(p.v), 4.5, 0, 7); g.fill(); g.stroke(); } else { g.fillRect(X(k) - 4, Y(p.v) - 4, 8, 8); g.strokeRect(X(k) - 4, Y(p.v) - 4, 8, 8); }
    });
    g.fillStyle = '#6d6a66'; g.font = '12px system-ui, sans-serif';
    g.fillText(`${dev.live.filter(G => G.s < 0).length} of ${dev.live.length} switchable grains P down`, R - 196, B - 10);
  }

  const CPOS = new THREE.Color(C.pos), CNEG = new THREE.Color(C.neg), BLACK = new THREE.Color(0);
  S.update = (dt, t) => {
    if (!st.after && !st.pending.length && st.queue.length && (st.wait -= dt) <= 0) { pulse(st.queue.shift()); st.wait = .25; }
    for (const p of st.pending) if ((p.at -= dt) <= 0) { dev.setState(p.G, -p.G.s); p.G.pop = 1; }
    st.pending = st.pending.filter(p => p.at > 0);
    if (st.after && (st.after.t -= dt) <= 0 && !st.pending.length) { st.pts.push({ s: st.after.sgn, v: current() }); if (st.pts.length > 48) st.pts.shift(); st.after = null; }
    st.flash = Math.max(0, st.flash - dt / .5);
    gateMat.emissive.copy(BLACK).lerp(st.sign > 0 ? CPOS : CNEG, st.flash * .55);
    for (const G of dev.live) { G.pop = Math.max(0, (G.pop || 0) - dt / .35); G.mesh.scale.set(1 + G.pop * .08, 1 + G.pop * .06, 1); }
    const show = Math.round(4 + (NE - 4) * frac());
    for (const e of els) {
      e.x += e.sp * dt * (.3 + frac()); if (e.x > 2.25) e.x = -2.25;
      e.m.position.set(e.x, e.y, e.z); e.m.visible = e.k < show;
    }
    draw();
  };
  const _l = new THREE.Vector3();
  ctx.addLabel(S, 'Gate', '', () => _l.set(0, 1.35, 0));
  ctx.addLabel(S, 'channel electrons', 'soft', () => _l.set(0, -.32, 1.3), () => frac() > .2);
  ctx.addLabel(S, 'HfO₂', 'soft', () => _l.set(2.55, .45, 1));
  ctx.addLabel(S, 'SiO₂', 'soft', () => _l.set(2.55, .05, 1));
  ctx.addLabel(S, 'S', '', () => _l.set(-2.86, -.2, 1.1));
  ctx.addLabel(S, 'D', '', () => _l.set(2.86, -.2, 1.1));
  ctx.addLabel(S, 'p-Si', 'soft', () => _l.set(0, -.75, 1.1));

  const T = 'The Crystal Synapse';
  S.beats = [
    { title: T, head: 'Put the film in the gate of a transistor.',
      sub: 'Grains pointing up (orange) leave negative bound charge at the bottom face and push electrons out of the channel. Grains pointing down pull electrons in. All up is the minimum weight.',
      cam: [2.8, 2.3, 9.8], tgt: [0, .1, 0], m: { aspect: 1.45 }, panel, enter: () => { reset(); } },
    { title: T, head: 'Each identical pulse flips a few more grains. The current climbs in steps.',
      sub: 'The number of switchable grains is the number of weight levels. Which grains flip on a given pulse is random (nucleation again), so each step differs in size, and the curve saturates as the easy grains run out. −V pulses walk it back down.',
      cam: [2.8, 2.3, 9.8], tgt: [0, .1, 0], m: { aspect: 1.45 }, panel, enter: () => { reset(); st.queue = [...Array(14).fill(1), ...Array(14).fill(-1)]; st.wait = 1; } },
  ];
  return S;
}
