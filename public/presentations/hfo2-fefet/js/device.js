import { THREE, C, std, box, rng, makeArrow } from './common.js';

// A FeFET cross-section: p-Si body, source/drain, SiO2 interlayer, columnar HfO2 grains, gate.
// Reused by the title, synapse and impact scenes.
export function buildDevice({ n = 12, seed = 5, dead = { 2: 'm', 7: 't' }, arrows = true } = {}) {
  const g = new THREE.Group(), r = rng(seed), W = 4.4, D = 2.0;
  g.add(box(7.2, 1.1, D, std(C.si), 0, -.55, 0));
  for (const sx of [-1, 1]) g.add(box(1.5, .5, D + .02, std(C.sd), sx * 2.86, -.24, 0));
  g.add(box(W, .1, D, std(C.sio2), 0, .05, 0));
  g.add(box(W - .02, .68, D - .04, std(0x3a3835), 0, .45, 0));           // dark backing shows through as grain boundaries
  const gate = box(W, .32, D, std(C.gate, { roughness: .4, emissive: 0x000000 }), 0, .96, 0); g.add(gate);
  const ws = Array.from({ length: n }, () => .7 + r() * .6), sum = ws.reduce((a, b) => a + b, 0);
  const grains = []; let x = -W / 2;
  const mUp = std(C.up), mDown = std(C.down), mM = std(C.m), mT = std(C.t);
  ws.forEach((w0, i) => {
    const w = w0 / sum * W, kind = dead[i] || 'o';
    const mesh = box(w - .035, .7, D, kind === 'm' ? mM : kind === 't' ? mT : mUp, x + w / 2, .45, 0);
    const G = { mesh, x: x + w / 2, w, kind, s: 1, arrow: null }; g.add(mesh);
    if (kind === 'o' && arrows) { G.arrow = makeArrow(.44, 0x151515, .022); G.arrow.position.set(G.x, .23, D / 2 + .03); g.add(G.arrow); }
    grains.push(G); x += w;
  });
  function setState(G, s) {
    if (G.kind !== 'o') return; G.s = s; G.mesh.material = s > 0 ? mUp : mDown;
    if (G.arrow) { G.arrow.rotation.z = s > 0 ? 0 : Math.PI; G.arrow.position.y = s > 0 ? .23 : .67; }
  }
  return { group: g, grains, gate, setState, W, D, live: grains.filter(G => G.kind === 'o') };
}
