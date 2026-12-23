import {
  ensureAudioBus,
  audioBusInput,
  AUDIO_BUS,
  fadeAllForLeave,
  restoreAfterLeave,
} from "./audioBus";
import { pitchHz } from "./heliodromeChordConfig";
import { bellStrike, harmonic, hourBell, minuteBell, woodKnock } from "./clockVoices";
import { mixGainOf, subscribeMix } from "./heliodromeMix";

let sharedCtx: AudioContext | null = null;
let sharedNoise: AudioBuffer | null = null;
let sharedMaster: GainNode | null = null;
let sharedLimiter: DynamicsCompressorNode | null = null;
/** Bed bus — bypasses the tick compressor so marks don't duck the pad. */
let sharedBedOut: GainNode | null = null;
/** Headroom so the bed + ticks + echo cannot pin 0 dBFS. */
const MASTER_CEILING = 0.36;
const BED_CEILING = 0.42;
/** Bumps on each mute so delayed teardowns/suspends don't race a later unmute. */
let muteEpoch = 0;
let audioSilenced = false;
/** Soft park (tab flicker) — bed stays built; only hard mute tears it down. */
let audioParked = false;
/** Orrery freeze — ticks and lane marks stop; the Schumann bed can keep breathing. */
let clockTimeFrozen = false;
/** Optional listeners (e.g. Heliodrome NOW-Chord) — avoid circular imports. */
const muteHooks = new Set<() => void>();
const unmuteHooks = new Set<() => void>();

export function onClockAudioMute(fn: () => void): () => void {
  muteHooks.add(fn);
  return () => muteHooks.delete(fn);
}

export function onClockAudioUnmute(fn: () => void): () => void {
  unmuteHooks.add(fn);
  return () => unmuteHooks.delete(fn);
}

export function setClockTimeFrozen(frozen: boolean) {
  clockTimeFrozen = frozen;
}

export function isClockTimeFrozen(): boolean {
  return clockTimeFrozen;
}

type AudioContextCtor = typeof AudioContext;

export function getClockAudio(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!sharedCtx) {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: AudioContextCtor }).webkitAudioContext;
    if (!Ctor) return null;
    sharedCtx = new Ctor();
  }
  return sharedCtx;
}

function masterBus(ctx: AudioContext): GainNode {
  if (!sharedMaster || sharedMaster.context !== ctx) {
    ensureAudioBus(ctx);
    sharedMaster = ctx.createGain();
    sharedMaster.gain.value = MASTER_CEILING;
    // Soft peak catch only — never duck the continuous bed (that's on bedBus).
    sharedLimiter = ctx.createDynamicsCompressor();
    sharedLimiter.threshold.value = -6;
    sharedLimiter.knee.value = 20;
    sharedLimiter.ratio.value = 2.2;
    sharedLimiter.attack.value = 0.02;
    sharedLimiter.release.value = 0.45;
    sharedMaster.connect(sharedLimiter);
    // Outer AudioBus owns destination + master limiter for all layers.
    sharedLimiter.connect(audioBusInput("ticks", ctx));

    // The mixer's own faders sit before the shared one, so mute and park still act on everything.
    tickFader = ctx.createGain();
    tickFader.gain.value = mixGainOf("ticks");
    tickFader.connect(sharedMaster);
    bellFader = ctx.createGain();
    bellFader.gain.value = mixGainOf("bells");
    bellFader.connect(sharedMaster);

    sharedBedOut = ctx.createGain();
    sharedBedOut.gain.value = BED_CEILING;
    sharedBedOut.connect(audioBusInput("bed", ctx));
  }
  return sharedMaster;
}

let tickFader: GainNode | null = null;
let bellFader: GainNode | null = null;
function tickBus(ctx: AudioContext): GainNode {
  masterBus(ctx);
  return tickFader!;
}
function bellBus(ctx: AudioContext): GainNode {
  masterBus(ctx);
  return bellFader!;
}
subscribeMix(() => {
  if (!sharedCtx) return;
  tickFader?.gain.setTargetAtTime(mixGainOf("ticks"), sharedCtx.currentTime, 0.03);
  bellFader?.gain.setTargetAtTime(mixGainOf("bells"), sharedCtx.currentTime, 0.03);
});

/** Continuous atmosphere — separate from tick/gong bus so marks can't chop it. */
function bedBus(ctx: AudioContext): GainNode {
  masterBus(ctx);
  return sharedBedOut!;
}

