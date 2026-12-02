"use client";

import { useEffect, useRef, useState } from "react";
import {
  guideVoiceEnabled,
  preloadGuideVoice,
  speakGuideLine,
  stopGuideVoice,
  subscribeGuideVoice,
} from "../../lib/guideVoice";
import { activeWordIndex, loadWordTiming, type GuideWordTiming } from "../../lib/guideWords";

const WELCOMED_KEY = "pm-welcomed";

export function hasBeenWelcomed(): boolean {
  try {
    if (typeof localStorage === "undefined") return true;
    return localStorage.getItem(WELCOMED_KEY) === "1";
  } catch {
    return true;
  }
}

export function markWelcomed(): void {
  try {
    localStorage.setItem(WELCOMED_KEY, "1");
  } catch {
    /* private mode */
  }
}

const ARMS = [
  { pos: "up", name: "Aether", note: "the living sky" },
  { pos: "right", name: "Heliodrome", note: "the clocks of the world" },
  { pos: "down", name: "Agon", note: "the gathering" },
  { pos: "left", name: "Mouseion", note: "the library" },
] as const;

/**
 * The three beats, spoken by the same Pythia voice as the pilgrim's films
 * (scripts/make_guide_voice.py → public/voice/pronaos-N-pythia.m4a). The spoken line is the
 * text on screen, so the clip and the words always agree.
 */
export const PRONAOS_LINES = [
  "This is the Omphalos, the centre of the world. Above it, carved at Delphi: Know thyself.",
  "The gem is a compass. Above, Aether, the living sky. To the right, Heliodrome, the clocks of the world. Below, Agon, the gathering. To the left, Mouseion, the library. Hold the gem and drag toward a door, or tap a silver bow.",
  "Tap the centre to meet yourself. Psyche reads who you are. What you enter stays on this device, unless you turn on encrypted backup.",
] as const;

const lineId = (beat: number) => `pronaos.${beat + 1}.pythia`;

/** Without a voice, the compass names its doors at this pace. */
const ARM_MS = 1400;
/** After a beat's line ends, the next beat follows on its own after this breath. */
const NEXT_AFTER_VOICE_MS = 1100;

/** Pronaos — the entrance porch. Three narrated beats over the dimmed home. */
export function OnyxPronaos({ onDone }: { onDone: (meetYourself: boolean) => void }) {
  const [beat, setBeat] = useState(0);
  const [arm, setArm] = useState(0);
  const [voiced, setVoiced] = useState(false);
  const timingRef = useRef<GuideWordTiming | null>(null);
  const spokeRef = useRef(false);
  const beatRef = useRef(beat);
  useEffect(() => {
    beatRef.current = beat;
  }, [beat]);

  useEffect(() => {
    preloadGuideVoice(PRONAOS_LINES.map((_, i) => lineId(i)));
    return () => stopGuideVoice();
  }, []);

  // Each beat speaks its own line; when it ends, the porch walks on by itself.
  useEffect(() => {
    spokeRef.current = false;
    timingRef.current = null;
    if (!guideVoiceEnabled()) return;
    let alive = true;
    void loadWordTiming(lineId(beat)).then(t => {
      if (alive) timingRef.current = t;
    });
    const start = window.setTimeout(() => {
      void speakGuideLine(lineId(beat), PRONAOS_LINES[beat]!).then(ok => {
        if (alive) setVoiced(ok);
      });
    }, 450);
    return () => {
      alive = false;
      window.clearTimeout(start);
    };
  }, [beat]);

  useEffect(() => {
    let nextTimer = 0;
    const off = subscribeGuideVoice(p => {
      if (p.playing && p.id === lineId(beatRef.current)) {
        spokeRef.current = true;
        const t = timingRef.current;
        if (beatRef.current === 1 && t) {
          // Light each door as its name is spoken: the last door named so far, so a
          // short word between two progress ticks is never missed.
          const upTo = activeWordIndex(t.words, p.elapsed);
          for (let i = upTo; i >= 0; i -= 1) {
            const word = t.words[i]!.w.toLowerCase();
            const hit = ARMS.findIndex(a => word.startsWith(a.name.toLowerCase()));
            if (hit >= 0) {
              setArm(hit);
              break;
            }
          }
        }
        return;
      }
      if (!p.playing && spokeRef.current && beatRef.current < 2) {
        spokeRef.current = false;
        const from = beatRef.current;
        window.clearTimeout(nextTimer);
        nextTimer = window.setTimeout(() => {
          if (beatRef.current === from) setBeat(from + 1);
        }, NEXT_AFTER_VOICE_MS);
      }
    });
    return () => {
      off();
      window.clearTimeout(nextTimer);
    };
  }, []);

  // Silent porch: the compass names its doors in turn.
  useEffect(() => {
    if (beat !== 1 || voiced) return;
    const id = window.setInterval(() => setArm(a => (a + 1) % ARMS.length), ARM_MS);
    return () => window.clearInterval(id);
  }, [beat, voiced]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onDone(false);
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onDone]);

  const next = () => {
    if (beat < 2) setBeat(beat + 1);
    else onDone(true);
  };

  return (
    <div className="onyx-pronaos" role="dialog" aria-modal="true" aria-label="Welcome" onClick={next}>
      <button
        type="button"
        className="onyx-pronaos-skip"
        onClick={e => {
          e.stopPropagation();
          onDone(false);
        }}
      >
        Skip
      </button>

      {beat === 0 && (
        <div className="onyx-pronaos-beat">
          <p className="onyx-pronaos-inscription" lang="grc">ΓΝΩΘΙ ΣΑΥΤΟΝ</p>
          <p className="onyx-pronaos-line">This is the Omphalos, the centre of the world.</p>
          <p className="onyx-pronaos-sub">Above it, carved at Delphi: Know thyself.</p>
        </div>
      )}

      {beat === 1 && (
        <div className="onyx-pronaos-beat">
          <p className="onyx-pronaos-line">The gem is a compass.</p>
          <div className="onyx-pronaos-cross" aria-hidden>
            {ARMS.map((a, i) => (
              <span key={a.pos} className={`onyx-pronaos-arm is-${a.pos}${i === arm ? " is-lit" : ""}`}>
                {a.name}
              </span>
            ))}
            <span className="onyx-pronaos-gem" />
          </div>
          <p className="onyx-pronaos-sub" aria-live="polite">
            {ARMS[arm]!.name} · {ARMS[arm]!.note}
          </p>
          <p className="onyx-pronaos-hint">Hold the gem and drag toward a door, or tap a silver bow.</p>
        </div>
      )}

      {beat === 2 && (
        <div className="onyx-pronaos-beat">
          <span className="onyx-pronaos-gem is-solo" aria-hidden />
          <p className="onyx-pronaos-line">Tap the centre to meet yourself.</p>
          <p className="onyx-pronaos-sub">
            Psyche reads who you are. What you enter stays on this device, unless you turn on encrypted backup.
          </p>
        </div>
      )}

      <p className="onyx-pronaos-step" aria-hidden>
        {beat + 1} / 3 · {beat < 2 ? "tap to continue" : "tap to meet yourself"}
      </p>
    </div>
  );
}
