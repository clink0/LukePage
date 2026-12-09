'use client';

import { useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import DipoleBackground from '@/components/DipoleBackground';
import { Heading, Text, Mono } from '@/components/ui/Typography';

// ─── MEDIA CONFIG ────────────────────────────────────────────
const PRESENTATION_SRC   = '/presentations/hfo2-fefet/index.html';
const POSTER_SRC         = '/media/fefet/presentation-poster.jpg';
const MEMORY_PYRAMID_SRC = '/media/fefet/memory-pyramid.png';
const POL_STATES_SRC     = '/media/fefet/polarization-states.png';
const PHASE_T_SRC        = '/media/fefet/phase-tetragonal.png';
const PHASE_M_SRC        = '/media/fefet/phase-monoclinic.png';
const PHASE_O_SRC        = '/media/fefet/phase-orthorhombic.png';
const PHASE_LEGEND_SRC   = '/media/fefet/phase-legend.png';
const CRYSTAL_SRC        = '/media/fefet/crystallization-under-tin.png';
const CRYSTAL_LEGEND_SRC = '/media/fefet/crystallization-legend.png';
const GRAINS_SRC         = '/media/fefet/grains.png';
const KINETICS_SRC       = '/media/fefet/switching-kinetics.png';
const MEMORY_WINDOW_SRC  = '/media/fefet/memory-window.png';
const SYNAPSE_SRC        = '/media/fefet/synapse.png';
const TIMELINE_SRC       = '/media/fefet/timeline.png';
// ─────────────────────────────────────────────────────────────

function MediaFrame({
  src,
  alt,
  caption,
  legend,
}: {
  src: string;
  alt: string;
  caption: string;
  legend?: string;
}) {
  return (
    <div className="rounded-lg overflow-hidden border border-amber-900/40 bg-white p-2 mb-3">
      <a href={src} target="_blank" rel="noopener noreferrer" title="Open full size">
        <img src={src} alt={alt} className="w-full h-auto cursor-zoom-in" />
      </a>
      {legend && <img src={legend} alt="" className="w-full max-w-xl h-auto mx-auto mt-2" />}
      {caption && (
        <Mono className="text-amber-500 text-xl block text-center mt-2 normal-case tracking-normal">{caption}</Mono>
      )}
    </div>
  );
}

function Section({ id, label, children }: { id?: string; label: string; children: ReactNode }) {
  return (
    <section id={id} className="mb-20 grid grid-cols-1 md:grid-cols-[220px_1fr] gap-8">
      <div className="text-right hidden md:block">
        <Mono className="text-neutral-400 block sticky top-32">{label}</Mono>
      </div>
      <div>{children}</div>
    </section>
  );
}

const W = ({ children }: { children: ReactNode }) => <strong className="text-white">{children}</strong>;

function PresentationEmbed() {
  const [live, setLive] = useState(false);
  const frameRef = useRef<HTMLIFrameElement>(null);

  return (
    <div>
      <div className="relative w-full aspect-video rounded-lg overflow-hidden border border-amber-900/50 bg-[#faf9f6] shadow-[0_0_60px_-20px_rgba(245,158,11,0.35)]">
        {live ? (
          <iframe
            ref={frameRef}
            src={PRESENTATION_SRC}
            title="Hafnium Oxide FeFETs, interactive 3D presentation"
            className="absolute inset-0 w-full h-full"
            allow="fullscreen"
            onLoad={() => frameRef.current?.contentWindow?.focus()}
          />
        ) : (
          <>
            <img src={POSTER_SRC} alt="" className="absolute inset-0 w-full h-full object-cover" />
            {/* tablet and up: launch in place */}
            <button
              type="button"
              onClick={() => setLive(true)}
              className="group absolute inset-0 w-full h-full cursor-pointer hidden md:block"
              aria-label="Launch the interactive presentation"
            >
              <span className="absolute inset-0 bg-black/35 group-hover:bg-black/20 transition-colors" />
              <span className="absolute inset-0 flex flex-col items-center justify-center gap-4">
                <span className="flex items-center justify-center w-20 h-20 rounded-full bg-amber-500 text-black text-3xl pl-1 shadow-lg group-hover:scale-110 transition-transform">
                  ▶
                </span>
                <Mono className="text-white bg-black/60 px-3 py-1 rounded">Launch presentation</Mono>
              </span>
            </button>
            {/* phones: an embed this small is unusable, so open it on its own page */}
            <a
              href={PRESENTATION_SRC}
              target="_blank"
              rel="noopener noreferrer"
              className="absolute inset-0 flex items-center justify-center bg-black/45 md:hidden"
            >
              <span className="font-mono text-lg text-black bg-amber-500 px-4 py-2 rounded-full shadow-lg">Open anyway ↗</span>
            </a>
          </>
        )}
      </div>

      <div className="md:hidden mt-3 border border-amber-900/40 bg-neutral-950/80 rounded-lg p-4">
        <Text className="text-neutral-300 text-lg">
          The presentation is built for a laptop or desktop screen. On a phone it works best turned sideways.
        </Text>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
        <Mono className="text-neutral-400 normal-case tracking-normal text-lg pointer-coarse:hidden">
          Space / → next · Shift+Space / ← back · drag to orbit · click the dots to jump
        </Mono>
        <Mono className="text-neutral-400 normal-case tracking-normal text-lg hidden pointer-coarse:inline">
          Tap ‹ › to change slides · drag to orbit · pinch to zoom
        </Mono>
        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => {
              if (!live) setLive(true);
              // the iframe mounts on the next render when launching from the button
              requestAnimationFrame(() => frameRef.current?.requestFullscreen?.());
            }}
            className="hidden md:inline-block whitespace-nowrap font-mono text-lg px-3 py-1 rounded border border-amber-900/60 text-amber-400 hover:bg-amber-900/30 transition-colors"
          >
            Fullscreen
          </button>
          <a
            href={PRESENTATION_SRC}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden md:inline-block whitespace-nowrap font-mono text-lg px-3 py-1 rounded border border-neutral-700 text-neutral-300 hover:text-amber-400 hover:border-amber-900/60 transition-colors"
          >
            Open in new tab ↗
          </a>
        </div>
      </div>
    </div>
  );
}