export async function resumeClockAudio(): Promise<AudioContext | null> {
  const ctx = getClockAudio();
  if (!ctx) return null;
  if (ctx.state === "suspended") await ctx.resume();
  return ctx;
}

function noiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
  if (sharedNoise && sharedNoise.sampleRate === ctx.sampleRate) return sharedNoise;
  const len = Math.max(1, Math.floor(ctx.sampleRate * seconds));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    // Soft pink-ish noise (better for wood / earth beds)
    const white = Math.random() * 2 - 1;
    last = (last + 0.02 * white) / 1.02;
    data[i] = last * 3.5;
  }
  sharedNoise = buf;
  return buf;
}

/** Simple feedback delay used as a cheap plate/reverb tail. */
function createEcho(
  ctx: AudioContext,
  destination: AudioNode,
  delaySec: number,
  feedback: number,
  wet: number,
): AudioNode {
  const input = ctx.createGain();
  const delay = ctx.createDelay(2);
  const fb = ctx.createGain();
  const wetGain = ctx.createGain();
  const filter = ctx.createBiquadFilter();
  delay.delayTime.value = delaySec;
  fb.gain.value = feedback;
  wetGain.gain.value = wet;
  filter.type = "lowpass";
  filter.frequency.value = 2200;
  input.connect(delay);
  delay.connect(filter);
  filter.connect(fb);
  fb.connect(delay);
  filter.connect(wetGain);
  wetGain.connect(destination);
  return input;
}

export function isClockAudioSilenced(): boolean {
  return audioSilenced || audioParked;
}

/**
 * Original two-tone tick/tock in the Schumann key (32.5 Hz family).
 * High: 205 → 98 body, 680 tip. Low: 160 → 78 body, 540 tip.
 */
function keyedTick(
  ctx: AudioContext,
  high: boolean,
  scale = 1,
  gain = 1,
  dur = 1,
  force = false,
) {
  if (audioSilenced || audioParked || (clockTimeFrozen && !force)) return;
  if (ctx.state !== "running") void ctx.resume();
  const t = ctx.currentTime;
  const out = tickBus(ctx);
  const body0 = (high ? 205 : 160) * scale;
  const body1 = (high ? 98 : 78) * scale;
  const tipHz = (high ? 680 : 540) * scale;
  const knockHz = (high ? 520 : 380) * Math.min(1.4, scale);

  const knock = ctx.createBufferSource();
  knock.buffer = noiseBuffer(ctx, 1.5);
  const knockBp = ctx.createBiquadFilter();
  knockBp.type = "bandpass";
  knockBp.frequency.setValueAtTime(knockHz, t);
  knockBp.Q.setValueAtTime(1.8, t);
  const knockGain = ctx.createGain();
  knockGain.gain.setValueAtTime((high ? 0.034 : 0.028) * gain, t);
  knockGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.05 * dur);
  knock.connect(knockBp);
  knockBp.connect(knockGain);
  knockGain.connect(out);
  knock.start(t);
  knock.stop(t + 0.06 * dur);

  const body = ctx.createOscillator();
  const bodyLp = ctx.createBiquadFilter();
  const bodyGain = ctx.createGain();
  body.type = "triangle";
  body.frequency.setValueAtTime(body0, t);
  body.frequency.exponentialRampToValueAtTime(Math.max(20, body1), t + 0.16 * dur);
  bodyLp.type = "lowpass";
  bodyLp.frequency.setValueAtTime(Math.min(2400, 900 * scale), t);
  bodyGain.gain.setValueAtTime((high ? 0.028 : 0.022) * gain, t);
  bodyGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.18 * dur);
  body.connect(bodyLp);
  bodyLp.connect(bodyGain);
  bodyGain.connect(out);
  body.start(t);
  body.stop(t + 0.2 * dur);

  const tip = ctx.createOscillator();
  const tipGain = ctx.createGain();
  tip.type = "sine";
  tip.frequency.setValueAtTime(tipHz, t);
  tipGain.gain.setValueAtTime(0.022 * gain, t);
  tipGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.03 * dur);
  tip.connect(tipGain);
  tipGain.connect(out);
  tip.start(t);
  tip.stop(t + 0.04 * dur);
}

/** Woody tick / tock on each second, tuned to the Schumann series (clockVoices). */
export function playSecondTick(ctx: AudioContext, second: number) {
  if (audioSilenced || audioParked || clockTimeFrozen) return;
  if (ctx.state !== "running") void ctx.resume();
  woodKnock(ctx, tickBus(ctx), noiseBuffer(ctx, 1.5), second % 2 === 0, ctx.currentTime);
}

