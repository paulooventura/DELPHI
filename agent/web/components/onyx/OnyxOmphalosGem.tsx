"use client";

import { useEffect, useId, useRef } from "react";
import { pulseHaptic } from "../../lib/haptics";
import { watchDeviceOrientation } from "../../lib/localSignals";
import { DELPHI_BUILD } from "../../lib/buildStamp";

/**
 * The omphalos seen from above: the app icon's opal (net woven on 8 and 13 spirals), at the centre
 * of the compass. A ball, not a flat badge: light and tilt follow pointer / gimbal, and the opal's
 * colours turn with them. Three renders of the same stone, lit from three angles, fade into each
 * other in a ring (a, b, c, a), so tilting the phone runs smoothly through the whole spectrum.
 */

type Light = { lx: number; ly: number };

const OPAL = ["a", "b", "c", "a"] as const;
/** How far round the ring of renders a given light sits: 0 = a, 1 = b, 2 = c, 3 = a again. */
function opalTurn(l: Light): number {
  const u = (l.lx - 34) * 0.021 + (l.ly - 28) * 0.015;
  return (u - Math.floor(u)) * 3;
}

const IDLE: Light = { lx: 34, ly: 28 };

function clamp(n: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, n));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function OnyxOmphalosGem({
  aiming = false,
  locked = false,
  spinning = false,
  sensorsUnlocked = false,
}: {
  aiming?: boolean;
  locked?: boolean;
  spinning?: boolean;
  sensorsUnlocked?: boolean;
}) {
  const uid = useId().replace(/:/g, "");
  const svgRef = useRef<SVGSVGElement>(null);
  const shadeRef = useRef<SVGRadialGradientElement>(null);
  const specRef = useRef<SVGRadialGradientElement>(null);
  const specCircleRef = useRef<SVGCircleElement>(null);
  const rimRef = useRef<SVGCircleElement>(null);
  const opalRefs = useRef<(SVGImageElement | null)[]>([]);
  const target = useRef<Light>({ ...IDLE });
  const current = useRef<Light>({ ...IDLE });
  const baseline = useRef<{ beta: number; gamma: number } | null>(null);
  const samples = useRef(0);
  const raf = useRef(0);
  const lastHaptic = useRef(0);
  const idleT0 = useRef(performance.now());
  const lastInput = useRef(performance.now());
  const spinningRef = useRef(spinning);
  spinningRef.current = spinning;

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const host =
      (svg.closest(".onyx-device") as HTMLElement | null) ?? svg.parentElement;
    if (!host) return;

    let gimbalLive = false;
    let lastGimbal = 0;

    const paint = (l: Light) => {
      const turn = opalTurn(l);
      for (let i = 1; i < OPAL.length; i += 1) {
        opalRefs.current[i]?.setAttribute("opacity", clamp(turn - i + 1, 0, 1).toFixed(3));
      }
      shadeRef.current?.setAttribute("cx", `${l.lx.toFixed(1)}%`);
      shadeRef.current?.setAttribute("cy", `${l.ly.toFixed(1)}%`);
      specRef.current?.setAttribute("cx", `${l.lx.toFixed(1)}%`);
      specRef.current?.setAttribute("cy", `${l.ly.toFixed(1)}%`);
      const cx = 18 + (l.lx / 100) * 64;
      const cy = 14 + (l.ly / 100) * 52;
      specCircleRef.current?.setAttribute("cx", cx.toFixed(1));
      specCircleRef.current?.setAttribute("cy", cy.toFixed(1));

      // Ball tilt — stronger than the light alone so it reads as volume.
      const rx = clamp((50 - l.ly) * 0.28, -14, 14);
      const ry = clamp((l.lx - 50) * 0.32, -16, 16);
      svg.style.setProperty("--yy-lx", `${l.lx.toFixed(1)}%`);
      svg.style.setProperty("--yy-ly", `${l.ly.toFixed(1)}%`);
      svg.style.setProperty("--yy-rx", `${rx.toFixed(2)}deg`);
      svg.style.setProperty("--yy-ry", `${ry.toFixed(2)}deg`);
      // Soft contact shadow under the sphere shifts opposite the light.
      const shX = ((50 - l.lx) / 50) * 6;
      const shY = 2 + ((l.ly - 30) / 50) * 4;
      svg.style.setProperty("--yy-sh-x", `${shX.toFixed(2)}px`);
      svg.style.setProperty("--yy-sh-y", `${shY.toFixed(2)}px`);
      rimRef.current?.setAttribute(
        "stroke",
        `rgba(${220 + (l.lx / 100) * 30}, ${205 + (l.ly / 100) * 30}, 255, 0.42)`,
      );
    };

    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    const painted: Light = { lx: -1, ly: -1 };
    let lastPaint = 0;
    const tick = () => {
      const now = performance.now();
      // Idle breathe when nothing is steering the ball.
      const idle = now - lastInput.current > 1400 && !spinningRef.current;
      if (idle) {
        const t = (now - idleT0.current) / 1000;
        target.current = still.matches
          ? { ...IDLE }
          : {
              lx: IDLE.lx + Math.sin(t * 0.55) * 7 + Math.sin(t * 0.19) * 3,
              ly: IDLE.ly + Math.cos(t * 0.48) * 5 + Math.sin(t * 0.31) * 2.5,
            };
      }
      const c = current.current;
      const t = target.current;
      c.lx = lerp(c.lx, t.lx, 0.12);
      c.ly = lerp(c.ly, t.ly, 0.12);
      // Each paint re-rasterizes the blurred SVG: skip sub-pixel moves, and breathe at ~20 fps.
      const moved = Math.abs(c.lx - painted.lx) + Math.abs(c.ly - painted.ly);
      if (moved > 0.05 && (!idle || now - lastPaint > 48)) {
        paint(c);
        painted.lx = c.lx;
        painted.ly = c.ly;
        lastPaint = now;
      }
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);

    const applyDelta = (db: number, dg: number) => {
      lastInput.current = performance.now();
      target.current = {
        lx: clamp(IDLE.lx + dg * 1.35, 12, 82),
        ly: clamp(IDLE.ly - db * 1.1, 10, 72),
      };
    };

    const maybeHaptic = (db: number, dg: number) => {
      const mag = Math.abs(db) + Math.abs(dg);
      if (mag < 9) return;
      const now = performance.now();
      if (now - lastHaptic.current < 2200) return;
      lastHaptic.current = now;
      void pulseHaptic("tick");
    };

    const stopOrient = sensorsUnlocked
      ? watchDeviceOrientation(reading => {
          const beta = reading.beta;
          const gamma = reading.gamma;
          if (beta == null || gamma == null) return;
          samples.current += 1;
          if (!baseline.current || samples.current <= 8) {
            baseline.current = { beta, gamma };
            if (samples.current < 8) return;
          }
          const db = clamp(beta - baseline.current.beta, -32, 32);
          const dg = clamp(gamma - baseline.current.gamma, -32, 32);
          if (Math.abs(db) + Math.abs(dg) > 0.35) {
            gimbalLive = true;
            lastGimbal = performance.now();
          }
          applyDelta(db, dg);
          maybeHaptic(db, dg);
        })
      : () => {};

    const onPointer = (ev: Event) => {
      const e = ev as PointerEvent;
      if (gimbalLive && performance.now() - lastGimbal < 900) return;
      const r = host.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) return;
      const nx = ((e.clientX - r.left) / r.width) * 2 - 1;
      const ny = ((e.clientY - r.top) / r.height) * 2 - 1;
      applyDelta(ny * 22, nx * 26);
    };
    host.addEventListener("pointermove", onPointer, { passive: true });

    return () => {
      cancelAnimationFrame(raf.current);
      stopOrient();
      host.removeEventListener("pointermove", onPointer);
    };
  }, [sensorsUnlocked]);

  return (
    <svg
      ref={svgRef}
      className={`onyx-yy-svg${aiming ? " aiming" : ""}${locked ? " locked" : ""}${spinning ? " spinning" : ""}`}
      viewBox="0 0 100 100"
      role="img"
      aria-label="The omphalos — you"
    >
      <defs>
        <clipPath id={`${uid}-clip`}>
          <circle cx="50" cy="50" r="48" />
        </clipPath>
        <radialGradient id={`${uid}-shade`} ref={shadeRef} cx="34%" cy="28%" r="78%">
          <stop offset="0%" stopColor="rgba(255,255,255,0.26)" />
          <stop offset="11%" stopColor="rgba(255,236,210,0.12)" />
          <stop offset="39%" stopColor="rgba(0,0,0,0)" />
          <stop offset="75%" stopColor="rgba(20,4,0,0.10)" />
          <stop offset="94%" stopColor="rgba(16,3,0,0.40)" />
          <stop offset="100%" stopColor="rgba(10,2,0,0.62)" />
        </radialGradient>
        <radialGradient id={`${uid}-spec`} ref={specRef} cx="34%" cy="28%" r="18%">
          <stop offset="0%" stopColor="rgba(255,244,226,0.62)" />
          <stop offset="30%" stopColor="rgba(255,236,206,0.30)" />
          <stop offset="100%" stopColor="rgba(255,255,255,0)" />
        </radialGradient>
        <radialGradient id={`${uid}-ao`} cx="50%" cy="62%" r="70%">
          <stop offset="55%" stopColor="rgba(0,0,0,0)" />
          <stop offset="100%" stopColor="rgba(0,0,0,0.38)" />
        </radialGradient>
        <linearGradient id={`${uid}-rim`} x1="12%" y1="8%" x2="88%" y2="92%">
          <stop offset="0%" stopColor="rgba(255,255,255,0.92)" />
          <stop offset="18%" stopColor="rgba(198,190,214,0.44)" />
          <stop offset="52%" stopColor="rgba(38,32,52,0.12)" />
          <stop offset="82%" stopColor="rgba(6,4,12,0.9)" />
          <stop offset="100%" stopColor="rgba(186,174,210,0.46)" />
        </linearGradient>
        <filter id={`${uid}-soft`} x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="0.65" />
        </filter>
      </defs>

      {/* Grounded contact shadow — shifts with tilt via CSS vars on the host gem */}
      <ellipse
        className="onyx-yy-contact-shadow"
        cx="50"
        cy="92"
        rx="34"
        ry="5.5"
        fill="rgba(0,0,0,0.45)"
      />

      <circle cx="50" cy="51.8" r="47.2" fill="rgba(0,0,0,0.28)" />

      <g clipPath={`url(#${uid}-clip)`}>
        {OPAL.map((o, i) => (
          <image
            key={i}
            ref={el => {
              opalRefs.current[i] = el;
            }}
            href={`/omphalos-opal-${o}.webp?v=${DELPHI_BUILD}`}
            x="1"
            y="1"
            width="98"
            height="98"
            opacity={i === 0 ? 1 : 0}
            preserveAspectRatio="xMidYMid slice"
          />
        ))}
        <circle cx="50" cy="50" r="48" fill={`url(#${uid}-shade)`} />
        <circle cx="50" cy="50" r="48" fill={`url(#${uid}-ao)`} />
        <circle
          ref={specCircleRef}
          cx="34"
          cy="26"
          r="17"
          fill={`url(#${uid}-spec)`}
          filter={`url(#${uid}-soft)`}
        />
      </g>

      <circle
        ref={rimRef}
        cx="50"
        cy="50"
        r="48.15"
        fill="none"
        stroke="rgba(236,228,255,0.42)"
        strokeWidth="0.55"
      />
      <circle
        cx="50"
        cy="50"
        r="48.7"
        fill="none"
        stroke={`url(#${uid}-rim)`}
        strokeWidth="1.35"
      />
    </svg>
  );
}
