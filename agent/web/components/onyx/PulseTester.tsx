"use client";

import { useState } from "react";
import { pulseHaptic, type HapticKind } from "../../lib/haptics";

const BEATS: { kind: HapticKind; name: string; note: string }[] = [
  { kind: "second", name: "Second", note: "a little pulse" },
  { kind: "minute", name: "Minute", note: "a small double beat" },
  { kind: "hour", name: "Hour", note: "a deep, longer one" },
];

/** About: feel each beat of the clock without waiting for it. */
export function PulseTester() {
  const [last, setLast] = useState<string>("Tap one to feel it.");
  return (
    <>
      <p className="onyx-eyebrow">FEEL THE CLOCK</p>
      <p className="onyx-layer-meta">
        On a phone, each second is a little pulse, each minute a small vibration, and each hour a deeper one. The Sound
        switch at the top turns them off.
      </p>
      <div className="onyx-orr-row" role="group" aria-label="Feel the clock's beats">
        {BEATS.map(b => (
          <button
            key={b.kind}
            type="button"
            className="onyx-orr-chip"
            onClick={() => {
              void pulseHaptic(b.kind);
              setLast(`${b.name}: ${b.note}.`);
            }}
          >
            {b.name}
          </button>
        ))}
      </div>
      <p className="onyx-layer-meta" role="status">
        {last}
      </p>
    </>
  );
}
