/**
 * The Pythia's guide voice — one narrator for every guided surface.
 *
 * Delivery chain, in order: a bundled clip in /voice/<id>.m4a, then on-device speech
 * synthesis. Nothing is fetched from a provider at runtime and no spoken text leaves
 * the device. The guide is narration, not a character: warm, measured and unhurried,
 * and always under the person's control (the Voice button, or silence on leaving).
 *
 * The voice itself — timbre, cadence, pronunciation — is specified by Tina in
 * HOMEBASE/staging/delphi/PYTHIA-VOICE.md. This module only delivers the line.
 */

import { audioBusInput, duck, fadeIn, fadeOut, unduck } from "./audioBus";
import { getClockAudio } from "./clockSfx";
import { mediaArrived } from "./bundledMedia";

const VOICE_KEY = "pm-guide-voice";
const VOICE_ASSET_ROOT = "/voice/";
/** Beds sit under the voice; the same value for clips and device speech. */
const GUIDE_DUCK_DB = 9;

const clipCache = new Map<string, AudioBuffer>();
const clipLoads = new Map<string, Promise<AudioBuffer | null>>();
let activeClip: AudioBufferSourceNode | null = null;
/** A late-arriving clip must never speak over a newer line. */
let speakGeneration = 0;

/** Playback clock for the word-by-word transcript; no text or audio leaves the device. */
export type GuideVoiceProgress = {
  id: string | null;
  playing: boolean;
  elapsed: number;
  duration: number;
};

type ProgressListener = (progress: GuideVoiceProgress) => void;
const progressListeners = new Set<ProgressListener>();
/** A timer, not rAF: rAF is paused in background tabs and review panes. */
let progressTimer = 0;

export function subscribeGuideVoice(listener: ProgressListener): () => void {
  progressListeners.add(listener);
  return () => { progressListeners.delete(listener); };
}

function emitProgress(progress: GuideVoiceProgress): void {
  for (const listener of progressListeners) {
    try { listener(progress); } catch { /* a bad listener must not stop the voice */ }
  }
}

function stopProgress(): void {
  if (progressTimer) window.clearInterval(progressTimer);
  progressTimer = 0;
  emitProgress({ id: null, playing: false, elapsed: 0, duration: 0 });
}

/** One timer clock shared by bundled clips and device speech. */
function runProgress(id: string, duration: number): void {
  if (progressTimer) window.clearInterval(progressTimer);
  const ctx = getClockAudio();
  const now = () => (ctx ? ctx.currentTime : performance.now() / 1000);
  const started = now();
  progressTimer = window.setInterval(() => {
    const elapsed = Math.min(duration, Math.max(0, now() - started));
    emitProgress({ id, playing: true, elapsed, duration });
    if (elapsed >= duration) {
      window.clearInterval(progressTimer);
      progressTimer = 0;
    }
  }, 50);
}

/** Low, warm English voices — Tina's Pythia fallback shortlist, ordered by preference. */
const GENTLE_VOICES = [
  "sonia",
  "serena",
  "karen",
  "moira",
  "google uk english female",
  "samantha",
  "victoria",
  "aria",
  "microsoft aria",
  "fiona",
  "tessa",
  "jenny",
  "allison",
  "zira",
  "google us english",
  "female",
];

const MALE_VOICES = ["david", "mark", "daniel", "alex", "george", "rishi", "guy", "geraint", "male"];

export function guideVoiceSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    typeof window.SpeechSynthesisUtterance !== "undefined"
  );
}

/** True when a bundled clip or on-device speech can narrate (clips do not need speechSynthesis). */
export function guideNarrationAvailable(): boolean {
  if (typeof window === "undefined") return false;
  if (guideVoiceSupported()) return true;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  return !!Ctor;
}

export function guideVoiceEnabled(): boolean {
  try {
    return localStorage.getItem(VOICE_KEY) !== "off";
  } catch {
    return true;
  }
}

export function setGuideVoiceEnabled(on: boolean): void {
  try {
    localStorage.setItem(VOICE_KEY, on ? "on" : "off");
  } catch {
    /* private mode */
  }
}

/** Bundled narration asset for a stable line id, e.g. `pilgrim.pythia`. */
export function guideClipUrl(id: string): string {
  const safe = id
    .replace(/[^a-z0-9_-]/gi, "-")
    .replace(/^-+|-+$/g, "");
  return `${VOICE_ASSET_ROOT}${safe || "line"}.m4a`;
}

/** Device-TTS fallback text: straight typography, one space, Greek maxim pronounceable. */
export function normalizeGuideText(text: string): string {
  return text
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/ΓΝΩΘΙ ΣΑΥΤΟΝ/gi, "gnothi seauton")
    .replace(/\s+/g, " ")
    .trim();
}

function loadGuideClip(id: string): Promise<AudioBuffer | null> {
  const cached = clipCache.get(id);
  if (cached) return Promise.resolve(cached);
  const running = clipLoads.get(id);
  if (running) return running;

  const ctx = getClockAudio();
  if (!ctx || typeof fetch !== "function") return Promise.resolve(null);

  const load = fetch(guideClipUrl(id))
    .then(res => (mediaArrived(res) ? res.arrayBuffer() : null))
    .then(data => (data ? ctx.decodeAudioData(data) : null))
    .catch(() => null)
    .then(buffer => {
      clipLoads.delete(id);
      if (buffer) clipCache.set(id, buffer);
      return buffer;
    });
  clipLoads.set(id, load);
  return load;
}