/** Home gem charge crossing into a door — a short, quiet knock on the same series. */
export function playChargeTick(ctx: AudioContext) {
  if (audioSilenced || audioParked) return;
  if (ctx.state !== "running") void ctx.resume();
  woodKnock(ctx, masterBus(ctx), noiseBuffer(ctx, 1.5), true, ctx.currentTime, { gain: 0.55, decay: 0.6 });
}

/** Tick while scrubbing a frozen orrery — allowed even when running-clock ticks are muted. */
let scrubHigh = false;
export function playScrubTick(ctx: AudioContext) {
  scrubHigh = !scrubHigh;
  keyedTick(ctx, scrubHigh, 1, 0.95, 0.9, true);
}

/** Minute bell — resonant strike on the chord's fifth. */
export function playMinuteBell(ctx: AudioContext) {
  if (audioSilenced || audioParked || clockTimeFrozen) return;
  if (ctx.state !== "running") void ctx.resume();
  minuteBell(ctx, bellBus(ctx), noiseBuffer(ctx, 1.5), ctx.currentTime);
}

/** Hour bell — deep strikes on the chord root, one per hour (12-hour face). */
export function playHourBell(ctx: AudioContext, hour24: number) {
  if (audioSilenced || audioParked || clockTimeFrozen) return;
  if (ctx.state !== "running") void ctx.resume();
  hourBell(ctx, bellBus(ctx), noiseBuffer(ctx, 1.5), hour24, ctx.currentTime);
}

const PLANET_HZ: Record<string, number> = {
  saturn: 49,
  jupiter: 62,
  mars: 74,
  sun: 82,
  venus: 98,
  mercury: 110,
  moon: 92,
};

const SHI_HZ = [98, 110, 123, 131, 147, 165, 175, 196, 220, 247, 262, 294];

function woodMark(ctx: AudioContext, hz: number, peak: number, dur: number) {
  if (audioSilenced) return;
  if (ctx.state !== "running") void ctx.resume();
  const t = ctx.currentTime;
  const out = masterBus(ctx);
  const knock = ctx.createBufferSource();
  knock.buffer = noiseBuffer(ctx, 1.5);
  const bp = ctx.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.setValueAtTime(hz * 2.4, t);
  bp.Q.setValueAtTime(1.6, t);
  const g = ctx.createGain();
  g.gain.setValueAtTime(peak, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  knock.connect(bp);
  bp.connect(g);
  g.connect(out);
  knock.start(t);
  knock.stop(t + dur + 0.02);
  const body = ctx.createOscillator();
  const bodyG = ctx.createGain();
  body.type = "triangle";
  body.frequency.setValueAtTime(hz, t);
  body.frequency.exponentialRampToValueAtTime(hz * 0.72, t + dur);
  bodyG.gain.setValueAtTime(peak * 0.7, t);
  bodyG.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  body.connect(bodyG);
  bodyG.connect(out);
  body.start(t);
  body.stop(t + dur + 0.02);
}

/**
 * Tiny tonal pulse for the fast gears. Frequencies are harmonics of the
 * 32.5 Hz bed, with short attacks and very low peaks so overlaps form a chord
 * instead of competing clocks.
 */
function harmonicPulse(
  ctx: AudioContext,
  hz: number,
  peak: number,
  dur: number,
  pan = 0,
) {
  if (audioSilenced || audioParked) return;
  if (ctx.state !== "running") void ctx.resume();
  const t = ctx.currentTime;
  const out = masterBus(ctx);
  const osc = ctx.createOscillator();
  const overtone = ctx.createOscillator();
  const gain = ctx.createGain();
  const overtoneGain = ctx.createGain();
  const filter = ctx.createBiquadFilter();
  const panner = ctx.createStereoPanner();

  osc.type = "sine";
  osc.frequency.setValueAtTime(hz, t);
  overtone.type = "sine";
  overtone.frequency.setValueAtTime(hz * 2, t);
  overtoneGain.gain.setValueAtTime(0.16, t);
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(Math.min(3400, hz * 6), t);
  panner.pan.setValueAtTime(pan, t);

  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(peak, t + 0.012);
  gain.gain.exponentialRampToValueAtTime(peak * 0.42, t + dur * 0.38);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);

  osc.connect(filter);
  overtone.connect(overtoneGain);
  overtoneGain.connect(filter);
  filter.connect(gain);
  gain.connect(panner);
  panner.connect(out);
  osc.start(t);
  overtone.start(t);
  osc.stop(t + dur + 0.02);
  overtone.stop(t + dur + 0.02);
}

