"use client";

import { useEffect, useRef } from "react";
import { hapticsMuted, installHapticLifecycle, pulseHaptic } from "../../lib/haptics";
import { startTimePulse } from "../../lib/timePulse";

/**
 * The felt clock in every room but home, which draws its own ring with the beat.
 * `seconds={false}` in the Heliodrome: its wheels already tick in the hand.
 */
export function TimePulse({ enabled, seconds = true }: { enabled: boolean; seconds?: boolean }) {
  const live = useRef({ enabled, seconds });
  useEffect(() => {
    live.current = { enabled, seconds };
  }, [enabled, seconds]);

  useEffect(() => {
    installHapticLifecycle();
    return startTimePulse(beat => {
      if (!live.current.enabled || hapticsMuted()) return;
      if (beat === "second" && !live.current.seconds) return;
      void pulseHaptic(beat);
    });
  }, []);
  return null;
}
