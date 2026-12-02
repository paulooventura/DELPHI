"use client";

import { PmDialog } from "./PmDialog";

// "time", "oracle" and "welcome" stay in the union for callers; they are no longer listed.
export type TreasuryPick =
  | "atlas"
  | "time"
  | "senses"
  | "decompose"
  | "about"
  | "oracle"
  | "welcome"
  | "pilgrim";

const ITEMS: { id: TreasuryPick; name: string; note: string }[] = [
  { id: "atlas", name: "Atlas", note: "World calendars and time units, in one place" },
  { id: "senses", name: "Senses", note: "What your device can feel right now" },
  { id: "decompose", name: "Why this chord", note: "What the moment is made of" },
  { id: "about", name: "About", note: "How we know what we show, and your privacy" },
  {
    id: "pilgrim",
    name: "Walk the pilgrim's way again",
    note: "The four films with the Pythia's voice, then the Omphalos tour",
  },
];

/** Treasury: the secondary tools, in the shared dialog over the Omphalos. */
export function TreasurySheet({ onClose, onPick }: { onClose: () => void; onPick: (id: TreasuryPick) => void }) {
  return (
    <PmDialog title="Treasury" size="m" onClose={onClose} closeLabel="Back to the Omphalos">
      <p className="pm-dialog-lede">The instruments behind the four doors.</p>
      <div className="pm-list">
        {ITEMS.map(it => (
          <button key={it.id} type="button" className="pm-row" onClick={() => onPick(it.id)}>
            {it.name}
            <span>{it.note}</span>
          </button>
        ))}
      </div>
    </PmDialog>
  );
}
