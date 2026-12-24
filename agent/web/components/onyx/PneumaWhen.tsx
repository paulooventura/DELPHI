"use client";

/**
 * "When" — the temple's one time control, the same in the Heliodrome, the Orrery and the
 * Earth view. Shows Live or the held moment; tap it to pick a year, month, day and hour (time
 * holds there everywhere); Now runs live again.
 */

import { useCallback, useState } from "react";
import { usePneumaClock } from "../../hooks/usePneumaClock";
import { clockLabel, clockMs, goLive, holdAt } from "../../lib/cosmic/pneumaClock";
import { GemDateSheet, momentToMs, msToMoment, type GemMoment } from "./GemDate";

export function PneumaWhen({
  by,
  chipClass = "onyx-orr-chip",
  onPicked,
  onLive,
  showNow = true,
}: {
  /** False where the chamber already has its own Now button. */
  showNow?: boolean;
  /** Which chamber is speaking, e.g. "heliodrome". */
  by: string;
  /** The chamber's own chip class, so the control matches its row. */
  chipClass?: string;
  /** Called after a date is picked (ms since 1970), for views that keep their own copy. */
  onPicked?: (ms: number) => void;
  /** Called after Now, for views that keep their own copy. */
  onLive?: () => void;
}) {
  const clock = usePneumaClock();
  const [open, setOpen] = useState<GemMoment | null>(null);
  const close = useCallback(() => setOpen(null), []);

  const live = clock.mode === "live";
  return (
    <span className="onyx-when" data-testid="pneuma-when" data-mode={clock.mode}>
      <button
        type="button"
        className={`${chipClass}${live ? "" : " on"}`}
        aria-expanded={!!open}
        aria-label={live ? "Time is live. Choose a date" : `Time held at ${clockLabel(clock)}. Choose a date`}
        title="Choose a date and hour. Time holds there in every chamber."
        onClick={() => setOpen(open ? null : msToMoment(clockMs()))}
      >
        {live ? "Live" : clockLabel(clock)}
      </button>
      {!live && showNow ? (
        <button
          type="button"
          className={`${chipClass} ghost`}
          onClick={() => {
            goLive(by);
            setOpen(null);
            onLive?.();
          }}
        >
          Now
        </button>
      ) : null}
      {open ? (
        <GemDateSheet
          value={open}
          onClose={close}
          onDone={m => {
            const ms = momentToMs(m);
            holdAt(ms, by);
            onPicked?.(ms);
            setOpen(null);
          }}
        />
      ) : null}
    </span>
  );
}