const lastFastMarkAt = new Map<string, number>();
const markFlip = new Map<string, boolean>();
function fastMarkGuard(id: string, ms = 90): boolean {
  const now = typeof performance !== "undefined" ? performance.now() : Date.now();
  const prev = lastFastMarkAt.get(id) ?? 0;
  if (now - prev < ms) return false;
  lastFastMarkAt.set(id, now);
  return true;
}
function flipHigh(id: string): boolean {
  const next = !(markFlip.get(id) ?? false);
  markFlip.set(id, next);
  return next;
}

/** Helek — 3⅓ s glass tick. Audible mid-high, not a sub-harmonic thump. */
export function playHelekMark(ctx: AudioContext) {
  if (!fastMarkGuard("helek")) return;
  keyedTick(ctx, flipHigh("helek"), 1.12, 0.72, 0.75);
}

/** Prāṇa — ~4 s breath, same two-tone family. */
export function playPranaMark(ctx: AudioContext) {
  if (!fastMarkGuard("prana")) return;
  keyedTick(ctx, flipHigh("prana"), 0.92, 0.8, 0.95);
}

/** Pala — ~24 s fuller stone, same two-tone family. */
export function playPalaMark(ctx: AudioContext) {
  if (!fastMarkGuard("pala")) return;
  keyedTick(ctx, flipHigh("pala"), 0.72, 1.05, 1.4);
}

/** Ghaṭi — same two-tone family as the second, slower. */
export function playGhatiMark(ctx: AudioContext) {
  keyedTick(ctx, flipHigh("ghati"), 0.58, 1.1, 1.7);
}

/** Muhūrta — same two-tone family, deeper. */
export function playMuhurtaMark(ctx: AudioContext) {
  keyedTick(ctx, flipHigh("muhurta"), 0.5, 1.2, 2);
}

/** Planetary hour — same two-tone family. */
export function playPlanetaryHourMark(ctx: AudioContext, _planet: string) {
  keyedTick(ctx, flipHigh("planetary"), 0.62, 1.15, 1.8);
}

/** Chinese shí — same two-tone family. */
export function playShiMark(ctx: AudioContext, _index: number) {
  keyedTick(ctx, flipHigh("shi"), 0.68, 1.05, 1.5);
}

/** Kè — same two-tone family. */
export function playKeMark(ctx: AudioContext) {
  keyedTick(ctx, flipHigh("ke"), 0.78, 0.95, 1.3);
}

/** .beat — same two-tone family, lighter. */
export function playBeatMark(ctx: AudioContext) {
  keyedTick(ctx, flipHigh("beat"), 1.05, 0.7, 0.85);
}

/** Sunrise / sunset — the day lane's real gates. */
export function playDayGate(ctx: AudioContext, gate: "sunrise" | "sunset") {
  if (audioSilenced) return;
  if (ctx.state !== "running") void ctx.resume();
  const t0 = ctx.currentTime;
  const rise = gate === "sunrise";
  const out = bellBus(ctx);
  const noise = noiseBuffer(ctx, 1.5);
  bellStrike(ctx, out, noise, harmonic(rise ? 12 : 8), 0.3, 4.4, t0);
  bellStrike(ctx, out, noise, harmonic(rise ? 18 : 6), 0.16, 3.6, t0 + 0.35);
}

/** Slow sky — moon sector, wuku, pancawara, season. Rare on purpose. */
export function playSlowSkyMark(ctx: AudioContext, kind: "moon" | "wuku" | "pancawara" | "season") {
  const scale = { moon: 0.42, wuku: 0.38, pancawara: 0.34, season: 0.3 }[kind];
  keyedTick(ctx, flipHigh(kind), scale, 1.25, 2.4);
}

// ─── Schumann atmosphere (32.5 Hz “song of the planet”) ─────────────────────

export const SCHUMANN_HZ = 32.5;

type SchumannBed = {
  master: GainNode;
  sources: Array<OscillatorNode | AudioBufferSourceNode>;
  nodes: AudioNode[];
  timers: number[];
};

let schumannBed: SchumannBed | null = null;

const SCHUMANN_FUND = 7.83;

/**
 * Calm deep-breath bed: 32.5 Hz core + audible harmonics, delay/reverb, slow inhale/exhale.
 * Occasional harmonic blooms from the Schumann series add texture without crowding the pad.
 */
