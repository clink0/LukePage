import { THREE, C, rng, gauss, lerp } from './common.js';

// A thin film seen as a grid of columns. Grains nucleate and grow across the grid (columnar through the thickness),
// then each grain takes a phase; orthorhombic cells also carry a polarization so domains can grow inside a grain.
const COL = { a: new THREE.Color(C.amorph), t: new THREE.Color(C.t), m: new THREE.Color(C.m), up: new THREE.Color(C.up), down: new THREE.Color(C.down), hot: new THREE.Color(0xff7a2e) };

export class Film {
  constructor({ nx = 96, nz = 30, cs = .07 } = {}) {
    Object.assign(this, { nx, nz, cs, n: nx * nz, H: .6, grains: [], filled: 0 });
    const geo = new THREE.BoxGeometry(cs, 1, cs); geo.translate(0, .5, 0);
    this.mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: .8 }), this.n);
    this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false;
    this.grain = new Int16Array(this.n); this.pol = new Int8Array(this.n); this.noise = new Float32Array(this.n);
    this.W = nx * cs; this.D = nz * cs; this._m = new THREE.Matrix4(); this._c = new THREE.Color();
    this.reset(1, .6);
  }
  reset(seed, H = .6) {
    this.rand = rng(seed); this.H = H; this.grain.fill(-1); this.pol.fill(0); this.grains = []; this.filled = 0;
    for (let i = 0; i < this.n; i++) this.noise[i] = this.rand();
  }
  nucleate() {
    for (let tries = 0; tries < 30; tries++) {
      const i = Math.floor(this.rand() * this.n); if (this.grain[i] >= 0) continue;
      const g = { id: this.grains.length, phase: 't', s: this.rand() < .5 ? 1 : -1, tint: (this.rand() - .5) * .1, cells: [i], hk: 1, hT: 1, f: Math.exp(.33 * gauss(this.rand)) };
      this.grains.push(g); this.grain[i] = g.id; this.filled++; return g;
    }
  }
  neighbours(i, fn) { const x = i % this.nx; if (x > 0) fn(i - 1); if (x < this.nx - 1) fn(i + 1); if (i >= this.nx) fn(i - this.nx); if (i < this.n - this.nx) fn(i + this.nx); }
  grow(p) {
    if (this.filled === this.n || !this.grains.length) return;
    const add = [];
    for (let i = 0; i < this.n; i++) {
      if (this.grain[i] >= 0) continue; let g = -1, k = 0;
      this.neighbours(i, j => { if (this.grain[j] >= 0 && this.rand() < 1 / ++k) g = this.grain[j]; });
      if (g >= 0 && this.rand() < p) add.push(i, g);
    }
    for (let a = 0; a < add.length; a += 2) { this.grain[add[a]] = add[a + 1]; this.grains[add[a + 1]].cells.push(add[a]); this.filled++; }
  }
  finish() { let guard = 0; while (this.filled < this.n && guard++ < 400) this.grow(1); }
  setPhase(g, phase, swell = 1) { g.phase = phase; g.hT = swell; if (phase === 'o') for (const i of g.cells) this.pol[i] = g.s; }
  fractions() {
    const f = { a: this.n - this.filled, t: 0, m: 0, o: 0 }; for (const g of this.grains) f[g.phase] += g.cells.length;
    for (const k in f) f[k] /= this.n; return f;
  }
  // repaint colours + heights. heat 0..1 glows the film; value(g) optionally overrides colour per grain.
  paint(heat = 0) {
    const { nx, cs, _m, _c, grain, grains } = this, x0 = -this.W / 2 + cs / 2, z0 = -this.D / 2 + cs / 2;
    for (const g of grains) g.hk = lerp(g.hk, g.hT, .06);
    for (let i = 0; i < this.n; i++) {
      const gi = grain[i], x = i % nx, z = (i / nx) | 0; let h = this.H;
      if (gi < 0) _c.copy(COL.a).offsetHSL(0, 0, (this.noise[i] - .5) * .07);
      else {
        const g = grains[gi]; h *= g.hk;
        _c.copy(g.phase === 'o' ? (this.pol[i] > 0 ? COL.up : COL.down) : COL[g.phase]).offsetHSL(0, 0, g.tint);
        if ((x < nx - 1 && grain[i + 1] !== gi && grain[i + 1] >= 0) || (i + nx < this.n && grain[i + nx] !== gi && grain[i + nx] >= 0)) _c.multiplyScalar(.62);   // grain boundary
        else if (g.phase === 'o' && ((x < nx - 1 && grain[i + 1] === gi && this.pol[i + 1] !== this.pol[i]) || (i + nx < this.n && grain[i + nx] === gi && this.pol[i + nx] !== this.pol[i]))) _c.multiplyScalar(.82);   // domain wall
      }
      if (heat > 0) _c.lerp(COL.hot, heat * .42);
      this.mesh.setColorAt(i, _c);
      _m.makeScale(1, h, 1).setPosition(x0 + x * cs, 0, z0 + z * cs); this.mesh.setMatrixAt(i, _m);
    }
    this.mesh.instanceColor.needsUpdate = true; this.mesh.instanceMatrix.needsUpdate = true;
  }
  // flat heat-map tiles (one per column) coloured by a per-grain value in 0..1
  overlay(value, lo = 0xffffff, hi = C.crimson) {
    const geo = new THREE.BoxGeometry(this.cs, .02, this.cs), mesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial(), this.n);
    const a = new THREE.Color(lo), b = new THREE.Color(hi), c = new THREE.Color(), x0 = -this.W / 2 + this.cs / 2, z0 = -this.D / 2 + this.cs / 2;
    for (let i = 0; i < this.n; i++) {
      this._m.makeTranslation(x0 + (i % this.nx) * this.cs, 0, z0 + ((i / this.nx) | 0) * this.cs); mesh.setMatrixAt(i, this._m);
      mesh.setColorAt(i, c.copy(a).lerp(b, value(this.grains[this.grain[i]])));
    }
    mesh.frustumCulled = false; return mesh;
  }
}
