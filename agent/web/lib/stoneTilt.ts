/**
 * How a held stone answers the hand: writes --tx and --ty (about -1 to 1) on an element as the phone
 * tilts, or as a finger or mouse moves, easing between readings. With no movement it drifts slowly,
 * so the stone never looks printed on. Transforms read the two values; nothing here repaints layout.
 */
export type Tilt = { x: number; y: number };

const clamp1 = (n: number) => Math.max(-1, Math.min(1, n));
/** Degrees of tilt, from how the phone was being held, for the full effect. */
const FULL_DEG = 24;

/** Tilt away from the resting hold. The resting hold itself follows slowly, so any grip becomes centre. */
export function tiltFrom(rest: Tilt, beta: number, gamma: number): { tilt: Tilt; rest: Tilt } {
  const dx = gamma - rest.x;
  const dy = beta - rest.y;
  return {
    tilt: { x: clamp1(dx / FULL_DEG), y: clamp1(dy / FULL_DEG) },
    rest: { x: rest.x + dx * 0.004, y: rest.y + dy * 0.004 },
  };
}

export function followTilt(el: HTMLElement): () => void {
  return trackTilt((x, y) => {
    el.style.setProperty("--tx", x.toFixed(3));
    el.style.setProperty("--ty", y.toFixed(3));
  });
}

/** The eased tilt itself, every frame. */
export function trackTilt(onMove: (x: number, y: number, now: number) => void): () => void {
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return () => {};
  let to: Tilt = { x: 0, y: 0 };
  let at: Tilt = { x: 0, y: 0 };
  let rest: Tilt | null = null;
  let lastInput = -1e9;
  let raf = 0;
  const t0 = performance.now();

  const onTilt = (e: DeviceOrientationEvent) => {
    if (e.beta == null || e.gamma == null) return;
    if (!rest) rest = { x: e.gamma, y: e.beta };
    const next = tiltFrom(rest, e.beta, e.gamma);
    rest = next.rest;
    to = next.tilt;
    lastInput = performance.now();
  };
  const onPointer = (e: PointerEvent) => {
    if (rest) return; // the phone's own tilt wins over a finger
    to = { x: clamp1((e.clientX / window.innerWidth) * 2 - 1), y: clamp1((e.clientY / window.innerHeight) * 2 - 1) };
    lastInput = performance.now();
  };
  const frame = (now: number) => {
    if (now - lastInput > 2500 && !rest) {
      const t = (now - t0) / 1000;
      to = { x: Math.sin(t * 0.42) * 0.55, y: Math.cos(t * 0.31) * 0.4 };
    }
    at = { x: at.x + (to.x - at.x) * 0.09, y: at.y + (to.y - at.y) * 0.09 };
    onMove(at.x, at.y, now);
    raf = requestAnimationFrame(frame);
  };
  window.addEventListener("deviceorientation", onTilt);
  window.addEventListener("pointermove", onPointer, { passive: true });
  raf = requestAnimationFrame(frame);
  return () => {
    cancelAnimationFrame(raf);
    window.removeEventListener("deviceorientation", onTilt);
    window.removeEventListener("pointermove", onPointer);
  };
}