export function startSchumannAtmosphere(ctx: AudioContext): void {
  if (audioSilenced || audioParked) return;
  if (schumannBed) return;
  if (ctx.state !== "running") void ctx.resume();

  const out = bedBus(ctx);
  const master = ctx.createGain();
  master.gain.setValueAtTime(0.0001, ctx.currentTime);
  master.gain.exponentialRampToValueAtTime(0.055, ctx.currentTime + 3.5);

  const echo = createEcho(ctx, out, 0.55, 0.28, 0.2);
  const hall = createEcho(ctx, out, 1.15, 0.2, 0.12);
  master.connect(out);
  master.connect(echo);
  master.connect(hall);

  const sources: Array<OscillatorNode | AudioBufferSourceNode> = [];
  const nodes: AudioNode[] = [master, echo, hall];
  const timers: number[] = [];

  // Gentle breath — shallow so it never reads as cut/play.
  const vca = ctx.createGain();
  vca.gain.setValueAtTime(0.55, ctx.currentTime);
  vca.connect(master);
  nodes.push(vca);

  const breathLfo = ctx.createOscillator();
  breathLfo.type = "sine";
  breathLfo.frequency.setValueAtTime(0.07, ctx.currentTime);
  const breathDepth = ctx.createGain();
  breathDepth.gain.setValueAtTime(0.06, ctx.currentTime);
  breathLfo.connect(breathDepth);
  breathDepth.connect(vca.gain);
  breathLfo.start();
  sources.push(breathLfo);
  nodes.push(breathDepth);

  const partials: Array<{ hz: number; level: number; type: OscillatorType }> = [
    { hz: SCHUMANN_HZ, level: 0.7, type: "sine" },
    { hz: SCHUMANN_FUND, level: 0.28, type: "sine" },
    { hz: 14.3, level: 0.2, type: "sine" },
    { hz: 20.8, level: 0.16, type: "sine" },
    { hz: 65, level: 0.32, type: "sine" }, // audible warmth
    { hz: 97.5, level: 0.18, type: "triangle" },
    { hz: 130, level: 0.1, type: "sine" },
    { hz: 195, level: 0.06, type: "sine" },
  ];

  for (const p of partials) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const lp = ctx.createBiquadFilter();
    osc.type = p.type;
    osc.frequency.setValueAtTime(p.hz, ctx.currentTime);
    // Slow living drift
    osc.frequency.linearRampToValueAtTime(p.hz * 1.004, ctx.currentTime + 12);
    osc.frequency.linearRampToValueAtTime(p.hz * 0.997, ctx.currentTime + 24);
    osc.frequency.linearRampToValueAtTime(p.hz, ctx.currentTime + 36);
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(Math.max(120, p.hz * 5), ctx.currentTime);
    gain.gain.setValueAtTime(p.level, ctx.currentTime);
    osc.connect(lp);
    lp.connect(gain);
    gain.connect(vca);
    osc.start();
    sources.push(osc);
    nodes.push(gain, lp);
  }

  // Soft air / earth hiss through the breath VCA
  const hiss = ctx.createBufferSource();
  hiss.buffer = noiseBuffer(ctx, 2);
  hiss.loop = true;
  const hissLp = ctx.createBiquadFilter();
  hissLp.type = "lowpass";
  hissLp.frequency.setValueAtTime(240, ctx.currentTime);
  const hissGain = ctx.createGain();
  hissGain.gain.setValueAtTime(0.045, ctx.currentTime);
  hiss.connect(hissLp);
  hissLp.connect(hissGain);
  hissGain.connect(vca);
  hiss.start();
  sources.push(hiss);
  nodes.push(hissLp, hissGain);

  // Intermittent harmonic blooms — Schumann multiples that swell in and out
  const bloomVoices: Array<{ gain: GainNode; peak: number }> = [
    { hz: SCHUMANN_FUND * 5, peak: 0.09 }, // ~39.15
    { hz: SCHUMANN_FUND * 7, peak: 0.07 }, // ~54.8
    { hz: SCHUMANN_HZ * 1.5, peak: 0.08 }, // ~48.75 (fifth above core)
    { hz: SCHUMANN_FUND * 10, peak: 0.06 }, // ~78.3
    { hz: SCHUMANN_HZ * 5, peak: 0.05 }, // 162.5
    { hz: SCHUMANN_FUND * 13, peak: 0.045 }, // ~101.8
  ].map(({ hz, peak }) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const lp = ctx.createBiquadFilter();
    osc.type = "sine";
    osc.frequency.setValueAtTime(hz, ctx.currentTime);
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(Math.max(180, hz * 4), ctx.currentTime);
    lp.Q.setValueAtTime(0.7, ctx.currentTime);
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    osc.connect(lp);
    lp.connect(gain);
    gain.connect(vca);
    osc.start();
    sources.push(osc);
    nodes.push(gain, lp);
    return { gain, peak };
  });

  const scheduleBloom = () => {
    if (!schumannBed) return;
    const voice = bloomVoices[Math.floor(Math.random() * bloomVoices.length)];
    if (!voice) return;
    const now = ctx.currentTime;
    const rise = 1.2 + Math.random() * 2.2;
    const hold = 0.4 + Math.random() * 1.6;
    const fall = 2.0 + Math.random() * 3.5;
    const level = voice.peak * (0.55 + Math.random() * 0.45);
    try {
      voice.gain.gain.cancelScheduledValues(now);
      voice.gain.gain.setValueAtTime(Math.max(0.0001, voice.gain.gain.value), now);
      voice.gain.gain.exponentialRampToValueAtTime(level, now + rise);
      voice.gain.gain.exponentialRampToValueAtTime(level * 0.85, now + rise + hold);
      voice.gain.gain.exponentialRampToValueAtTime(0.0001, now + rise + hold + fall);
    } catch {
      /* ignore scheduling races on teardown */
    }
    const nextMs = 2800 + Math.random() * 7200;
    const id = window.setTimeout(scheduleBloom, nextMs);
    timers.push(id);
  };
  // First bloom after the bed has faded in
  timers.push(window.setTimeout(scheduleBloom, 4200 + Math.random() * 2400));

  schumannBed = { master, sources, nodes, timers };
}

