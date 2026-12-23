"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type PointerEvent as ReactPointerEvent } from "react";
import { DELPHI_BUILD } from "../../lib/buildStamp";
import { getClockAudio } from "../../lib/clockSfx";
import { trackEvent } from "../../lib/telemetry/client";
import {
  AUDIO_BUS,
  audioBusInput,
  ensureAudioBus,
  fadeIn,
  fadeOut,
} from "../../lib/audioBus";
import {
  afterClip,
  afterGuide,
  LAST_CLIP,
  markPilgrimGuideSeen,
  pilgrimGuideWanted,
  skipTo,
  type OpeningClipId,
  type OpeningPlan,
  type OpeningStep,
} from "../../lib/openingSequence";
import { PILGRIM_STEPS, type PilgrimStep, wantOmphalosHomeTour } from "../../lib/lore/pilgrimGuide";
import { GuideFilmLoop } from "./GuideFilmLoop";
import { GuideSlowFilm } from "./GuideSlowFilm";
import { GuideReadalong, type GuideProgress } from "./GuideReadalong";
import { loadWordTiming, type GuideWordTiming } from "../../lib/guideWords";
import {
  guideNarrationAvailable,
  guideVoiceEnabled,
  preloadGuideVoice,
  setGuideVoiceEnabled,
  speakGuideLine,
  stopGuideVoice,
  subscribeGuideVoice,
} from "../../lib/guideVoice";
import { mediaArrived } from "../../lib/bundledMedia";
import { isNativeShell } from "../../lib/native/shell";
import { followTilt } from "../../lib/stoneTilt";
import { requestOrientationPermission } from "../../lib/localSignals";

/**
 * Boot: Historical → Pythia → stairs → the cake offering (void), then the last guide box
 * or one quiet Enter opens the home. That tap also asks for location and motion.
 *
 * Hard rules:
 * - Videos are silent files (no AAC). Only matching Web Audio beds play sound.
 * - Exactly one clip at a time: kill prior bed hard before the next starts.
 * - Audio starts with the page. The bed plays as a normal audio file so the
 *   picture and its sound can open together. The clock context takes over
 *   only once the browser is actually letting it run. A tap still starts the
 *   bed if the browser held it, and a later tap skips to the cake's last frame
 *   (after SKIP_GUARD_MS, so that tap's ghost click can't skip). Enter is armed
 *   ENTER_ARM_MS after it shows, so one tap never runs through to the home.
 */

type ClipDef = { id: OpeningClipId; video: string; audio: string };

const CLIPS: readonly ClipDef[] = [
  {
    id: "historical",
    video: `/pneuma-boot-historical-g.mp4?v=${DELPHI_BUILD}`,
    audio: `/pneuma-boot-historical-audio.m4a?v=${DELPHI_BUILD}`,
  },
  {
    id: "pythia",
    video: `/pneuma-boot-pythia-g.mp4?v=${DELPHI_BUILD}`,
    audio: `/pneuma-boot-pythia-audio.m4a?v=${DELPHI_BUILD}`,
  },
  {
    id: "stairs",
    video: `/pneuma-boot-stairs-g.mp4?v=${DELPHI_BUILD}`,
    audio: `/pneuma-boot-stairs-audio.m4a?v=${DELPHI_BUILD}`,
  },
  {
    id: "void",
    video: `/pneuma-boot-void.mp4?v=${DELPHI_BUILD}`,
    audio: `/pneuma-boot-void-audio.m4a?v=${DELPHI_BUILD}`,
  },
] as const;

export const CAKE_LAST_FRAME = `/pneuma-boot-void-last.jpg?v=${DELPHI_BUILD}`;

const noSubscribe = () => () => {};
const HOLD_MS = 600;
/** A film that has not ended this long after it was asked to play is treated as ended. */
const STALL_MS = 25_000;
const GUIDE_ARM_MS = 500;
const UNLOCK_GUARD_MS = 1000;
const SKIP_GUARD_MS = 700;
const ENTER_ARM_MS = 650;
/** A tap aimed at "Tap to begin" that lands just after sound started on its own is not a skip. */
const BEGIN_TO_SKIP_MS = 1200;
const PREVIEW_SRC = `${CLIPS[0]!.video}&preview=1`;

/** Spoken form of one box: the title, then what pilgrims did, then what it means here. */
function guideScript(step: PilgrimStep): string {
  // The bundled takes speak without labels; the device fallback matches them.
  return `${step.title}. ${step.then} ${step.now}`;
}

