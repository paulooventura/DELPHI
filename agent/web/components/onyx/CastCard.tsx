"use client";

import type { QualiaEntry } from "../../lib/lore/qualia";
import { hasFullBleedArt } from "../../lib/cast/castArt";
import { CastArt } from "./CastArt";

export function CastCard({
  entry,
  system,
  frame,
  reversed = false,
}: {
  entry: QualiaEntry;
  system: string;
  frame: string;
  reversed?: boolean;
}) {
  const title = entry.name.toUpperCase();

  return (
    <article
      className={`onyx-cast-card${reversed ? " reversed" : ""}`}
      aria-label={`${entry.name}${reversed ? " reversed" : ""} — ${frame}`}
    >
      <div className="onyx-cast-card-face">
        <div className="onyx-cast-card-aura" aria-hidden />
        <div className={`onyx-cast-card-symbol-wrap${hasFullBleedArt(system, entry.id) ? " full-bleed" : ""}`}>
          <CastArt system={system} id={entry.id} glyph={entry.glyph} size={168} />
        </div>
        <div className="onyx-cast-card-band">
          <p className="onyx-cast-card-title">{title}</p>
          {reversed && <p className="onyx-cast-card-orient">Reversed</p>}
        </div>
      </div>
      {entry.qualities.length > 0 && (
        <p className="onyx-cast-card-qualities">{entry.qualities.slice(0, 5).join(" · ")}</p>
      )}
      {entry.observed && <p className="onyx-cast-card-observed">{entry.observed}</p>}
    </article>
  );
}