export function stopSchumannAtmosphere(opts?: { fadeSec?: number }): void {
  if (!schumannBed) return;
  const bed = schumannBed;
  const { master, sources, timers } = bed;
  for (const id of timers) window.clearTimeout(id);
  timers.length = 0;
  const ctx = master.context;
  const t = ctx.currentTime;
  const fadeSec = Math.max(0.05, opts?.fadeSec ?? 0.16);
  try {
    master.gain.cancelScheduledValues(t);
    master.gain.setValueAtTime(Math.max(0.0001, master.gain.value), t);
    master.gain.exponentialRampToValueAtTime(0.0001, t + fadeSec);
  } catch {
    try {
      master.gain.value = 0.0001;
    } catch {
      /* ignore */
    }
  }
  // Schedule stops in the audio graph (survives pagehide better than setTimeout alone).
  const stopAt = t + fadeSec + 0.02;
  for (const s of sources) {
    try {
      s.stop(stopAt);
    } catch {
      /* already stopped / not started */
    }
  }
  const tearDown = () => {
    if (schumannBed !== bed) return;
    for (const s of sources) {
      try {
        s.disconnect();
      } catch {
        /* ignore */
      }
    }
    try {
      master.disconnect();
    } catch {
      /* ignore */
    }
    schumannBed = null;
  };
  window.setTimeout(tearDown, Math.ceil(fadeSec * 1000) + 60);
}

/**
 * Soft park for brief tab/visibility flickers — fade ALL buses (including
 * Heliodrome chord) then suspend. Keep graphs so restore doesn't rebuild.
 */
export function parkClockAudio(opts?: { fadeMs?: number }): void {
  if (audioSilenced) return;
  const fadeMs = Math.max(opts?.fadeMs ?? AUDIO_BUS.LEAVE_MS, AUDIO_BUS.LEAVE_MS);
  const fadeSec = fadeMs / 1000;
  const epoch = ++muteEpoch;
  audioParked = true;

  const ctx = sharedCtx;
  if (ctx) ensureAudioBus(ctx);
  fadeAllForLeave(fadeMs);

  const t = ctx?.currentTime ?? 0;
  if (sharedMaster && ctx) {
    try {
      sharedMaster.gain.cancelScheduledValues(t);
      sharedMaster.gain.setValueAtTime(Math.max(0.0001, sharedMaster.gain.value), t);
      sharedMaster.gain.exponentialRampToValueAtTime(0.0001, t + fadeSec);
    } catch {
      try {
        sharedMaster.gain.value = 0.0001;
      } catch {
        /* ignore */
      }
    }
  }
  if (sharedBedOut && ctx) {
    try {
      sharedBedOut.gain.cancelScheduledValues(t);
      sharedBedOut.gain.setValueAtTime(Math.max(0.0001, sharedBedOut.gain.value), t);
      sharedBedOut.gain.exponentialRampToValueAtTime(0.0001, t + fadeSec);
    } catch {
      try {
        sharedBedOut.gain.value = 0.0001;
      } catch {
        /* ignore */
      }
    }
  }
  if (schumannBed) {
    try {
      const m = schumannBed.master;
      m.gain.cancelScheduledValues(t);
      m.gain.setValueAtTime(Math.max(0.0001, m.gain.value), t);
      m.gain.exponentialRampToValueAtTime(0.0001, t + fadeSec);
    } catch {
      /* ignore */
    }
  }

  if (ctx) {
    window.setTimeout(() => {
      if (epoch !== muteEpoch || !audioParked || audioSilenced) return;
      try {
        void ctx.suspend();
      } catch {
        /* ignore */
      }
    }, fadeMs + 80);
  }
}