/** Warm clips while a guide box opens so the voice never waits on a fetch. */
export function preloadGuideVoice(ids: readonly string[]): void {
  if (!guideVoiceEnabled()) return;
  for (const id of ids) void loadGuideClip(id);
}

function playGuideClip(buffer: AudioBuffer, id: string): boolean {
  const ctx = getClockAudio();
  if (!ctx) return false;
  try {
    if (ctx.state === "suspended") void ctx.resume();
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(audioBusInput("media", ctx));
    fadeIn("media", 180, 1);
    duck("bed", GUIDE_DUCK_DB, 300);
    duck("splash", GUIDE_DUCK_DB, 300);
    duck("chord", GUIDE_DUCK_DB, 300);
    source.onended = () => {
      if (activeClip === source) activeClip = null;
      stopProgress();
      fadeOut("media", 420);
      unduck("bed", 420);
      unduck("splash", 420);
    unduck("chord", 420);
    };
    activeClip = source;
    source.start(0);
    runProgress(id, buffer.duration);
    return true;
  } catch {
    stopProgress();
    fadeOut("media", 240);
    unduck("bed", 240);
    unduck("splash", 240);
    unduck("chord", 240);
    return false;
  }
}

function pickGentleVoice(): SpeechSynthesisVoice | null {
  if (!guideVoiceSupported()) return null;
  let voices: SpeechSynthesisVoice[] = [];
  try {
    voices = window.speechSynthesis.getVoices();
  } catch {
    return null;
  }
  if (!voices.length) return null;

  const english = voices.filter(v => /^en([-_]|$)/i.test(v.lang));
  const pool = english.length ? english : voices;

  const score = (v: SpeechSynthesisVoice): number => {
    const name = v.name.toLowerCase();
    let s = 0;
    const rank = GENTLE_VOICES.findIndex(hint => name.includes(hint));
    if (rank >= 0) s += 20 - rank;
    if (MALE_VOICES.some(hint => name.includes(hint))) s -= 20;
    if (/natural|neural|premium/.test(name)) s += 3;
    if (/en[-_]gb/i.test(v.lang)) s += 2;
    if (v.localService) s += 1;
    return s;
  };

  return [...pool].sort((a, b) => score(b) - score(a))[0] ?? null;
}

/** Stop any guide line in flight and put the app's beds back to their normal level. */
export function stopGuideVoice(): void {
  speakGeneration += 1;
  stopProgress();
  if (guideVoiceSupported()) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      /* ignore */
    }
  }
  if (activeClip) {
    const source = activeClip;
    activeClip = null;
    try {
      source.onended = null;
      // the media channel fades below; the voice stops once it is silent
      source.stop(source.context.currentTime + 0.26);
    } catch {
      /* already ended */
    }
  }
  fadeOut("media", 240);
  unduck("bed", 240);
  unduck("splash", 240);
    unduck("chord", 240);
}

/**
 * Read one guide box. Returns false when voice is off or unavailable, so callers can
 * reflect that honestly. The film bed ducks under the voice and returns when it ends.
 */
export function speakGuide(text: string, id: string | null = null): boolean {
  if (!guideVoiceEnabled() || !guideVoiceSupported() || !text.trim()) return false;
  try {
    stopGuideVoice();
    const line = new SpeechSynthesisUtterance(normalizeGuideText(text));
    const voice = pickGentleVoice();
    if (voice) {
      line.voice = voice;
      line.lang = voice.lang;
    } else {
      line.lang = "en-US";
    }
    line.rate = 0.88;
    line.pitch = 0.96;
    line.volume = 0.85;
    const release = () => {
      stopProgress();
      unduck("bed", 400);
      unduck("splash", 400);
    unduck("chord", 400);
    };
    line.onend = release;
    line.onerror = release;
    duck("bed", GUIDE_DUCK_DB, 300);
    duck("splash", GUIDE_DUCK_DB, 300);
    duck("chord", GUIDE_DUCK_DB, 300);
    window.speechSynthesis.speak(line);
    const spoken = normalizeGuideText(text);
    // Device voices have no shared clock: pace the transcript at ~145 words/minute.
    const seconds = Math.max(1, (spoken.match(/\S+/g) || []).length / 2.42);
    runProgress(id ?? "device", seconds);
    return true;
  } catch {
    unduck("bed", 240);
    unduck("splash", 240);
    unduck("chord", 240);
    return false;
  }
}

/**
 * Speak one identified guide line. A bundled Pythia clip wins when it exists; device
 * speech is the offline fallback. Callers may ignore the promise — a stopped guide
 * makes a late-arriving clip harmless. `clipOnly` stays silent instead of using the phone's own voice.
 */
export async function speakGuideLine(id: string, text: string, clipOnly = false): Promise<boolean> {
  if (!guideVoiceEnabled() || !text.trim()) return false;
  stopGuideVoice();
  const generation = speakGeneration;

  // Unlock / resume first so the bundled m4a can decode and play (not silent TTS fallback).
  const ctx = getClockAudio();
  if (ctx?.state === "suspended") {
    try {
      await ctx.resume();
    } catch {
      /* autoplay policy — clip play will try again */
    }
  }
  if (generation !== speakGeneration) return false;

  const buffer = await loadGuideClip(id);
  if (generation !== speakGeneration) return false;
  if (buffer && playGuideClip(buffer, id)) return true;
  if (clipOnly) return false;

  return speakGuide(text, id);
}
