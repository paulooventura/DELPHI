/**
 * Small things that keep every sound free of clicks, on every phone (Paulo, Dec 24 2026).
 * A click is a jump in the waveform: a loop whose ends don't meet, a note cut while it rings, a level that snaps, or a
 * buffer too small for the phone to fill in time.
 */

/** Phones, Android above all, crackle when asked for the smallest buffer; ours is never a game, so take a steadier one. */
export function audioContextOptions(): AudioContextOptions {
  const android = typeof navigator !== "undefined" && /Android/i.test(navigator.userAgent);
  return { latencyHint: android ? "playback" : "balanced" };
}

/** Hold a level where it is and glide it from there; never a step. Returns the time it arrives. */
export function glide(p: AudioParam, to: number, seconds: number, now: number): number {
  const end = now + Math.max(0.008, seconds);
  const held = p as AudioParam & { cancelAndHoldAtTime?: (t: number) => AudioParam };
  if (held.cancelAndHoldAtTime) held.cancelAndHoldAtTime(now);
  else {
    const v = p.value;
    p.cancelScheduledValues(now);
    p.setValueAtTime(v, now);
  }
  p.linearRampToValueAtTime(to, end);
  return end;
}

/** A strike a hair ahead of now, so its attack is never skipped by a busy phone. */
export const STRIKE_AHEAD = 0.012;
/** Notes open over a few thousandths of a second: still a knock to the ear, no longer a click. */
export const ATTACK = 0.0025;

/** Noise whose end runs into its beginning, so a loop of it has no seam. `next` makes one sample. */
export function seamlessNoise(length: number, next: () => number, seam = Math.min(length >> 2, 4800)): Float32Array {
  const raw = new Float32Array(length + seam);
  for (let i = 0; i < raw.length; i++) raw[i] = next();
  const out = raw.slice(0, length);
  for (let i = 0; i < seam; i++) {
    const t = i / seam;
    out[i] = raw[length + i]! * Math.cos((t * Math.PI) / 2) + raw[i]! * Math.sin((t * Math.PI) / 2);
  }
  let mean = 0;
  for (const v of out) mean += v;
  mean /= length;
  for (let i = 0; i < length; i++) out[i]! -= mean;
  return out;
}

/** Fade a playing file out before pausing it. */
export function softPause(el: HTMLMediaElement, ms = 90): void {
  if (el.paused) return;
  const from = el.volume;
  const src = el.src;
  const t0 = performance.now();
  const step = () => {
    if (el.src !== src) return;
    const k = Math.min(1, (performance.now() - t0) / ms);
    el.volume = from * (1 - k);
    if (k < 1) requestAnimationFrame(step);
    else {
      el.pause();
      el.volume = from;
    }
  };
  step();
}