/** Undo park — resume bed without rebuilding oscillators. */
export function unparkClockAudio(): void {
  if (audioSilenced) return;
  muteEpoch += 1;
  audioParked = false;
  const ctx = sharedCtx;
  if (ctx && ctx.state === "suspended") {
    void ctx.resume();
  }
  if (ctx) ensureAudioBus(ctx);
  restoreAfterLeave(280);
  const t = ctx?.currentTime ?? 0;
  if (sharedMaster) {
    try {
      sharedMaster.gain.cancelScheduledValues(t);
      sharedMaster.gain.setValueAtTime(Math.max(0.0001, sharedMaster.gain.value), t);
      sharedMaster.gain.exponentialRampToValueAtTime(MASTER_CEILING, t + 0.28);
    } catch {
      try {
        sharedMaster.gain.value = MASTER_CEILING;
      } catch {
        /* ignore */
      }
    }
  }
  if (sharedBedOut) {
    try {
      sharedBedOut.gain.cancelScheduledValues(t);
      sharedBedOut.gain.setValueAtTime(Math.max(0.0001, sharedBedOut.gain.value), t);
      sharedBedOut.gain.exponentialRampToValueAtTime(BED_CEILING, t + 0.28);
    } catch {
      try {
        sharedBedOut.gain.value = BED_CEILING;
      } catch {
        /* ignore */
      }
    }
  }
  if (schumannBed) {
    try {
      const m = schumannBed.master;
      m.gain.cancelScheduledValues(t);
      m.gain.setValueAtTime(Math.max(0.0001, m.gain.value), t);
      m.gain.exponentialRampToValueAtTime(0.055, t + 0.35);
    } catch {
      /* ignore */
    }
  }
}

/**
 * Hard mute — stone off / leave app. Tears down the bed.
 * Fade ALL buses (including Heliodrome), then suspend after the dissolve.
 */
export function muteClockAudio(opts?: { fadeMs?: number }): void {
  const fadeMs = Math.max(opts?.fadeMs ?? AUDIO_BUS.LEAVE_MS, AUDIO_BUS.LEAVE_MS);
  const fadeSec = fadeMs / 1000;
  const epoch = ++muteEpoch;
  audioSilenced = true;
  audioParked = false;

  if (typeof navigator !== "undefined" && navigator.vibrate) {
    try {
      navigator.vibrate(0);
    } catch {
      /* ignore */
    }
  }
  // Do NOT silenceHtmlMedia here — that paused the keep-awake video and
  // thrashed iOS audio sessions (heard as chopped bed).

  const ctx = sharedCtx;
  if (ctx) ensureAudioBus(ctx);
  fadeAllForLeave(fadeMs);

  const t = ctx?.currentTime ?? 0;
  if (sharedMaster && ctx) {
    try {
      sharedMaster.gain.cancelScheduledValues(t);
      sharedMaster.gain.setValueAtTime(Math.max(0.0001, sharedMaster.gain.value), t);
      sharedMaster.gain.exponentialRampToValueAtTime(0.0001, t + fadeSec);
    } catch {
      try {
        sharedMaster.gain.value = 0.0001;
      } catch {
        /* ignore */
      }
    }
  }
  if (sharedBedOut && ctx) {
    try {
      sharedBedOut.gain.cancelScheduledValues(t);
      sharedBedOut.gain.setValueAtTime(Math.max(0.0001, sharedBedOut.gain.value), t);
      sharedBedOut.gain.exponentialRampToValueAtTime(0.0001, t + fadeSec);
    } catch {
      try {
        sharedBedOut.gain.value = 0.0001;
      } catch {
        /* ignore */
      }
    }
  }

  stopSchumannAtmosphere({ fadeSec });
  for (const fn of muteHooks) {
    try {
      fn();
    } catch {
      /* ignore */
    }
  }

  if (ctx) {
    window.setTimeout(() => {
      if (epoch !== muteEpoch || !audioSilenced) return;
      try {
        void ctx.suspend();
      } catch {
        /* ignore */
      }
    }, fadeMs + 80);
  }
}

