import { THREE, C, CSS, std, box, rng, clamp, lerp, ease, plotCtx } from './common.js';
import { Film } from './film.js';

// Crystallization of amorphous HfO2 during an anneal, with and without a TiN cap.
// Grain map: random nucleation + growth. Phase on cooling: a qualitative model of the trends reported in the
// literature (big grains, thick films, hot anneals -> monoclinic; a clamping TiN cap keeps the orthorhombic phase).
export default function (ctx) {
  const group = new THREE.Group(), S = { group, floorY: -.9 };
  const P = { T: 600, thk: 10 }; let seed = 3;
  const filmH = () => .2 + P.thk * .026;
  const sig = x => 1 / (1 + Math.exp(-x));

  function mkFilm(cap) {
    const film = new Film({ nx: 52, nz: 40, cs: .07 }), g = new THREE.Group(); g.add(film.mesh);
    g.add(box(film.W + .3, .3, film.D + .3, std(C.si), 0, -.16, 0));
    const capM = box(film.W, .16, film.D, new THREE.MeshPhysicalMaterial({ color: C.tin, roughness: .3, metalness: .35, transparent: true, opacity: .4, depthWrite: false }));
    capM.castShadow = false; capM.visible = cap; g.add(capM); group.add(g);
    const F = { film, cap, capM, g, state: 'idle', t: 0, acc: 0, heat: 0, drop: 1, dec: null, sched: [] };
    film.reset(seed, filmH()); film.paint(); return F;
  }
  const A = mkFilm(true), B = mkFilm(false), films = [A, B];

  function run(F, sd) {
    F.film.reset(sd, filmH()); F.dec = rng(sd * 7 + 1); F.state = 'heat'; F.t = 0; F.acc = 0; F.sched = [];
  }
  function runAll(newSeed = true) { if (newSeed) seed++; for (const F of films) if (F.g.visible) run(F, seed); }

  function decide(F) {
    const gs = F.film.grains, mean = F.film.filled / Math.max(1, gs.length);
    F.sched = gs.map(g => {
      const s = Math.max(.05, g.cells.length / mean * g.f), u1 = F.dec(), u2 = F.dec(), u3 = F.dec();
      const pm = sig(-.4 + 1.2 * Math.log(s) + .17 * (P.thk - 10) + .0045 * (P.T - 650) + (F.cap ? -2.8 : 1.3));
      const po = sig(.9 + 1.1 * Math.log(s) + (F.cap ? 1.3 : -1.0) - .06 * (P.thk - 10));
      return { g, ph: u1 < pm ? 'm' : u2 < po ? 'o' : 't', at: .25 + 1.7 * u3, done: false };
    });
  }
  function step(F, dt) {
    const fm = F.film; F.t += dt;
    if (F.state === 'heat') { F.heat = Math.min(1, F.t / 1.1); if (F.t > 1.1) { F.state = 'grow'; F.t = 0; } }
    else if (F.state === 'grow') {
      F.acc += dt;
      while (F.acc > .05) {
        F.acc -= .05;
        const lam = P.T < 430 ? 0 : 13 * Math.pow((P.T - 430) / 220, 1.3) * .05;
        if (fm.rand() < lam) fm.nucleate();
        fm.grow(clamp((P.T - 400) / 450, 0, 1) * .55);
      }
      if ((fm.filled === fm.n && F.t > .4) || F.t > 6) { F.state = 'cool'; F.t = 0; decide(F); }
    } else if (F.state === 'cool') {
      F.heat = Math.max(0, 1 - F.t / 2.1);
      for (const s of F.sched) if (!s.done && F.t > s.at) {
        s.done = true; if (s.ph === 't') continue;
        fm.setPhase(s.g, s.ph, s.ph === 'm' && !F.cap ? 1.08 : 1); s.g.hk = 1.13;
      }
      if (F.t > 2.3) { F.state = 'done'; F.heat = 0; }
    }
  }

  const panel = ctx.makePanel(`
    <canvas width="800" height="440" style="height:220px"></canvas>
    <div class="row"><span style="width:118px">Anneal temperature</span><input type="range" class="T" min="350" max="1000" step="10" value="600"><b class="Tv" style="width:62px;text-align:right"></b></div>
    <div class="row"><span style="width:118px">Film thickness</span><input type="range" class="thk" min="5" max="30" step="1" value="10"><b class="thv" style="width:62px;text-align:right"></b></div>
    <div class="row" style="margin-top:16px"><button class="go on">Anneal again</button><span>Each run grows a new random grain map.</span></div>
    <div class="row" style="margin-top:16px"><span class="chip"><i class="sq" style="background:${CSS.amorph}"></i>amorphous</span><span class="chip"><i class="sq" style="background:${CSS.t}"></i>t-phase</span>
      <span class="chip"><i class="sq" style="background:${CSS.m}"></i>m-phase</span><span class="chip"><i class="sq" style="background:${CSS.up}"></i><i class="sq" style="background:${CSS.down};margin-left:-4px"></i>o-phase (P up / down)</span></div>`);
  const cv = panel.querySelector('canvas'), Tin = panel.querySelector('.T'), thin = panel.querySelector('.thk');
  const sync = () => { P.T = +Tin.value; P.thk = +thin.value; panel.querySelector('.Tv').textContent = P.T + ' °C'; panel.querySelector('.thv').textContent = P.thk + ' nm'; };
  sync();
  Tin.addEventListener('input', sync);
  thin.addEventListener('input', () => { sync(); for (const F of films) if (F.state === 'idle') { F.film.H = filmH(); } });
  Tin.addEventListener('change', () => runAll()); thin.addEventListener('change', () => runAll());
  panel.querySelector('.go').addEventListener('click', () => runAll());

  function draw() {
    const g = plotCtx(cv), W = 400; const cur = Math.round(25 + Math.max(A.heat, B.heat) * (P.T - 25));
    const busy = films.some(F => F.g.visible && F.state !== 'done' && F.state !== 'idle');
    const stage = { idle: 'as deposited', heat: 'heating', grow: 'crystallizing as t-phase', cool: 'cooling: grains transform', done: 'done' }[A.state];
    g.fillStyle = '#6d6a66'; g.font = '13px system-ui, sans-serif'; g.fillText('Film temperature', 0, 14);
    g.fillStyle = busy && cur > 60 ? '#c4521c' : '#151515'; g.font = '600 34px system-ui, sans-serif'; g.fillText(`${cur} °C`, 0, 52);
    g.fillStyle = '#6d6a66'; g.font = '13px system-ui, sans-serif'; g.fillText(stage, 160, 50);
    const rows = films.filter(F => F.g.visible);
    rows.forEach((F, r) => {
      const y = 86 + r * 64, f = F.film.fractions();
      g.fillStyle = '#151515'; g.font = '600 13px system-ui, sans-serif'; g.fillText(F.cap ? 'With TiN cap' : 'No cap', 0, y);
      let x = 0; const bw = W - 4;
      for (const [k, col] of [['o', CSS.up], ['t', CSS.t], ['m', CSS.m], ['a', CSS.amorph]]) {
        const w = f[k] * bw; g.fillStyle = col; g.fillRect(x, y + 8, w, 22);
        if (w > 34) { g.fillStyle = k === 'm' ? '#fff' : '#151515'; g.font = '12px system-ui, sans-serif'; g.fillText(`${k === 'a' ? 'am' : k} ${Math.round(f[k] * 100)}%`, x + 5, y + 23); }
        x += w;
      }
      g.strokeStyle = '#cfcac2'; g.lineWidth = 1; g.strokeRect(.5, y + 8.5, bw, 22);
    });
  }

  const _l = new THREE.Vector3();
  // above the back edge of each film; just behind it, low, when the films are stacked front to back
  const tag = F => vert ? _l.set(F.g.position.x, filmH() + .35, F.g.position.z - F.film.D / 2 - .25) : _l.set(F.g.position.x, filmH() + 1.5, -1.4);
  ctx.addLabel(S, 'With TiN cap', '', () => tag(A), i => i > 0);
  ctx.addLabel(S, 'No cap', '', () => tag(B), i => i > 0);
  ctx.addLabel(S, 'TiN', 'soft', () => _l.set(A.g.position.x + A.film.W / 2 + .35, A.capM.position.y, 1.4), i => i === 0 && A.drop < .05);
  ctx.addLabel(S, 'HfO₂', 'soft', () => _l.set(A.g.position.x + A.film.W / 2 + .4, filmH() / 2, 1.4), i => i === 0);
  ctx.addLabel(S, 'Si', 'soft', () => _l.set(A.g.position.x + A.film.W / 2 + .4, -.16, 1.4), i => i === 0);

  let hold = 0;
  S.update = (dt) => {
    for (const F of films) {
      if (!F.g.visible) continue;
      F.drop = Math.max(0, F.drop - dt / 1.1);
      F.lift = lerp(F.lift || 0, F.state === 'done' ? 1 : 0, .04);       // lift the cap off afterwards to show the grains
      F.capM.position.y = F.film.H + .08 + .02 + ease(F.drop) * 2.8 + F.lift * 1.1;
      F.capM.material.opacity = .4 * (1 - F.drop * .6) * (1 - .7 * F.lift);
      step(F, dt); F.film.paint(F.heat);
    }
    if (hold > 0 && (hold -= dt) <= 0) runAll(false);
    draw();
  };
  let vert = false;
  const place = two => {
    vert = two && ctx.stack();
    B.g.visible = two;
    A.g.position.set(two && !vert ? -2.1 : 0, 0, vert ? -1.75 : 0);
    B.g.position.set(vert ? 0 : 2.1, 0, vert ? 1.75 : 0);
  };
  S.onLayout = () => place(B.g.visible);
  const layout = two => () => {
    place(two);
    for (const F of films) { F.drop = 1; F.state = 'idle'; F.heat = 0; F.film.reset(seed, filmH()); F.film.paint(); }
    hold = 1.3;
  };
  const T = 'Crystallizing HfO₂';
  S.beats = [
    { title: T, head: 'The film goes down amorphous, then a TiN cap goes on top.',
      sub: 'During the anneal, crystallites nucleate at random and grow until they meet, all in the high-temperature tetragonal phase. The interesting part happens on cooling.',
      cam: [0, 5.6, 7.4], tgt: [0, 0, 0], panel, enter: layout(false) },
    { title: T, head: 'On cooling, each grain picks a phase. The cap decides which.',
      sub: 'Same grain map, same anneal. Without a cap, grains relax to monoclinic and swell (the raised columns). Under TiN they are clamped, the swelling is blocked, and most land in the polar orthorhombic phase with random up/down domains. The cap lifts off at the end so you can look.',
      cam: [0, 8.0, 12.2], tgt: [0, 0, .3], shift: 160, m: { cam: [0, 10.5, 5.4], tgt: [0, 0, .1], aspect: 1.15, fit: .85 }, panel, enter: layout(true) },
    { title: T, head: 'The window is narrow. Try to leave it.',
      sub: 'Thick films and hot anneals grow big grains that turn monoclinic even under the cap. Anneal too cold and the film never finishes crystallizing. Thin, capped, around 500–650 °C is the sweet spot. This is a qualitative model of the reported trends, not a fit.',
      cam: [0, 8.0, 12.2], tgt: [0, 0, .3], shift: 160, m: { cam: [0, 10.5, 5.4], tgt: [0, 0, .1], aspect: 1.15, fit: .85 }, panel, enter: layout(true) },
  ];
  return S;
}
