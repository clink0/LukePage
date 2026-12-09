import * as THREE from 'three';
export { THREE };

// One place to change the palette.
export const C = {
  bg: '#faf9f6', ink: 0x151515, crimson: 0x9d2235,
  pos: 0xd9453d, neg: 0x2f55d4,          // + and − charge (also O threefold / fourfold)
  hf: 0x5fcf80,
  up: 0xe59a1f, down: 0x1f8f95,          // polarization up / down
  m: 0x6f6b66, t: 0xd4d1cb, amorph: 0xe8dcc2,
  tin: 0xc9a24a, si: 0xcdd1d4, sio2: 0xf0d79a, sd: 0xb5e2c4, gate: 0x1d1d1d,
};
export const CSS = { up: '#e59a1f', down: '#1f8f95', pos: '#d9453d', neg: '#2f55d4', hf: '#3fae62', crimson: '#9d2235', m: '#6f6b66', t: '#bdb9b2', amorph: '#d9caa6' };
export const BG = new THREE.Color(C.bg), INK = new THREE.Color(0x2a2a2a);

export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
export const backOut = t => { const c = 1.70158; t = clamp(t, 0, 1); return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
export function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export const gauss = r => Math.sqrt(-2 * Math.log(r() + 1e-9)) * Math.cos(6.2832 * r());

export const sphereGeo = new THREE.SphereGeometry(1, 40, 28);
export const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .65, ...o });
export const gloss = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: .35, clearcoat: .6, ...o });

export function makeArrow(len, color, r = .035) {
  const g = new THREE.Group(), m = std(color, { roughness: .5 });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len - r * 6, 16), m); shaft.position.y = (len - r * 6) / 2;
  const head = new THREE.Mesh(new THREE.ConeGeometry(r * 3, r * 6, 20), m); head.position.y = len - r * 3;
  g.add(shaft, head); return g;
}
export function box(w, h, d, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; return m;
}

// Small 2D plotting helper for the side panels (canvas is 2x for retina).
export function plotCtx(canvas) {
  const g = canvas.getContext('2d'); g.setTransform(2, 0, 0, 2, 0, 0);
  g.clearRect(0, 0, canvas.width / 2, canvas.height / 2); g.lineJoin = g.lineCap = 'round';
  return g;
}
export function dot(g, x, y, c, r = 6) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = c; g.fill(); g.lineWidth = 1; g.strokeStyle = '#151515'; g.stroke(); }