/** Restore master bus level after an intentional mute (stone back on / foreground). */
export function unmuteClockAudio(): void {
  const wasSilenced = audioSilenced;
  muteEpoch += 1;
  audioSilenced = false;
  audioParked = false;
  const ctx = sharedCtx;
  if (ctx && ctx.state === "suspended") {
    void ctx.resume();
  }
  if (ctx) {
    ensureAudioBus(ctx);
    restoreAfterLeave(wasSilenced ? 320 : 80);
  }
  if (sharedBedOut) {
    try {
      const t = sharedBedOut.context.currentTime;
      sharedBedOut.gain.cancelScheduledValues(t);
      sharedBedOut.gain.setValueAtTime(
        wasSilenced ? 0.0001 : Math.max(0.0001, sharedBedOut.gain.value),
        t,
      );
      sharedBedOut.gain.exponentialRampToValueAtTime(BED_CEILING, t + (wasSilenced ? 0.3 : 0.05));
    } catch {
      try {
        sharedBedOut.gain.value = BED_CEILING;
      } catch {
        /* ignore */
      }
    }
  }
  if (sharedMaster) {
    // Already open — do not re-slam gain to ~0.
    if (!wasSilenced && sharedMaster.gain.value > MASTER_CEILING * 0.45) {
      try {
        const t = sharedMaster.context.currentTime;
        sharedMaster.gain.cancelScheduledValues(t);
        sharedMaster.gain.setValueAtTime(MASTER_CEILING, t);
      } catch {
        /* ignore */
      }
    } else {
      try {
        const t = sharedMaster.context.currentTime;
        sharedMaster.gain.cancelScheduledValues(t);
        sharedMaster.gain.setValueAtTime(0.0001, t);
        sharedMaster.gain.exponentialRampToValueAtTime(MASTER_CEILING, t + 0.25);
      } catch {
        try {
          sharedMaster.gain.value = MASTER_CEILING;
        } catch {
          /* ignore */
        }
      }
    }
  }
  for (const fn of unmuteHooks) {
    try {
      fn();
    } catch {
      /* ignore */
    }
  }
}

export function isSchumannAtmosphereRunning(): boolean {
  return schumannBed != null;
}

/**
 * Crystal tap on a Heliodrome jewel (Paulo 11-11): struck glass / small singing bowl, short and quiet,
 * pitched on a NOW-Chord scale degree two octaves up so it never clashes with the bed. One voice at a time:
 * a new tap fades the last one out first.
 */
let crystalVoice: { gain: GainNode; stopAt: number } | null = null;
export function playCrystalTap(ctx: AudioContext, degree: number) {
  if (audioSilenced || audioParked) return;
  if (ctx.state !== "running") void ctx.resume();
  const t = ctx.currentTime;
  if (crystalVoice && crystalVoice.stopAt > t) {
    crystalVoice.gain.gain.cancelScheduledValues(t);
    crystalVoice.gain.gain.setTargetAtTime(0.0001, t, 0.02);
  }
  const f0 = pitchHz(14 + (((degree % 7) + 7) % 7));
  const out = ctx.createGain();
  out.gain.setValueAtTime(0.0001, t);
  out.gain.exponentialRampToValueAtTime(0.05, t + 0.006);
  out.gain.exponentialRampToValueAtTime(0.0001, t + 1.3);
  out.connect(masterBus(ctx));
  // Bowl-like partials: the fundamental, its octave and a soft twelfth (all chord tones), slight beating.
  const partials: [number, number][] = [
    [1, 1],
    [1.003, 0.35],
    [2, 0.28],
    [3, 0.1],
  ];
  for (const [mult, g] of partials) {
    const o = ctx.createOscillator();
    const og = ctx.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(f0 * mult, t);
    og.gain.setValueAtTime(g, t);
    og.gain.exponentialRampToValueAtTime(0.0001, t + 1.3 / mult);
    o.connect(og);
    og.connect(out);
    o.start(t);
    o.stop(t + 1.35);
  }
  crystalVoice = { gain: out, stopAt: t + 1.3 };
}
