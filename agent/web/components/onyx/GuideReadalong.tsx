"use client";

import { useMemo } from "react";
import { activeWordIndex, readalongParts, type GuideWordTiming } from "../../lib/guideWords";

export type GuideProgress = { elapsed: number; duration: number };

/**
 * The spoken line lives in the gem box itself — no second copy at the bottom.
 * Words are highlighted in place as the narration reaches them. With voice off,
 * or before the timing file arrives, the same text simply reads as plain copy.
 */
export function GuideReadalong({
  title,
  then,
  now,
  timing,
  progress,
}: {
  title: string;
  then: string;
  now: string;
  timing: GuideWordTiming | null;
  progress: GuideProgress | null;
}) {
  const parts = useMemo(() => readalongParts([title, then, now]), [title, then, now]);
  const at = progress && timing && progress.duration > 0
    ? progress.elapsed * (timing.duration / progress.duration)
    : -1;
  const active = at >= 0 && timing ? activeWordIndex(timing.words, at) : -1;

  const render = (text: string, start: number) => {
    const tokens = text.match(/\S+/g) || [];
    return tokens.map((token, i) => {
      const index = start + i;
      const state = index === active ? " pm-word-now" : index < active ? " pm-word-past" : "";
      return (
        <span key={i} className={`pm-word${state}`}>
          {token}{i < tokens.length - 1 ? " " : ""}
        </span>
      );
    });
  };

  return (
    <>
      <h2 id="onyx-pilgrim-title" className="onyx-pilgrim-title">{render(title, parts[0]!.start)}</h2>
      <p className="onyx-pilgrim-label">Then</p>
      <p className="onyx-pilgrim-text">{render(then, parts[1]!.start)}</p>
      <p className="onyx-pilgrim-label">Now</p>
      <p className="onyx-pilgrim-text">{render(now, parts[2]!.start)}</p>
    </>
  );
}