export default function HfO2FeFETPage() {
  return (
    <main className="min-h-screen w-full bg-black text-white relative overflow-x-hidden selection:bg-amber-500/30">

      {/* 1. Background */}
      <DipoleBackground />

      {/* 2. Navigation */}
      <nav className="fixed top-0 left-0 w-full p-8 z-50 flex justify-between items-center mix-blend-difference">
        <Link href="/">
          <Text as="span" className="text-xl font-bold tracking-tighter hover:text-amber-400 transition-colors">
            Luke Bray
          </Text>
        </Link>
        <Link href="/projects">
          <Mono className="text-neutral-400 hover:text-amber-400 hover:underline transition-colors">
            {'// Return to Archives'}
          </Mono>
        </Link>
      </nav>

      {/* 3. Main Content */}
      <article className="relative z-10 pt-32 pb-20 px-4">

        {/* Header */}
        <header className="max-w-4xl mx-auto mb-16 border-b border-amber-900/50 pb-12">
          <div className="flex items-center gap-4 mb-6 flex-wrap">
            <Mono color="amber">REF-07 // HFO2 FEFET</Mono>
            <span className="text-neutral-500">|</span>
            <Mono className="text-neutral-400">TERM PAPER // FALL 2026</Mono>
          </div>

          <Heading variant="h1" className="text-5xl md:text-7xl mb-6">
            Hafnium Oxide <br/>
            <span className="text-neutral-300 font-bold tracking-normal">FeFETs</span>
          </Heading>

          <Text className="text-xl md:text-2xl text-amber-300 font-mono leading-relaxed max-w-2xl">
            A ferroelectric layer in the gate turns an ordinary transistor into nonvolatile memory. A
            ~10 nm film of HfO₂ is what made that practical.
          </Text>

          {/* Stat bar */}
          <div className="mt-10 grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { val: '~10', unit: 'nm',     label: 'Film Thickness' },
              { val: '≈1',  unit: 'MV/cm',  label: 'Coercive Field' },
              { val: '10–25', unit: 'µC/cm²', label: 'Remanent Polarization' },
              { val: '>64', unit: '',       label: 'Threshold Levels' },
            ].map(({ val, unit, label }) => (
              <div key={label} className="border border-amber-900/30 bg-neutral-950/60 p-4 rounded">
                <div className="text-2xl font-bold text-amber-400 font-mono whitespace-nowrap">
                  {val}{unit && <span className="text-base font-normal text-amber-500/80 ml-1">{unit}</span>}
                </div>
                <Mono className="text-neutral-300 mt-1">{label}</Mono>
              </div>
            ))}
          </div>
        </header>

        {/* 00, Presentation (wider than the article so the 3D scenes have room) */}
        <section className="max-w-6xl mx-auto mb-24">
          <div className="flex items-baseline justify-between gap-4 mb-4 flex-wrap">
            <Heading variant="h3">Interactive Presentation</Heading>
            <Mono className="text-neutral-500 text-lg">00__PRESENTATION</Mono>
          </div>
          <PresentationEmbed />
          <Text className="text-neutral-400 mt-6 max-w-4xl">
            The talk for this paper is a 3D site instead of a slide deck. Nine scenes build the story
            one idea at a time: the memory wall, dipoles and their field lines, a hysteresis loop
            built out of individual grains, the three crystal phases of HfO₂, crystallization under a
            TiN cap, nucleation-limited switching, the FeFET as a synapse, and a compute-in-memory
            crossbar. Everything on screen can be clicked, dragged or flipped.
          </Text>
        </section>

        <div className="max-w-4xl mx-auto">

          {/* 01, Motivation */}
          <Section label="01__MEMORY">
            <Heading variant="h3" className="mb-4">The Memory Wall</Heading>
            <Text className="text-neutral-400 mb-4">
              AI workloads are limited by memory more than by math. Moving weights between memory and
              logic costs more energy and time than the multiply itself, and that demand is a big part
              of the current memory shortage. Fast memories (SRAM, DRAM) sit next to the processor but
              are volatile and low density; dense, nonvolatile storage sits far away and is slow, and
              embedded flash is hard to scale below the 28 nm node.
            </Text>
            <Text className="text-neutral-400 mb-6">
              A <W>ferroelectric field-effect transistor (FeFET)</W> puts a layer of ferroelectric
              material in the gate of a MOSFET. A field sets the layer&apos;s polarization, so a write
              drives no current through the device, and the stored state shows up as a shift in
              threshold voltage that can be read without disturbing it: fast, low energy,
              nonvolatile and nondestructive.
            </Text>
            <MediaFrame
              src={MEMORY_PYRAMID_SRC}
              alt="Memory hierarchy pyramid from fast volatile SRAM near the processor down to dense nonvolatile storage, with emerging nonvolatile memories filling the gap"
              caption="Memory hierarchy, and the gap FeFETs target"
            />
          </Section>

          {/* 02, Ferroelectricity */}
          <Section label="02__PHYSICS">
            <Heading variant="h3" className="mb-4">Why HfO₂ Is Ferroelectric</Heading>
            <Text className="text-neutral-400 mb-4">
              A ferroelectric keeps a polarization with no field applied (the remanent polarization,
              P<sub>r</sub>) and flips it when a field larger than the coercive field E<sub>c</sub>{' '}
              points the other way. Sweeping the field back and forth traces the hysteresis loop.
            </Text>
            <Text className="text-neutral-400 mb-4">
              Bulk HfO₂ never does this. At room temperature it is <W>monoclinic</W>, which is
              centrosymmetric and nonpolar. Thin, doped films can instead form the polar{' '}
              <W>orthorhombic phase (Pca2₁)</W>, where the threefold-coordinated oxygen ions sit off
              center and have two stable positions. A field above E<sub>c</sub> pushes them from one
              to the other and reverses the cell&apos;s dipole. For HfO₂, E<sub>c</sub> ≈ 1 MV/cm
              (high next to perovskites, which helps retention) and P<sub>r</sub> ≈ 10–25 µC/cm².
            </Text>
            <Text className="text-neutral-400 mb-6">
              Ferroelectric HfO₂ was reported in 2011, and HfO₂ has been in fabs as the high-k gate
              dielectric since 2007. That combination (ferroelectric at ~10 nm, already
              CMOS-compatible) is why it displaced the perovskites, which needed films at least 100 nm
              thick and noble-metal electrodes.
            </Text>
            <div className="space-y-4">
              <MediaFrame
                src={POL_STATES_SRC}
                alt="Orthorhombic Pca21 unit cell of HfO2 in its polarization-up and polarization-down states; the threefold oxygen ions shift along c while hafnium and fourfold oxygen stay fixed"
                caption="Pca2₁ cell, P up and P down: only the red oxygens move"
              />
              <div className="rounded-lg overflow-hidden border border-amber-900/40 bg-white p-2 mb-3">
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { src: PHASE_T_SRC, name: 't-phase', group: 'P4₂/nmc' },
                    { src: PHASE_M_SRC, name: 'm-phase', group: 'P2₁/c' },
                    { src: PHASE_O_SRC, name: 'o-phase', group: 'Pca2₁' },
                  ].map(p => (
                    <figure key={p.name} className="text-center">
                      <img src={p.src} alt={`HfO2 ${p.name} unit cell (${p.group})`} className="w-full h-auto" />
                      <figcaption className="font-mono text-neutral-800 text-base mt-1">
                        {p.name} <span className="text-neutral-500">{p.group}</span>
                      </figcaption>
                    </figure>
                  ))}
                </div>
                <img src={PHASE_LEGEND_SRC} alt="" className="w-full max-w-lg h-auto mx-auto mt-3" />
                <Mono className="text-amber-500 text-xl block text-center mt-2 normal-case tracking-normal">
                  The three phases a film can crystallize into; only o is polar
                </Mono>
              </div>
            </div>
          </Section>

          {/* 03, Crystallization */}
          <Section label="03__ANNEAL">
            <Heading variant="h3" className="mb-4">Crystallizing Under a TiN Cap</Heading>
            <Text className="text-neutral-400 mb-4">
              The recipe from Böscke&apos;s thesis: deposit a <W>~10 nm</W> HfO₂ film with a little Si
              dopant, cap it with <W>titanium nitride</W>, then anneal. The film goes down amorphous
              and crystallizes as the tetragonal phase when heated. Small grains help, since surface
              energy favors the compact t and o phases over m, and the dopant pushes the balance
              further the same way.
            </Text>
            <Text className="text-neutral-400 mb-6">
              On cooling, HfO₂ would normally transform from tetragonal to monoclinic, and that
              transformation needs extra volume. The cap clamps the film so it has no room to expand,
              and most grains fall into the orthorhombic phase instead.
            </Text>
            <MediaFrame
              src={CRYSTAL_SRC}
              legend={CRYSTAL_LEGEND_SRC}
              alt="Four cross-sections of a TiN/HfO2/SiO2/Si stack: amorphous as deposited, tetragonal nuclei growing during anneal, the cap blocking the tetragonal-to-monoclinic expansion on cooling, and mostly orthorhombic grains at room temperature"
              caption="As deposited → anneal → cooling → room temperature"
            />
          </Section>

          {/* 04, Switching */}
          <Section label="04__SWITCHING">
            <Heading variant="h3" className="mb-4">Grains, Domains &amp; Nucleation</Heading>
            <Text className="text-neutral-400 mb-4">
              A real film is not one crystal. It is a mix of o-, m- and t-phase grains, each{' '}
              <W>~10–30 nm</W> across, with their polar axes pointing every which way. Each o-phase
              grain holds at least one domain, domain walls rarely cross grain boundaries, and so each
              grain switches on its own. The nonpolar m and t grains never switch.
            </Text>
            <Text className="text-neutral-400 mb-4">
              Switching starts with a <W>nucleation</W> event, and once a grain nucleates it reverses
              quickly. Under the nucleation-limited switching (NLS) model, the switching time depends
              exponentially on voltage: a small step up in write voltage switches orders of magnitude
              faster. A pulse that is too short or too weak flips only part of the film, which leaves a
              net polarization in between the two extremes. That gives the device as many states as it
              has grains.
            </Text>
            <Text className="text-neutral-400 mb-6">
              The catch is scaling. When the gate shrinks toward the size of a single grain, the
              in-between states disappear and the one remaining nucleation event is random, which adds
              device-to-device variability.
            </Text>
            <div className="space-y-4">
              <MediaFrame
                src={GRAINS_SRC}
                alt="Polycrystalline HfO2 film made of o-phase grains polarized up or down plus a few nonpolar m- and t-phase grains"
                caption="A partly switched film holds an in-between net P"
              />
              <MediaFrame
                src={KINETICS_SRC}
                alt="Two plots: fraction of film switched versus pulse length for three voltages, and switching time falling exponentially with write voltage"
                caption="Nucleation-limited switching, simplified"
              />
            </div>
          </Section>

          {/* 05, Device */}
          <Section label="05__DEVICE">
            <Heading variant="h3" className="mb-4">Writing &amp; Reading a FeFET</Heading>
            <Text className="text-neutral-400 mb-4">
              In an n-channel FeFET, a positive gate pulse pulls electrons into the channel and sets a
              low threshold voltage; a negative pulse sets a high one. The gap between them is the{' '}
              <W>memory window</W>, MW ≈ 2αE<sub>c</sub>t<sub>FE</sub>, and HfO₂&apos;s high
              coercive field gives a usable window from a film only ~10 nm thick. Reads sweep the gate
              below the switching voltage, so the stored state survives.
            </Text>
            <Text className="text-neutral-400 mb-6">
              Most devices use an <W>MFIS</W> stack with a thin SiO₂ interlayer between the HfO₂ and
              the silicon. It stops interdiffusion and charge injection, but it sets up a
              depolarization field and traps charge: retention extrapolates to about 10 years, while
              trapped electrons in the SiO₂ shrink the window over ~10⁴ cycles.
            </Text>
            <MediaFrame
              src={MEMORY_WINDOW_SRC}
              alt="Schematic drain current versus gate voltage curves of an n-channel FeFET showing the low-Vt and high-Vt states separated by the memory window"
              caption="Two threshold voltages, one memory window"
            />
          </Section>

          {/* 06, AI hardware */}
          <Section label="06__AI_HW">
            <Heading variant="h3" className="mb-4">Synapses, Neurons &amp; TCAM</Heading>
            <Text className="text-neutral-400 mb-4">
              Partial polarization is what makes the FeFET interesting for AI hardware. As an{' '}
              <W>analog synapse</W>, its conductance is the weight: positive pulses flip a few more
              grains and raise it (potentiation), negative pulses lower it (depression), and the update
              happens in place. FeFETs have shown more than 64 discrete threshold levels, and an HZO
              FeFET synapse has shown symmetric 5-bit weight updates.
            </Text>
            <Text className="text-neutral-400 mb-6">
              The same physics gives a <W>spiking neuron</W>: weak pulses below E<sub>c</sub> add up
              until a nucleation event flips the device, which is an integrate-and-fire neuron in one
              transistor with no capacitor. A <W>TCAM</W> cell built from two FeFETs replaces a
              16-transistor SRAM cell and searches the whole array in parallel.
            </Text>
            <MediaFrame
              src={SYNAPSE_SRC}
              alt="FeFET synapse: gate pulses partly switch the HfO2 layer, and conductance rises with positive pulses and falls with negative pulses"
              caption="Potentiation and depression, one pulse at a time"
            />
          </Section>

          {/* 07, State of the art */}
          <Section label="07__STATUS">
            <Heading variant="h3" className="mb-4">Where It Stands</Heading>
            <Text className="text-neutral-400 mb-4">
              FeFETs are already manufacturable. They have been embedded in a{' '}
              <W>28 nm HKMG</W> logic process and in <W>22 nm FDSOI</W>, because the ferroelectric is
              just a doped version of the high-k layer that is already there. A 28 nm compute-in-memory
              macro (a 64×64 FeFET array with on-chip ADCs) reaches <W>346.6 TOPS/W</W> and
              classifies CIFAR-10 at 89.1% against 89.7% in software. Four-tier monolithic 3D FeFETs
              on IGZO project more than 10-year retention and 10¹¹ cycles.
            </Text>
            <MediaFrame
              src={TIMELINE_SRC}
              alt="Timeline of HfO2 FeFET development from 2007 to 2026, with memory demonstrations above the axis and synapse, neuron and TCAM work below it"
              caption="From ferroelectric HfO₂ in 2011 to arrays and macros"
            />
            <div className="bg-neutral-900/50 border border-amber-900/30 p-4 rounded-lg mt-6">
              <Mono color="amber" className="mb-2 block">{'// OPEN PROBLEMS'}</Mono>
              <Text className="text-neutral-300">
                Endurance, retention and variability still trade off against one another, and partial
                polarization fades as gates approach the grain size. 3D and back-end-of-line FeFETs
                look like the most promising path forward.
              </Text>
            </div>
          </Section>

          {/* 08, How the presentation works */}
          <Section label="08__BUILD">
            <Heading variant="h3" className="mb-4">How the Presentation Works</Heading>
            <Text className="text-neutral-400 mb-4">
              The scenes are driven by simple physical models instead of canned animation:
            </Text>
            <ul className="list-disc pl-6 space-y-3 mb-6 text-xl text-neutral-400 leading-relaxed marker:text-amber-500">
              <li>
                Each grain is a <W>Landau double well</W>, U = P⁴/4 − P²/2 − EP. It switches by
                discrete, random nucleation hops with a Merz-law rate ∝ exp[−(E<sub>a</sub>/E)²], so
                the many-grain hysteresis loop steps instead of sliding, and partial pulses leave
                stable in-between levels.
              </li>
              <li>
                The nucleation scene uses <W>NLS with an inhomogeneous local field</W>: each grain
                sees a lognormally distributed share of the applied field, τ = τ₀·exp[(E<sub>a</sub>/fE)²],
                plotted on a log time axis.
              </li>
              <li>
                Dipole <W>field lines</W> are traced from the point charges themselves, and any
                dipole can be clicked to flip it.
              </li>
              <li>
                The <W>t, m and o cells</W> morph continuously from the fluorite parent structure, with
                the Hf coordination counted live as the oxygens move.
              </li>
              <li>
                The anneal scene is a qualitative <W>phase-selection model</W>: the cap, film
                thickness, temperature and grain size shift the balance between m and o.
              </li>
            </ul>
            <Text className="text-neutral-400">
              It is plain three.js with ES modules and no build step, with the library vendored so it
              runs offline, plus a single-file build that opens with a double-click. The paper&apos;s
              figures are generated from Python as SVG in a matching style.
            </Text>
          </Section>

          {/* Footer / Tech Stack */}
          <footer className="border-t border-neutral-800 pt-12 mt-20">
            <Mono className="text-neutral-400 mb-6 block">Topics &amp; Tools</Mono>
            <div className="flex flex-wrap gap-3">
              {[
                'Ferroelectrics', 'HfO₂', 'Device Physics', 'Nucleation-Limited Switching',
                'Compute-in-Memory', 'Three.js', 'WebGL', 'Python / SVG Figures', 'IEEE Paper',
              ].map((tech) => (
                <Mono
                  key={tech}
                  variant="tag"
                  className="bg-neutral-900 text-neutral-300 border-neutral-700 rounded-full px-3 normal-case"
                >
                  {tech}
                </Mono>
              ))}
            </div>
          </footer>
        </div>

      </article>
    </main>
  );
}
