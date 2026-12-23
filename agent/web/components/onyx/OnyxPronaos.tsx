"use client";

import { useEffect, useRef, useState, type MouseEvent as ReactMouseEvent } from "react";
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

/** What the ring rests on during the compass beat: the gem, one door, or all four bows. */
type Stop = "gem" | "bows" | 0 | 1 | 2 | 3;

const GEM = ".onyx-yy-gem";

/** The real parts of the page behind each stop. */
function targetsFor(beat: number, stop: Stop): string[] {
  if (beat === 0) return [".onyx-inscription-greek", ".onyx-inscription-en"];
  if (beat === 2 || stop === "gem") return [GEM];
  if (stop === "bows") return [".onyx-yy-bow"];
  const pos = ARMS[stop].pos;
  return [`.onyx-yy-dirs .d-${pos}`, `.onyx-yy-bow-${pos}`];
}

type Box = { x: number; y: number; w: number; h: number };
const PAD = 10;

/** The box around every match, in viewport pixels; null when the page is not laid out yet. */
function boxAround(selectors: string[]): Box | null {
  let l = Infinity, t = Infinity, r = -Infinity, b = -Infinity;
  for (const sel of selectors) {
    document.querySelectorAll(sel).forEach(el => {
      const q = el.getBoundingClientRect();
      if (q.width < 1 || q.height < 1) return;
      l = Math.min(l, q.left); t = Math.min(t, q.top);
      r = Math.max(r, q.right); b = Math.max(b, q.bottom);
    });
  }
  if (l === Infinity) return null;
  const x = Math.max(6, l - PAD), y = Math.max(6, t - PAD);
  return { x, y, w: Math.min(window.innerWidth - 6, r + PAD) - x, h: b + PAD - y };
}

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

/**
 * Pronaos — the entrance porch. Three narrated beats that point at the real home: a ring of
 * light rests on the part being spoken of, and the page stays lit and in view the whole time
 * (Paulo, Dec 22 2026: no dark page with a second gem on it).
 */
export function OnyxPronaos({ onDone }: { onDone: (meetYourself: boolean) => void }) {
  const [beat, setBeat] = useState(0);
  const [stop, setStop] = useState<Stop>("gem");
  const [box, setBox] = useState<Box | null>(null);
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
            const at: Stop | null = hit >= 0
              ? (hit as Stop)
              : word.startsWith("silver") || word.startsWith("bow")
                ? "bows"
                : word.startsWith("hold") || word.startsWith("gem")
                  ? "gem"
                  : null;
            if (at != null) {
              setStop(at);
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
    const id = window.setInterval(() => setStop(a => (a === "gem" || a === "bows" ? 0 : a === 3 ? "bows" : ((a + 1) as Stop))), ARM_MS);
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

  // Follow the real element: the home breathes and phones rotate.
  useEffect(() => {
    const place = () => {
      const b = boxAround(targetsFor(beat, stop));
      setBox(prev =>
        prev && b && Math.abs(prev.x - b.x) + Math.abs(prev.y - b.y) + Math.abs(prev.w - b.w) + Math.abs(prev.h - b.h) < 2
          ? prev
          : b,
      );
    };
    place();
    const id = window.setInterval(place, 250);
    window.addEventListener("resize", place);
    return () => {
      window.clearInterval(id);
      window.removeEventListener("resize", place);
    };
  }, [beat, stop]);

  // The door being named shows its word, whatever the compass itself is doing.
  useEffect(() => {
    const root = document.documentElement;
    if (beat === 1 && stop !== "gem") root.dataset.tourDoor = stop === "bows" ? "all" : ARMS[stop].pos;
    else delete root.dataset.tourDoor;
    return () => {
      delete root.dataset.tourDoor;
    };
  }, [beat, stop]);

  /** A tap moves on. On the last beat, the gem itself opens Psyche; anywhere else ends the tour. */
  const next = (e: ReactMouseEvent) => {
    if (beat < 2) {
      setBeat(beat + 1);
      return;
    }
    const gem = boxAround([GEM]);
    onDone(
      !!gem &&
        e.clientX >= gem.x && e.clientX <= gem.x + gem.w &&
        e.clientY >= gem.y && e.clientY <= gem.y + gem.h,
    );
  };

  const line =
    beat === 0 ? "This is the Omphalos, the centre of the world."
    : beat === 2 ? "Tap the centre to meet yourself."
    : stop === "gem" ? "The gem is a compass."
    : stop === "bows" ? "Tap a silver bow."
    : ARMS[stop].name;
  const sub =
    beat === 0 ? "Above it, carved at Delphi: Know thyself."
    : beat === 2 ? "Psyche reads who you are. What you enter stays on this device, unless you turn on encrypted backup."
    : stop === "gem" ? "Hold it and drag toward a door."
    : stop === "bows" ? "Or hold the gem and drag toward a door."
    : ARMS[stop].note;

  return (
    <div className="onyx-pronaos" role="dialog" aria-modal="true" aria-label="Welcome" onClick={next}>
      {box ? (
        <span
          className={`onyx-pronaos-ring${beat === 2 || (beat === 1 && (stop === "gem" || stop === "bows")) ? " is-round" : ""}`}
          style={{ transform: `translate(${box.x}px, ${box.y}px)`, width: box.w, height: box.h }}
          aria-hidden
        />
      ) : null}

      <div className="onyx-pronaos-caption" aria-live="polite">
        <p className="onyx-pronaos-line">{line}</p>
        <p className="onyx-pronaos-sub">{sub}</p>
        <p className="onyx-pronaos-step" aria-hidden>
          {beat + 1} / 3 · {beat < 2 ? "tap to continue" : "tap anywhere to begin"}
        </p>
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
      </div>
    </div>
  );
}
