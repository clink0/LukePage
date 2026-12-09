'use client';

import { useEffect, useRef } from 'react';

// A polycrystalline ferroelectric film seen from above: a field of dipoles grouped into grains,
// each grain with its own polar axis. Every so often one grain nucleates a reversed domain at a
// random point and the flip sweeps outward through it, the way nucleation-limited switching works.

type Grain = { x: number; y: number; tilt: number; s: number; t0: number; nx: number; ny: number };
type Dipole = { x: number; y: number; g: number; a: number; from: number; start: number; flash: number };

const SPACING = 34;
const GRAIN = 150;
const FRONT_SPEED = 260;   // px/s, how fast a switching front crosses a grain
const FLIP_TIME = 0.35;    // s, one dipole's reversal
const UP = '245, 158, 11';  // amber-500
const DOWN = '34, 211, 238'; // cyan-400

export default function DipoleBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let W = 0, H = 0, grains: Grain[] = [], dipoles: Dipole[] = [];
    let raf = 0, now = 0, last = 0, nextEvent = 0.6;

    const build = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth; H = window.innerHeight;
      canvas.width = W * dpr; canvas.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      grains = [];
      for (let y = -GRAIN / 2; y < H + GRAIN; y += GRAIN)
        for (let x = -GRAIN / 2; x < W + GRAIN; x += GRAIN)
          grains.push({
            x: x + (Math.random() - 0.5) * GRAIN * 0.8,
            y: y + (Math.random() - 0.5) * GRAIN * 0.8,
            tilt: (Math.random() - 0.5) * 0.9,
            s: Math.random() < 0.5 ? 1 : -1,
            t0: -1e9, nx: 0, ny: 0,
          });

      dipoles = [];
      for (let y = SPACING / 2; y < H; y += SPACING)
        for (let x = SPACING / 2; x < W; x += SPACING) {
          let g = 0, best = Infinity;
          grains.forEach((G, i) => {
            const d = (G.x - x) ** 2 + (G.y - y) ** 2;
            if (d < best) { best = d; g = i; }
          });
          dipoles.push({ x, y, g, a: grains[g].s, from: grains[g].s, start: Infinity, flash: 0 });
        }
    };

    // Reverse one grain: pick a nucleation point inside it and schedule each dipole by its distance.
    const nucleate = () => {
      const g = Math.floor(Math.random() * grains.length);
      const members = dipoles.filter(d => d.g === g);
      if (!members.length) return;
      const seed = members[Math.floor(Math.random() * members.length)];
      const G = grains[g];
      G.s = -G.s; G.t0 = now; G.nx = seed.x; G.ny = seed.y;
      for (const d of members) {
        d.from = d.a;
        d.start = now + Math.hypot(d.x - seed.x, d.y - seed.y) / FRONT_SPEED;
      }
    };

    const draw = () => {
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, W, H);
      const paths = { up: new Path2D(), down: new Path2D() };
      const flashes: Dipole[] = [];

      for (const d of dipoles) {
        const G = grains[d.g];
        if (now >= d.start) {
          const k = Math.min(1, (now - d.start) / FLIP_TIME);
          // the dipole shrinks through zero and grows back reversed, it does not rotate
          d.a = d.from + (G.s - d.from) * (0.5 - 0.5 * Math.cos(Math.PI * k));
          if (k >= 1) { d.start = Infinity; d.a = G.s; d.flash = 1; }
        }
        d.flash = Math.max(0, d.flash - 0.02);
        if (d.flash > 0) flashes.push(d);

        const L = 10 * d.a;
        const ux = Math.sin(G.tilt) * L, uy = -Math.cos(G.tilt) * L;
        const p = d.a >= 0 ? paths.up : paths.down;
        p.moveTo(d.x - ux, d.y - uy);
        p.lineTo(d.x + ux, d.y + uy);
        // arrowhead at the tip, sized with the arrow so it vanishes mid-flip
        const hx = ux * 0.45, hy = uy * 0.45;
        p.moveTo(d.x + ux - hx - hy * 0.7, d.y + uy - hy + hx * 0.7);
        p.lineTo(d.x + ux, d.y + uy);
        p.lineTo(d.x + ux - hx + hy * 0.7, d.y + uy - hy - hx * 0.7);
      }

      ctx.lineWidth = 1.4;
      ctx.lineCap = 'round';
      ctx.strokeStyle = `rgba(${UP}, 0.55)`; ctx.stroke(paths.up);
      ctx.strokeStyle = `rgba(${DOWN}, 0.45)`; ctx.stroke(paths.down);

      for (const d of flashes) {
        ctx.fillStyle = `rgba(${d.a >= 0 ? UP : DOWN}, ${0.25 * d.flash})`;
        ctx.beginPath(); ctx.arc(d.x, d.y, 9, 0, Math.PI * 2); ctx.fill();
      }

      // the nucleation site glows briefly when a grain starts to switch
      for (const G of grains) {
        const age = now - G.t0;
        if (age < 0 || age > 0.9) continue;
        ctx.strokeStyle = `rgba(255, 255, 255, ${0.5 * (1 - age / 0.9)})`;
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(G.nx, G.ny, 4 + age * FRONT_SPEED * 0.35, 0, Math.PI * 2); ctx.stroke();
      }
    };

    const frame = (t: number) => {
      const sec = t / 1000;
      now += Math.min(0.05, last ? sec - last : 0);
      last = sec;
      if (now >= nextEvent) { nucleate(); nextEvent = now + 0.35 + Math.random() * 1.1; }
      draw();
      raf = requestAnimationFrame(frame);
    };

    const onResize = () => { build(); if (reduceMotion) draw(); };
    window.addEventListener('resize', onResize);
    build();
    if (reduceMotion) draw();
    else raf = requestAnimationFrame(frame);

    return () => {
      window.removeEventListener('resize', onResize);
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 z-0 pointer-events-none opacity-40"
    />
  );
}
