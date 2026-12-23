"use client";

import { useSyncExternalStore, type CSSProperties } from "react";
import { getClockAudio, playMinuteBell } from "../../lib/clockSfx";
import { getMix, MIX_DEFAULT, MIX_PARTS, setMix, subscribeMix } from "../../lib/heliodromeMix";
import { PmDialog } from "./PmDialog";

/** Five faders over the Heliodrome's sound. Changes are heard at once and kept on this device. */
export function OnyxMixer({ onClose }: { onClose: () => void }) {
  const mix = useSyncExternalStore(subscribeMix, getMix, () => MIX_DEFAULT);
  const rested = MIX_PARTS.every(p => mix[p.id] === MIX_DEFAULT[p.id]);
  return (
    <PmDialog title="Sound mixer" size="s" onClose={onClose}>
      <div className="onyx-mixer">
        {MIX_PARTS.map(p => (
          <label key={p.id} className="onyx-mixer-row">
            <span className="onyx-mixer-name">
              {p.name}
              <b>{mix[p.id] === 0 ? "Off" : mix[p.id]}</b>
            </span>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={mix[p.id]}
              style={{ "--fill": `${mix[p.id]}%` } as CSSProperties}
              onChange={e => setMix({ [p.id]: Number(e.target.value) })}
              onPointerUp={() => {
                // Bells are rare; ring one so the new level can be judged.
                const ctx = p.id === "bells" ? getClockAudio() : null;
                if (ctx) playMinuteBell(ctx);
              }}
            />
            <span className="onyx-mixer-note">{p.note}</span>
          </label>
        ))}
        <button type="button" className="onyx-orrery-filter-btn onyx-mixer-reset" disabled={rested} onClick={() => setMix(MIX_DEFAULT)}>
          Reset
        </button>
      </div>
    </PmDialog>
  );
}
