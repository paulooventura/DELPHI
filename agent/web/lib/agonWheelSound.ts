/**
 * The Agon wheel, heard: small ivory pegs brushing past as it turns, faster and brighter with speed, a deeper stone
 * knock as each petal takes the top, and a two-note chime when it comes to rest.
 */
import { audioBusInput } from "./audioBus";
import { ATTACK, STRIKE_AHEAD, seamlessNoise } from "./cleanAudio";
import { getClockAudio, isClockAudioSilenced } from "./clockSfx";

let noise: AudioBuffer | null = null;
let lastPeg = 0;

function ready(): { ctx: AudioContext; out: AudioNode } | null {
  const ctx = getClockAudio();
  if (!ctx || isClockAudioSilenced()) return null;
  if (ctx.state !== "running") void ctx.resume().catch(() => undefined);
  if (!noise || noise.sampleRate !== ctx.sampleRate) {
    noise = ctx.createBuffer(1, Math.round(ctx.sampleRate / 4), ctx.sampleRate);
    noise.copyToChannel(seamlessNoise(noise.length, () => Math.random() * 2 - 1) as Float32Array<ArrayBuffer>, 0);
  }
  return { ctx, out: audioBusInput("ticks", ctx) };
}

function tone(ctx: AudioContext, out: AudioNode, hz: number, level: number, decay: number, at: number, type: OscillatorType = "sine") {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.value = hz;
  g.gain.setValueAtTime(0.0001, at);
  g.gain.linearRampToValueAtTime(level, at + ATTACK);
  g.gain.exponentialRampToValueAtTime(0.0001, at + decay);
  o.connect(g).connect(out);
  o.start(at);
  o.stop(at + decay + 0.02);
  o.onended = () => g.disconnect();
}

/** speed: 0 (barely moving) to 1 (a hard spin). */
export function wheelPeg(speed: number): void {
  const r = ready();
  if (!r) return;
  const { ctx, out } = r;
  const t = ctx.currentTime + STRIKE_AHEAD;
  if (t - lastPeg < 0.024) return; // past this rate pegs melt into one purr anyway
  lastPeg = t;
  const k = Math.max(0, Math.min(1, speed));
  const src = ctx.createBufferSource();
  const band = ctx.createBiquadFilter();
  const g = ctx.createGain();
  src.buffer = noise;
  band.type = "bandpass";
  band.frequency.value = 1500 + 1900 * k + Math.random() * 260;
  band.Q.value = 5;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(0.09 + 0.1 * k, t + ATTACK);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.035);
  src.connect(band).connect(g).connect(out);
  src.start(t, Math.random() * 0.15);
  src.stop(t + 0.05);
  src.onended = () => g.disconnect();
  tone(ctx, out, 760 + 340 * k, 0.018 + 0.02 * k, 0.04, t, "triangle");
}

export function wheelPetal(): void {
  const r = ready();
  if (!r) return;
  const t = r.ctx.currentTime + STRIKE_AHEAD;
  tone(r.ctx, r.out, 196, 0.1, 0.16, t, "triangle");
  tone(r.ctx, r.out, 587.33, 0.035, 0.22, t);
}

/** One of five notes, so each petal has its own chime. */
export function wheelRest(petal: number): void {
  const r = ready();
  if (!r) return;
  const t = r.ctx.currentTime + STRIKE_AHEAD;
  const hz = [392, 440, 523.25, 587.33, 659.25][((petal % 5) + 5) % 5]!;
  tone(r.ctx, r.out, hz, 0.07, 1.3, t);
  tone(r.ctx, r.out, hz * 2.0, 0.022, 0.8, t);
  tone(r.ctx, r.out, hz * 1.5, 0.045, 1.5, t + 0.11);
}

if (typeof window !== "undefined") (window as unknown as { pmWheel?: object }).pmWheel = { peg: wheelPeg, petal: wheelPetal, rest: wheelRest };
