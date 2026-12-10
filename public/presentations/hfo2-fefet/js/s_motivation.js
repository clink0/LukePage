import { THREE, C, std, gloss, box, sphereGeo, lerp, rng, ease, clamp } from './common.js';

export default function (ctx) {
  const group = new THREE.Group(), S = { group, floorY: -2.2 };
  const TIERS = [
    ['Hard disk and archive', 'disk, tape, cloud', 0x3c5fd0],
    ['Solid-state storage', 'NAND flash', 0x3c5fd0],
    ['Storage-class memory', 'the latency gap', 0x5fcf80],
    ['Main memory', 'DRAM', 0xd9534a],
    ['Cache', 'SRAM', 0xd9534a],
  ];
  const PX = 2.5, Y0 = -1.9, TH = .56, GAP = .06, hw = y => lerp(2.25, .42, (y - Y0) / ((TH + GAP) * 5));
  const tiers = TIERS.map(([name, sub, col], i) => {
    const y0 = Y0 + i * (TH + GAP), y1 = y0 + TH, yc = (y0 + y1) / 2;
    const m = new THREE.Mesh(new THREE.CylinderGeometry(hw(y1) * Math.SQRT2, hw(y0) * Math.SQRT2, TH, 4), std(col, { roughness: .55 }));
    m.rotation.y = Math.PI / 4; m.position.set(PX, yc, 0); m.castShadow = m.receiveShadow = true; group.add(m);
    const T = { m, yc, hw: hw(yc), base: new THREE.Color(col) };
    // on the front face; on a phone the camera sits off to the left, so on the corner that faces it
    ctx.addLabel(S, `${name}<small>${sub}</small>`, 'tier', () => ctx.stack() ? _p.set(PX - T.hw * .55, yc, T.hw * .9) : _p.set(PX, yc, T.hw + .02));
    return T;
  });
  ctx.addLabel(S, 'faster ↑', 'soft', () => _p.set(PX + 2.8, .9, 0), () => !ctx.stack());
  ctx.addLabel(S, 'larger ↓', 'soft', () => _p.set(PX + 2.8, -1.5, 0), () => !ctx.stack());
  const _p = new THREE.Vector3();

  // logic chip + the FeFET layer that lands on it
  const LX = -3.3, LY = -1.75;
  group.add(box(1.9, .3, 1.9, std(0x2a2a2a, { roughness: .4 }), LX, LY, 0));
  group.add(box(1.3, .08, 1.3, std(0x8d8a85, { roughness: .3, metalness: .5 }), LX, LY + .19, 0));
  ctx.addLabel(S, 'Logic', '', () => _p.set(LX, LY - .45, 1.1));
  const fe = box(1.3, .22, 1.3, std(0x5fcf80, { roughness: .5 }), LX, 4, 0); group.add(fe);
  ctx.addLabel(S, 'FeFET memory, in the logic itself', '', () => _p.set(LX, fe.position.y + .5, 0), i => i === 1 && fe.position.y < 0);

  // data packets hauled between logic and memory
  const r = rng(9), N = 26, packets = [];
  const pm = gloss(C.crimson);
  for (let k = 0; k < N; k++) {
    const m = new THREE.Mesh(sphereGeo, pm); m.scale.setScalar(.07); m.castShadow = true; group.add(m);
    const tier = [3, 3, 3, 4, 1, 1, 3][Math.floor(r() * 7)];
    packets.push({ m, tier, ph: r(), sp: .16 + r() * .1, z: (r() - .5) * 1.0, dir: r() < .5 ? 1 : -1 });
  }
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  let k2 = 0;
  S.update = (dt, t) => {
    const near = S.i === 1; k2 = lerp(k2, near ? 1 : 0, .05);
    fe.position.y = lerp(4, LY + .34, ease(k2));
    for (const T of tiers) T.m.material.color.copy(T.base).lerp(new THREE.Color(0xdedbd5), k2 * .55);
    for (const p of packets) {
      p.ph = (p.ph + dt * p.sp * (1 + k2 * 5)) % 1;
      const u = p.dir > 0 ? p.ph : 1 - p.ph, T = tiers[p.tier];
      a.set(LX, LY + .3, p.z * .8);
      b.set(lerp(PX - T.hw, LX + p.z * .5, k2), lerp(T.yc, LY + .5, k2), p.z);
      c.copy(a).lerp(b, .5); c.y += lerp(2.3 + p.tier * .25, .25, k2);
      const w = 1 - u; p.m.position.set(w * w * a.x + 2 * w * u * c.x + u * u * b.x, w * w * a.y + 2 * w * u * c.y + u * u * b.y, w * w * a.z + 2 * w * u * c.z + u * u * b.z);
      p.m.scale.setScalar(.07 * clamp(Math.sin(u * Math.PI) * 5, 0, 1));
    }
  };
  S.beats = [
    { title: 'Motivation', head: 'Compute keeps waiting on memory.',
      sub: 'AI hardware efficiency, the memory wall, the von Neumann bottleneck: every dot is data hauled between logic and a memory tier. Red tiers forget when the power goes; blue tiers remember but are slow.',
      cam: [0, 1.6, 14], tgt: [0, -.95, 0], m: { cam: [-8, 3.4, 11.5], tgt: [.4, -1, 0], aspect: 1.2 } },
    { title: 'Motivation', head: 'So put dense, non-volatile memory right next to the logic.',
      sub: 'Emerging memories such as the FeFET aim at the green gap: nearly as fast as RAM, as permanent as flash, and built into the transistor itself, so the long haul disappears.',
      cam: [-.6, 1.2, 13], tgt: [-.3, -1.0, 0], m: { cam: [-8, 3.4, 11.5], tgt: [.4, -1, 0], aspect: 1.2 } },
  ];
  return S;
}
