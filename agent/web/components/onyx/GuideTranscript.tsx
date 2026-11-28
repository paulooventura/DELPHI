"use client";

import { useEffect, useState } from "react";
import { subscribeGuideVoice } from "../../lib/guideVoice";
import { activeWordIndex, type GuideWordTiming } from "../../lib/guideWords";

export type { GuideWordTiming, TimedWord } from "../../lib/guideWords";

/**
 * Word-by-word read-along for the Pythia's narration. The highlight follows the
 * voice clock from guideVoice; the words themselves come from a build-time timing
 * file made with local Whisper. Nothing is announced to a screen reader here —
 * the guide box already carries the full text, and a live word would flood it.
 */
export function GuideTranscript({
  lineId,
  timing,
  active,
}: {
  lineId: string;
  timing: GuideWordTiming | null;
  active: boolean;
}) {
  const [progress, setProgress] = useState<{ elapsed: number; duration: number } | null>(null);

  useEffect(() => subscribeGuideVoice(p => {
    if (p.id !== lineId) return;
    setProgress(p.playing && p.elapsed >= 0 ? { elapsed: p.elapsed, duration: p.duration } : null);
  }), [lineId]);

  if (!active || !timing || !progress) return null;

  const words = timing.words;
  // The device-TTS fallback has its own duration; stretch the same word map to fit.
  const scale = progress.duration > 0 ? timing.duration / progress.duration : 1;
  const at = progress.elapsed * scale;
  const activeIndex = activeWordIndex(words, at);

  return (
    <div className="onyx-guide-transcript" data-guide-transcript="1" aria-hidden="true">
      <p>{words.map((word, i) => (
        <span
          key={i}
          className={i === activeIndex ? "pm-word-now" : i < activeIndex ? "pm-word-past" : "pm-word-next"}
        >
          {word.w}{" "}
        </span>
      ))}</p>
    </div>
  );
}

/** Load the timing file for one line; a missing file simply leaves the transcript hidden. */
export async function loadWordTiming(lineId: string): Promise<GuideWordTiming | null> {
  if (typeof fetch !== "function") return null;
  try {
    const file = `/voice/${lineId.replace(/\./g, "-")}.words.json`;
    const res = await fetch(file, { cache: "force-cache" });
    if (!res.ok) return null;
    const data = await res.json() as GuideWordTiming;
    return Array.isArray(data.words) && data.words.length ? data : null;
  } catch {
    return null;
  }
}
