import { THREE, C, std, gloss, sphereGeo, box, rng } from './common.js';

// A crossbar of FeFET synapses doing an analogue multiply-accumulate.
export default function (ctx) {
  const group = new THREE.Group(), S = { group, floorY: -.5 };
  const N = 7, P = .82, r = rng(5), cells = [];
  const up = new THREE.Color(C.up), dn = new THREE.Color(C.down);
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const x = (j - (N - 1) / 2) * P, z = (i - (N - 1) / 2) * P, w = r();
    const base = box(.56, .18, .56, std(C.si), x, .09, z); group.add(base);
    const top = box(.5, .12, .5, std(0xffffff), x, .24, z); top.material.color.copy(up).lerp(dn, w); group.add(top);
    group.add(box(.5, .05, .5, std(C.gate), x, .325, z));
    cells.push({ top, w, x, z, i, j });
  }
  const wire = std(0xb7b1a7);
  for (let i = 0; i < N; i++) { const z = (i - (N - 1) / 2) * P; group.add(box(N * P + .6, .03, .05, wire, 0, .37, z)); }
  for (let j = 0; j < N; j++) { const x = (j - (N - 1) / 2) * P; group.add(box(.05, .03, N * P + .6, wire, x, .02, 0)); }
  const sums = Array.from({ length: N }, (_, j) => { const m = box(.4, 1, .4, std(C.crimson), (j - (N - 1) / 2) * P, 0, (N + 1) / 2 * P + .2); m.geometry.translate(0, .5, 0); group.add(m); return m; });
  const pm = gloss(0xffffff, { emissive: 0xffc04d, emissiveIntensity: .9 });
  const pulses = Array.from({ length: N }, (_, i) => { const m = new THREE.Mesh(sphereGeo, pm); m.scale.setScalar(.07); group.add(m); return { m, i, ph: r(), on: r() < .6 }; });

  S.update = (dt, t) => {
    const col = new Array(N).fill(0);
    for (const p of pulses) {
      p.ph += dt * .35; if (p.ph > 1) { p.ph -= 1; p.on = r() < .6; }
      p.m.visible = p.on; p.m.position.set(-(N * P) / 2 - .3 + p.ph * (N * P + .6), .4, (p.i - (N - 1) / 2) * P);
    }
    for (const c of cells) if (pulses[c.i].on) col[c.j] += c.w;
    sums.forEach((m, j) => { const h = .05 + col[j] * .32; m.scale.y += (h - m.scale.y) * .05; });
  };
  const _l = new THREE.Vector3();
  ctx.addLabel(S, 'inputs →', 'soft', () => _l.set(-(N * P) / 2 - .9, .4, 0));
  ctx.addLabel(S, 'column sums = Σ input × weight', 'soft', () => ctx.stack() ? _l.set(0, -.1, (N + 1) / 2 * P + 1.2) : _l.set(0, 1.5, (N + 1) / 2 * P + .2));

  S.beats = [{
    title: 'Societal Impact', head: 'Memory that computes where it stores.',
    sub: `Every square is one FeFET holding a weight in its grains. Inputs run along the rows and each column adds up input × weight in one step, with no data hauled anywhere.
      <ul><li>Improved energy-to-compute for AI hardware</li><li>Faster, lower-energy edge devices</li><li>Synapses and neurons</li><li>TCAM (ternary content-addressable memory)</li><li>Embedded non-volatile memory</li></ul>`,
    cam: [6.4, 7.6, 11.4], tgt: [0, .2, .6], shift: -230, m: { cam: [3.4, 10, 9.4], tgt: [0, .2, .9], aspect: 1.2 },
  }];
  return S;
}