export function OnyxSplash({
  onEnter,
  onPrimeAccess,
  asksAccess = false,
}: {
  onEnter: () => void;
  onPrimeAccess?: () => void;
  /** Location and motion have not been asked for yet: the closing tap will ask. */
  asksAccess?: boolean;
}) {
  const [guideOn] = useState(pilgrimGuideWanted);
  /** Narration preference: kind, soft-spoken, and the person's to switch off. */
  const [voiceOn, setVoiceOn] = useState(guideVoiceEnabled);
  const [voiceAvailable] = useState(guideNarrationAvailable);
  const planRef = useRef<OpeningPlan>({ guide: guideOn });
  const native = useSyncExternalStore(noSubscribe, isNativeShell, () => false);
  /** Which film's pilgrim box is open over its last frame, or null. */
  const [guideIdx, setGuideIdx] = useState<number | null>(null);
  const [wordTiming, setWordTiming] = useState<GuideWordTiming | null>(null);
  const [voiceProgress, setVoiceProgress] = useState<GuideProgress | null>(null);
  const [guideLeaving, setGuideLeaving] = useState(false);
  const [slowReady, setSlowReady] = useState(false);
  const guideLeaveTimer = useRef<number | null>(null);
  const guideIdxRef = useRef<number | null>(null);
  const guideArmedAt = useRef(0);
  const ctaRef = useRef<HTMLButtonElement | null>(null);
  const stallTimer = useRef<number | null>(null);
  /** The current clip's bed may be (re)started; false once its picture has ended. */
  const bedWantedRef = useRef(true);
  const endOnLoadRef = useRef(false);
  const enterArmedAt = useRef(Number.POSITIVE_INFINITY);
  const enterRef = useRef<HTMLButtonElement | null>(null);
  const stoneRef = useRef<HTMLDivElement | null>(null);
  const [atEnd, setAtEnd] = useState(false);
  const atEndRef = useRef(false);
  const entered = useRef(false);
  const unlockedRef = useRef(false);
  const unlockingRef = useRef(false);
  const guardUntil = useRef(0);
  const skipAllowedAt = useRef(Number.POSITIVE_INFINITY);
  const audioGen = useRef(0);
  const clipIdxRef = useRef(0);
  const bufferSrcRef = useRef<AudioBufferSourceNode | null>(null);
  const dryGainRef = useRef<GainNode | null>(null);
  const audioCache = useRef<Map<string, AudioBuffer>>(new Map());
  const holdTimer = useRef<number | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  /** The outgoing film's last frame, held under the next film while it fades in. */
  const ghostRef = useRef<HTMLCanvasElement | null>(null);
  const [ghostOn, setGhostOn] = useState(false);
  const fileBedRef = useRef<HTMLAudioElement | null>(null);
  /** Invalidates stale load/play/audio handlers. */
  const sessionRef = useRef(0);

  const [clipIdx, setClipIdx] = useState(0);
  const [videoKey, setVideoKey] = useState(0);
  const [filmSrc, setFilmSrc] = useState(PREVIEW_SRC);
  const [videoReady, setVideoReady] = useState(false);
  const [veilOn, setVeilOn] = useState(true);
  const [needTap, setNeedTap] = useState(true);
  const [unlocked, setUnlocked] = useState(false);

  /** `keepFile`: the bed about to (re)start on the shared file element is left playing. */
  const killAudioHard = (keepFile?: string) => {
    audioGen.current += 1;
    const file = fileBedRef.current;
    if (file && !file.paused && file.dataset.bed !== keepFile) {
      try { file.pause(); } catch { /* ignore */ }
    }
    const src = bufferSrcRef.current;
    const dry = dryGainRef.current;
    bufferSrcRef.current = null;
    dryGainRef.current = null;
    if (dry) {
      try {
        const t = dry.context.currentTime;
        dry.gain.cancelScheduledValues(t);
        dry.gain.setValueAtTime(AUDIO_BUS.SILENCE, t);
      } catch {
        /* ignore */
      }
      try {
        dry.disconnect();
      } catch {
        /* ignore */
      }
    }
    if (src) {
      try {
        src.onended = null;
        src.stop();
      } catch {
        /* already stopped */
      }
      try {
        src.disconnect();
      } catch {
        /* ignore */
      }
    }
    fadeOut("splash", 40);
  };

  const dissolveAudioOut = () => {
    const gen = audioGen.current;
    const dry = dryGainRef.current;
    const src = bufferSrcRef.current;
    if (!dry || !src) {
      const file = fileBedRef.current;
      if (file && !file.paused) {
        const from = file.volume;
        const t0 = performance.now();
        const ms = AUDIO_BUS.CLIP_FADE_OUT_MS;
        const step = () => {
          if (fileBedRef.current !== file) return;
          const k = Math.min(1, (performance.now() - t0) / ms);
          file.volume = from * (1 - k);
          if (k < 1) requestAnimationFrame(step);
          else {
            try { file.pause(); } catch { /* ignore */ }
          }
        };
        requestAnimationFrame(step);
        fadeOut("splash", ms);
        return;
      }
      killAudioHard();
      return;
    }
    const t = dry.context.currentTime;
    const ms = AUDIO_BUS.CLIP_FADE_OUT_MS;
    try {
      dry.gain.cancelScheduledValues(t);
      dry.gain.setValueAtTime(Math.max(AUDIO_BUS.SILENCE, dry.gain.value), t);
      dry.gain.exponentialRampToValueAtTime(AUDIO_BUS.SILENCE, t + ms / 1000);
    } catch {
      /* ignore */
    }
    fadeOut("splash", ms);
    window.setTimeout(() => {
      if (audioGen.current !== gen) return;
      killAudioHard();
    }, ms + 40);
  };

  const finish = (fromGesture: boolean) => {
    if (entered.current) return;
    entered.current = true;
    if (stallTimer.current != null) {
      window.clearTimeout(stallTimer.current);
      stallTimer.current = null;
    }
    trackEvent(fromGesture ? "splash_skip" : "splash_complete", `clip ${clipIdxRef.current + 1}`);
    sessionRef.current += 1;
    if (holdTimer.current != null) {
      window.clearTimeout(holdTimer.current);
      holdTimer.current = null;
    }
    dissolveAudioOut();
    const v = videoRef.current;
    if (v) {
      try {
        v.pause();
      } catch {
        /* ignore */
      }
    }
    if (fromGesture) onPrimeAccess?.();
    onEnter();
  };

  const ensureBuffer = async (ctx: AudioContext, url: string) => {
    const hit = audioCache.current.get(url);
    if (hit) return hit;
    const res = await fetch(url);
    if (!mediaArrived(res)) throw new Error(`audio ${res.status}`);
    const buf = await ctx.decodeAudioData((await res.arrayBuffer()).slice(0));
    audioCache.current.set(url, buf);
    return buf;
  };

  const fileBed = () => {
    if (!fileBedRef.current) {
      const el = new Audio();
      el.preload = "auto";
      el.autoplay = true;
      el.addEventListener("playing", () => setNeedTap(false));
      fileBedRef.current = el;
    }
    return fileBedRef.current;
  };

  /** Speakers first. A suspended clock context stays silent, so the file plays on its own. */
  const playFileBed = (url: string) => {
    const el = fileBed();
    if (el.dataset.bed !== url) {
      el.dataset.bed = url;
      el.src = url;
    }
    el.volume = 1;
    void el.play().then(() => setNeedTap(false)).catch(() => {});
  };

  const stopFileBed = () => {
    const el = fileBedRef.current;
    if (!el) return;
    try { el.pause(); } catch { /* ignore */ }
  };

  /** Start ONLY forIdx’s dry bed — never another clip’s. */
  const playClipAudio = async (forIdx: number, session: number) => {
    const clip = CLIPS[forIdx];
    if (!clip || entered.current) return;
    if (sessionRef.current !== session) return;
    if (clipIdxRef.current !== forIdx) return;
    if (!bedWantedRef.current) return;

    killAudioHard(clip.audio);
    const heard = fileBed();
    if (heard.dataset.bed !== clip.audio) {
      heard.dataset.bed = clip.audio;
      heard.src = clip.audio;
    }
    heard.volume = 1;
    try {
      await heard.play();
      setNeedTap(false);
      return;
    } catch {
      /* The file was held. The clock context is the other door. */
    }

    const gen = ++audioGen.current;
    const ctx = getClockAudio();
    if (!ctx) return;
    if (ctx.state === "suspended") {
      try {
        await ctx.resume();
      } catch {
        return;
      }
    }
    if (ctx.state !== "running") return;
    if (audioGen.current !== gen || sessionRef.current !== session) return;

    ensureAudioBus(ctx);
    let buf: AudioBuffer;
    try {
      buf = await ensureBuffer(ctx, clip.audio);
    } catch {
      return;
    }
    if (
      audioGen.current !== gen ||
      sessionRef.current !== session ||
      clipIdxRef.current !== forIdx ||
      entered.current ||
      !bedWantedRef.current
    ) {
      return;
    }

    const src = ctx.createBufferSource();
    src.buffer = buf;
    const dry = ctx.createGain();
    dry.gain.value = AUDIO_BUS.SILENCE;
    src.connect(dry);
    dry.connect(audioBusInput("splash", ctx));

    const t0 = ctx.currentTime;
    dry.gain.setValueAtTime(AUDIO_BUS.SILENCE, t0);
    dry.gain.exponentialRampToValueAtTime(1, t0 + AUDIO_BUS.CLIP_FADE_IN_MS / 1000);
    fadeIn("splash", AUDIO_BUS.CLIP_FADE_IN_MS, 1);

    src.onended = () => {
      if (bufferSrcRef.current === src) {
        bufferSrcRef.current = null;
        dryGainRef.current = null;
      }
    };
    stopFileBed();
    src.start(0);
    setNeedTap(false);
    bufferSrcRef.current = src;
    dryGainRef.current = dry;
  };

  /** Copy the film's current frame onto the ghost canvas; false when there is no frame. */
  const holdGhostFrame = (): boolean => {
    const v = videoRef.current;
    const c = ghostRef.current;
    if (!v || !c || v.readyState < 2 || !v.videoWidth || !v.videoHeight) return false;
    try {
      c.width = v.videoWidth;
      c.height = v.videoHeight;
      const g = c.getContext("2d");
      if (!g) return false;
      g.drawImage(v, 0, 0, c.width, c.height);
      setGhostOn(true);
      return true;
    } catch {
      return false;
    }
  };

  /**
   * Crossfade between films: the outgoing last frame stays under the next film while it
   * fades in. Without a frame to hold (first film, a jump to the cake), fade through black.
   */
  const goToClip = (idx: number, endOnLoad = false, immediate = false) => {
    if (entered.current || idx < 0 || idx >= CLIPS.length) return;
    const clip = CLIPS[idx];
    if (!clip) return;

    if (!endOnLoad) dissolveAudioOut();
    endOnLoadRef.current = endOnLoad;
    bedWantedRef.current = !endOnLoad;
    const session = ++sessionRef.current;
    if (stallTimer.current != null) window.clearTimeout(stallTimer.current);
    stallTimer.current = endOnLoad
      ? null
      : window.setTimeout(() => {
          stallTimer.current = null;
          if (sessionRef.current === session && !entered.current) clipFinished();
        }, STALL_MS);
    const crossfade = !immediate && !endOnLoad && holdGhostFrame();
    clipIdxRef.current = idx;
    setClipIdx(idx);
    if (!crossfade) setVeilOn(true);
    setVideoReady(false);
    guardUntil.current = Date.now() + UNLOCK_GUARD_MS;

    const swap = () => {
      if (sessionRef.current !== session || entered.current) return;
      setFilmSrc(`${clip.video}&i=${idx}&s=${session}`);
      setVideoKey(k => k + 1);
    };
    if (immediate || crossfade) swap();
    else window.setTimeout(swap, 420); // the veil is well up before the picture changes
  };

  /** After each remount: mute → play THIS picture → start THIS bed only. */
  useEffect(() => {
    if (!unlocked) return;
    const session = sessionRef.current;
    const idx = clipIdxRef.current;
    const v = videoRef.current;
    if (!v) return;

    let cancelled = false;
    v.muted = true;
    v.defaultMuted = true;
    v.playsInline = true;
    v.setAttribute("muted", "");
    v.setAttribute("playsinline", "");

    void (async () => {
      await new Promise<void>(resolve => {
        const done = () => {
          v.removeEventListener("loadeddata", done);
          resolve();
        };
        if (v.readyState >= 2) resolve();
        else v.addEventListener("loadeddata", done);
        window.setTimeout(resolve, 2500);
      });
      if (cancelled || entered.current || sessionRef.current !== session) return;

      if (endOnLoadRef.current) {
        try {
          v.pause();
          if (Number.isFinite(v.duration) && v.duration > 0) v.currentTime = Math.max(0, v.duration - 0.05);
        } catch {
          /* the poster already shows the last frame */
        }
        setVideoReady(true);
        window.setTimeout(() => {
          if (!cancelled && sessionRef.current === session && !entered.current) setVeilOn(false);
        }, 80);
        return;
      }

      try {
        v.currentTime = 0;
      } catch {
        /* ignore */
      }
      setVideoReady(true);
      window.setTimeout(() => {
        if (!cancelled && sessionRef.current === session && !entered.current) {
          setVeilOn(false);
        }
      }, 80);

      try {
        await v.play();
      } catch {
        /* gesture already unlocked AudioContext */
      }
      if (cancelled || entered.current || sessionRef.current !== session) return;
      if (clipIdxRef.current !== idx) return;
      await playClipAudio(idx, session);
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unlocked, videoKey, filmSrc]);

  const onVideoEnded = () => {
    if (entered.current) return;

    if (!unlockedRef.current) {
      const v = videoRef.current;
      if (v) {
        try {
          v.currentTime = 0;
          void v.play().catch(() => {});
        } catch {
          /* ignore */
        }
      }
      return;
    }

    if (Date.now() < guardUntil.current) {
      const v = videoRef.current;
      if (v) {
        try {
          v.currentTime = 0;
          void v.play().catch(() => {});
        } catch {
          /* ignore */
        }
      }
      return;
    }
    clipFinished();
  };

  /** The current film reached its last frame (or stalled): hold, open its box, or move on. */
  const clipFinished = () => {
    if (entered.current) return;
    if (stallTimer.current != null) {
      window.clearTimeout(stallTimer.current);
      stallTimer.current = null;
    }
    bedWantedRef.current = false;
    killAudioHard();
    const step = afterClip(clipIdxRef.current, planRef.current);
    if (step.kind !== "clip") {
      runStep(step, false);
      return;
    }
    if (holdTimer.current != null) window.clearTimeout(holdTimer.current);
    holdTimer.current = window.setTimeout(() => {
      holdTimer.current = null;
      if (entered.current) return;
      goToClip(step.idx);
    }, HOLD_MS);
  };

  const showEnter = () => {
    if (atEndRef.current) return;
    atEndRef.current = true;
    bedWantedRef.current = false;
    enterArmedAt.current = Date.now() + ENTER_ARM_MS;
    setAtEnd(true);
  };

  const tryEnter = () => {
    if (!atEndRef.current || Date.now() < enterArmedAt.current) return;
    finish(true);
  };

  const runStep = (step: OpeningStep, fromGesture: boolean) => {
    if (entered.current) return;
    if (holdTimer.current != null) {
      window.clearTimeout(holdTimer.current);
      holdTimer.current = null;
    }
    if (step.kind === "clip") {
      goToClip(step.idx);
      return;
    }
    if (step.kind === "guide") {
      if (!PILGRIM_STEPS.some(s => s.id === CLIPS[step.idx]?.id)) {
        runStep(afterGuide(step.idx), fromGesture);
        return;
      }
      guideIdxRef.current = step.idx;
      guideArmedAt.current = Date.now() + GUIDE_ARM_MS;
      setGuideLeaving(false);
      setGuideIdx(step.idx);
      return;
    }
    const v = videoRef.current;
    const onCakeEnd = clipIdxRef.current === LAST_CLIP && !!v && (v.ended || endOnLoadRef.current);
    if (!onCakeEnd) {
      dissolveAudioOut();
      goToClip(LAST_CLIP, true);
    }
    showEnter();
  };

  /** Let the gem leave on its own axis before the next film starts under it. */
  const closeGuide = (animated = false) => {
    stopGuideVoice();
    guideIdxRef.current = null;
    if (guideLeaveTimer.current != null) window.clearTimeout(guideLeaveTimer.current);
    if (!animated) {
      setGuideLeaving(false);
      setGuideIdx(null);
      return;
    }
    setGuideLeaving(true);
    guideLeaveTimer.current = window.setTimeout(() => {
      guideLeaveTimer.current = null;
      setGuideLeaving(false);
      setGuideIdx(null);
    }, 320);
  };

  const skip = () => {
    if (planRef.current.guide) markPilgrimGuideSeen();
    const skipIdx = guideIdxRef.current;
    const fromStep = skipIdx != null ? PILGRIM_STEPS.find(s => s.id === CLIPS[skipIdx]?.id) : undefined;
    closeGuide();
    if (planRef.current.guide && fromStep) {
      wantOmphalosHomeTour();
    }
    runStep(skipTo(), true);
  };

  /** The box's button: the next film starts in this gesture; after the cake, into the gate or home. */
  const onGuideNext = () => {
    const idx = guideIdxRef.current;
    if (idx == null || guideLeaving || Date.now() < guideArmedAt.current) return;
    const step = afterGuide(idx);
    if (step.kind === "end") {
      const fromStep = PILGRIM_STEPS.find(s => s.id === CLIPS[idx]?.id);
      if (fromStep) {
        wantOmphalosHomeTour();
      }
    }
    closeGuide(true);
    window.setTimeout(() => {
      if (entered.current) return;
      if (step.kind === "end") {
        markPilgrimGuideSeen();
        finish(true);
        return;
      }
      runStep(step, true);
    }, 320);
  };

  const skipGuide = () => {
    if (guideIdxRef.current != null && Date.now() < guideArmedAt.current) return;
    if (guideLeaving) return;
    const skipIdx = guideIdxRef.current;
    const fromStep = skipIdx != null ? PILGRIM_STEPS.find(s => s.id === CLIPS[skipIdx]?.id) : undefined;
    if (guideIdxRef.current != null && fromStep) {
      wantOmphalosHomeTour();
    }
    markPilgrimGuideSeen();
    closeGuide(true);
    window.setTimeout(() => {
      if (!entered.current) finish(true);
    }, 320);
  };

  const unlock = () => {
    if (entered.current || unlockedRef.current || unlockingRef.current) return;
    unlockingRef.current = true;
    unlockedRef.current = true;
    setUnlocked(true);
    guardUntil.current = Date.now() + UNLOCK_GUARD_MS;
    skipAllowedAt.current = Date.now() + SKIP_GUARD_MS;

    const ctx = getClockAudio();
    if (ctx?.state === "suspended") void ctx.resume().catch(() => {});
    if (ctx) {
      try {
        ensureAudioBus(ctx);
      } catch {
        /* ignore */
      }
    }

    goToClip(0, false, true);
    unlockingRef.current = false;
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (entered.current) return;
    if (guideIdxRef.current != null) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.preventDefault();
    if (!unlockedRef.current) {
      unlock();
      setNeedTap(false);
      return;
    }
    if (atEndRef.current) {
      tryEnter();
      return;
    }
    const ctx = getClockAudio();
    const file = fileBedRef.current;
    const fileOn = !!(file && !file.paused);
    const webOn = !!(bufferSrcRef.current && ctx && ctx.state === "running");
    if (bedWantedRef.current && !fileOn && !webOn) {
      if (ctx?.state === "suspended") void ctx.resume().catch(() => {});
      setNeedTap(false);
      void playClipAudio(clipIdxRef.current, sessionRef.current);
      return;
    }
    if (Date.now() < skipAllowedAt.current) return;
    skip();
  };

  useEffect(() => {
    if (!unlocked) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" && e.key !== "Enter" && e.key !== " ") return;
      if (guideIdxRef.current != null) {
        if (e.key === "Escape") {
          e.preventDefault();
          skipGuide();
        }
        return;
      }
      if (atEndRef.current) {
        e.preventDefault();
        tryEnter();
        return;
      }
      if (Date.now() < skipAllowedAt.current) return;
      e.preventDefault();
      skip();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unlocked]);

  useEffect(() => {
    playFileBed(CLIPS[0]!.audio);
    unlock();
    const retry = window.setInterval(() => {
      if (entered.current) return;
      const ctx = getClockAudio();
      const webOn = !!(bufferSrcRef.current && ctx && ctx.state === "running");
      if (webOn) return;
      const el = fileBedRef.current;
      if (!el || !el.paused || el.ended || !bedWantedRef.current) return;
      if (el.dataset.bed !== CLIPS[clipIdxRef.current]?.audio) return;
      void el.play().then(() => setNeedTap(false)).catch(() => {});
    }, 500);
    return () => window.clearInterval(retry);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const ctx = getClockAudio();
      if (!ctx) return;
      for (const clip of CLIPS) {
        if (cancelled) return;
        try {
          await ensureBuffer(ctx, clip.audio);
        } catch {
          /* retry on play */
        }
      }
    })();
    return () => {
      cancelled = true;
      killAudioHard();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const readyFallback = window.setTimeout(() => setVideoReady(true), 2200);
    return () => {
      clearTimeout(readyFallback);
      if (holdTimer.current != null) clearTimeout(holdTimer.current);
      if (stallTimer.current != null) clearTimeout(stallTimer.current);
      killAudioHard();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The next film has faded in over the held frame: let the ghost go.
  useEffect(() => {
    if (!ghostOn || !videoReady) return;
    const t = window.setTimeout(() => setGhostOn(false), 1100);
    return () => window.clearTimeout(t);
  }, [ghostOn, videoReady]);

  useEffect(() => {
    if (atEnd && !veilOn) enterRef.current?.focus({ preventScroll: true });
  }, [atEnd, veilOn]);

  useEffect(() => {
    if (guideIdx != null) ctaRef.current?.focus({ preventScroll: true });
  }, [guideIdx]);

  /** The guide speaks itself when a box opens; leaving it or hiding the app silences it. */
  useEffect(() => {
    if (guideIdx == null || !voiceOn) return;
    const step = PILGRIM_STEPS.find(s => s.id === CLIPS[guideIdx]?.id);
    if (!step) return;
    const lineId = `guide.0${step.step}.pythia`;
    preloadGuideVoice([lineId]);
    const timer = window.setTimeout(() => {
      void speakGuideLine(lineId, guideScript(step));
    }, 500);
    const onVis = () => {
      if (document.visibilityState === "hidden") stopGuideVoice();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVis);
      stopGuideVoice();
    };
  }, [guideIdx, voiceOn]);

  /** The voice clock drives the highlight inside the gem, not a second bar. */
  useEffect(() => subscribeGuideVoice(p => {
    setVoiceProgress(p.playing && p.id ? { elapsed: p.elapsed, duration: p.duration } : null);
  }), []);

  useEffect(() => () => {
    if (guideLeaveTimer.current != null) window.clearTimeout(guideLeaveTimer.current);
  }, []);

  /** Word timings for the read-along; a missing file simply leaves it hidden. */
  useEffect(() => {
    const step = guideIdx != null ? PILGRIM_STEPS.find(s => s.id === CLIPS[guideIdx]?.id) : undefined;
    if (!step) return;
    let alive = true;
    void loadWordTiming(`guide.0${step.step}.pythia`).then(t => {
      if (alive) setWordTiming(t);
    });
    return () => { alive = false; };
  }, [guideIdx]);

  useEffect(() => {
    if (!needTap) skipAllowedAt.current = Math.max(skipAllowedAt.current, Date.now() + BEGIN_TO_SKIP_MS);
  }, [needTap]);

  const accessNote = !asksAccess
    ? ""
    : `Next, your ${native ? "phone" : "browser"} will ask for location and motion, so the real sky can find you.${
        native ? "" : " Anonymous usage counts help tune Pneuma; turn them off under About."
      }`;
  // The emerald turns with the hand. Inside the phone app motion is granted without a question, but it
  // must be asked for in a touch; in a browser it waits for the closing tap, and a finger moves the stone.
  useEffect(() => (stoneRef.current ? followTilt(stoneRef.current) : undefined), []);
  useEffect(() => {
    if (!native) return;
    const ask = () => void requestOrientationPermission();
    window.addEventListener("pointerup", ask, { once: true });
    return () => window.removeEventListener("pointerup", ask);
  }, [native]);

  const onCake = unlocked && clipIdx === LAST_CLIP;
  const guideStep = guideIdx != null ? PILGRIM_STEPS.find(s => s.id === CLIPS[guideIdx]?.id) : undefined;
  const guideLineId = guideStep ? `guide.0${guideStep.step}.pythia` : "";

  return (
    <div
      className="onyx-root"
      role="dialog"
      aria-label="Pneuma Mundi splash"
      onPointerDown={onPointerDown}
    >
      <div className="onyx-device onyx-splash-only">
        <div className="onyx-film onyx-film-graded">
          <canvas ref={ghostRef} className={`onyx-film-ghost${ghostOn ? " on" : ""}`} aria-hidden />
          <video
            key={unlocked ? `clip-${clipIdx}-${videoKey}` : "preview"}
            ref={videoRef}
            autoPlay={!atEnd}
            muted
            playsInline
            preload="auto"
            src={filmSrc}
            poster={onCake ? CAKE_LAST_FRAME : undefined}
            className={videoReady ? "onyx-film-ready" : undefined}
            onLoadedData={() => setVideoReady(true)}
            onPlaying={() => setVideoReady(true)}
            onEnded={onVideoEnded}
          />
          <GuideFilmLoop
            clip={(guideIdx != null ? CLIPS[guideIdx]?.id : undefined) ?? "historical"}
            active={guideIdx != null && !slowReady}
            leaving={guideLeaving}
          />
          <GuideSlowFilm
            clip={(guideIdx != null ? CLIPS[guideIdx]?.id : undefined) ?? "historical"}
            active={guideIdx != null}
            leaving={guideLeaving}
            onReadyChange={setSlowReady}
          />
        </div>

        <div className={`onyx-dimmer${onCake ? " off" : ""}`} aria-hidden />

        <button
          ref={enterRef}
          type="button"
          className={`onyx-splash-enter${atEnd && !veilOn ? " on" : ""}`}
          tabIndex={atEnd ? 0 : -1}
          aria-hidden={!atEnd}
          onClick={tryEnter}
        >
          Enter
        </button>
        {atEnd && !veilOn && guideIdx == null && accessNote ? <p className="onyx-access-note">{accessNote}</p> : null}

        <div ref={stoneRef} className="onyx-pilgrim-live" aria-live="polite">
          {guideStep ? (
            <section
              className={`onyx-pilgrim${guideStep.id === "void" ? " onyx-pilgrim-top" : ""}${guideLeaving ? " onyx-pilgrim-out" : ""}`}
              aria-labelledby="onyx-pilgrim-title"
              data-pilgrim-step={guideStep.step}
              data-voice={voiceOn ? "on" : "off"}
              onPointerDown={e => e.stopPropagation()}
            >
              <span className="onyx-pilgrim-prism" aria-hidden><i /></span>
              <span className="onyx-pilgrim-prism is-cut" aria-hidden><i /></span>
              <span className="onyx-pilgrim-sheen" aria-hidden />
              <div className="onyx-pilgrim-body">
                <p className="onyx-pilgrim-count">
                  Step <b>{guideStep.step}</b> / {PILGRIM_STEPS.length}
                </p>
                <GuideReadalong
                  title={guideStep.title}
                  then={guideStep.then}
                  now={guideStep.now}
                  timing={wordTiming?.id === guideLineId ? wordTiming : null}
                  progress={voiceProgress}
                />
                {guideIdx === LAST_CLIP && accessNote ? <p className="onyx-access-note">{accessNote}</p> : null}
                <div className="onyx-pilgrim-actions">
                  <button ref={ctaRef} type="button" className="onyx-pilgrim-cta" onClick={onGuideNext}>
                    {guideStep.cta}
                  </button>
                  {voiceAvailable ? (
                    <button
                      type="button"
                      className="onyx-pilgrim-voice"
                      aria-pressed={voiceOn}
                      aria-label={voiceOn ? "Turn guide voice off" : "Turn guide voice on"}
                      onClick={() => {
                        const next = !voiceOn;
                        setVoiceOn(next);
                        setGuideVoiceEnabled(next);
                        if (!next) stopGuideVoice();
                        else void speakGuideLine(guideLineId, guideScript(guideStep));
                      }}
                    >
                      <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden>
                        <path d="M2 6h3l4-3v10L5 10H2z" fill="currentColor" />
                        {voiceOn ? (
                          <path
                            d="M11 5c1.2 1.1 1.2 4.9 0 6M13.2 3c2.2 2.2 2.2 7.8 0 10"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.2"
                            strokeLinecap="round"
                          />
                        ) : (
                          <path
                            d="M11 5l4 6M15 5l-4 6"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.2"
                            strokeLinecap="round"
                          />
                        )}
                      </svg>
                      <span>{voiceOn ? "Voice on" : "Voice off"}</span>
                    </button>
                  ) : null}
                  <button type="button" className="onyx-pilgrim-skip" onClick={skipGuide}>
                    Skip the guide
                  </button>
                </div>
              </div>
            </section>
          ) : null}
        </div>

        <p
          className={`onyx-splash-tap${needTap && videoReady && !veilOn ? " on" : ""}`}
          aria-hidden={!needTap}
        >
          Tap to begin
        </p>
        <p
          className={`onyx-splash-promise${needTap && videoReady && !veilOn ? " on" : ""}`}
          aria-hidden={!needTap}
        >
          The breath of the world, tuned to this moment. Know Thyself.
        </p>

        <p
          className={`onyx-splash-tap onyx-splash-skip${unlocked && !needTap && videoReady && !veilOn && !atEnd && guideIdx == null ? " on" : ""}`}
          aria-hidden={!unlocked || needTap || atEnd || guideIdx != null}
        >
          Tap to skip
        </p>

        <div
          className={`onyx-splash-veil${veilOn ? " on" : ""}`}
          aria-hidden
        />
      </div>
    </div>
  );
}
