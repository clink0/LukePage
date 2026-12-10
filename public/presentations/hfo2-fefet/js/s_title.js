import { THREE, rng } from './common.js';
import { buildDevice } from './device.js';

export default function (ctx) {
  const group = new THREE.Group();
  const dev = buildDevice({ seed: 11 }); group.add(dev.group); dev.group.position.y = -.2;
  const r = rng(4); let acc = 0;
  return {
    group, floorY: -1.6,
    beats: [{ hero: true, cam: [6.5, 4.2, 9.5], tgt: [0, 0, 0], shift: -300, m: { aspect: 1.3 } }],
    update(dt) {           // grains idly flip so the title is alive
      acc += dt; if (acc > .9) { acc = 0; const G = dev.live[Math.floor(r() * dev.live.length)]; dev.setState(G, -G.s); }
    },
  };
}
