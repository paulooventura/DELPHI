"use client";

import { decompose, type Composition } from "../../lib/lore/compose";
import { ChamberHeader } from "./ChamberHeader";
import "./treasury.css";

/** "Tap to see why": a plain sentence first, the voices as a list, provenance behind a disclosure. */
export function OnyxDecompose({
  chord,
  provenanceLine,
}: {
  chord: Composition;
  provenanceLine?: string | null;
}) {
  const rows = decompose(chord);
  const quals = chord.activeQualities.slice(0, 4);
  const res = chord.resonances[0];
  const ten = chord.tensions[0];
  const says = [
    quals.length ? `Right now the moment reads ${quals.join(", ")}.` : "Right now the moment is quiet.",
    res
      ? `${res.entries.join(" and ")} agree on ${res.axis}.`
      : ten
        ? `${ten.poles.map(p => p.name).join(" and ")} pull against each other on ${ten.axis}.`
        : null,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="onyx-root">
      <div className="onyx-device" style={{ overflow: "auto" }}>
        <ChamberHeader title="Why this chord" guide="why" />
        <div className="onyx-overlay">
          <div className="tr-why">
            <p className="tr-why-says">{says}</p>

            <p className="onyx-eyebrow">VOICES IN THIS MOMENT</p>
            <ul className="tr-why-voices">
              {rows.map(({ entry }) => (
                <li key={entry.id} className="tr-why-voice">
                  {entry.name}
                  <span>{entry.system}</span>
                </li>
              ))}
            </ul>

            <details>
              <summary className="tr-why-more">Where each one comes from</summary>
              <div className="tr-why-more-body">
                {provenanceLine && <p className="onyx-provenance">{provenanceLine}</p>}
                {chord.resonances.slice(0, 3).map(r => (
                  <p key={`r-${r.axis}`} className="onyx-layer-meta">
                    Resonance · {r.axis} · {r.entries.join(", ")}
                  </p>
                ))}
                {chord.tensions.slice(0, 3).map(t => (
                  <p key={`t-${t.axis}`} className="onyx-layer-meta">
                    Tension · {t.axis} · {t.poles.map(p => `${p.name} (${p.system})`).join(" vs ")}
                  </p>
                ))}
                {rows.map(({ entry, contributes }) => {
                  const natureLabel =
                    entry.nature === "cast" ? "drawn" : entry.nature === "birth" ? "natal" : "moment";
                  const tierLabel = entry.tier === "measured" ? "measured" : "celebrated";
                  return (
                    <article key={entry.id} className="onyx-decomp-card">
                      <p className="onyx-decomp-name">
                        {entry.name}
                        <span>
                          {tierLabel} · {natureLabel} · {entry.system}
                        </span>
                      </p>
                      <p className="onyx-layer-meta">{contributes.join(" · ") || "—"}</p>
                      {entry.source && <p className="onyx-decomp-source">{entry.source}</p>}
                      <p className="onyx-decomp-claim">claim · {entry.claim}</p>
                    </article>
                  );
                })}
              </div>
            </details>
          </div>
        </div>
      </div>
    </div>
  );
}
