"use client";

import { useMemo, useState } from "react";
import {
  ATLAS_PRESETS,
  TIME_SYSTEMS,
  listPlugins,
  type AtlasPresetId,
  type TimeAnchor,
  type WorldCyclePreferences,
} from "../lib/worldCycles";
import "./onyx/treasury.css";

type Filter = "all" | TimeAnchor;

/**
 * Atlas: one calm, centred panel. Pick a pack, then tap any row to open its detail
 * (units, era, sources for time systems; tier, family, region for the rest) and
 * switch it on or off. The anchor filter and the ayanamsa live behind "More".
 */
export function AtlasPanel({
  prefs,
  onChange,
}: {
  prefs: WorldCyclePreferences;
  onChange: (next: WorldCyclePreferences) => void;
}) {
  const plugins = listPlugins();
  const [openId, setOpenId] = useState<string | null>(null);
  const [more, setMore] = useState(false);
  const [filter, setFilter] = useState<Filter>("all");

  const timeById = useMemo(() => {
    const m = new Map<string, (typeof TIME_SYSTEMS)[number]>();
    for (const s of TIME_SYSTEMS) m.set(`time_${s.id}`, s);
    return m;
  }, []);

  const rows = plugins.filter((p) => {
    if (filter === "all") return true;
    const t = timeById.get(p.id);
    return t ? t.anchor === filter : false;
  });

  const activePreset = ATLAS_PRESETS.find((p) => p.id === prefs.presetId);

  const applyPreset = (id: AtlasPresetId) => {
    const preset = ATLAS_PRESETS.find((p) => p.id === id);
    if (!preset) return;
    onChange({ ...prefs, presetId: id, enabledIds: id === "all" ? plugins.map((p) => p.id) : [...preset.systemIds] });
  };

  const toggleSystem = (id: string) => {
    const on = prefs.enabledIds.includes(id);
    const enabledIds = on ? prefs.enabledIds.filter((x) => x !== id) : [...prefs.enabledIds, id];
    onChange({ ...prefs, enabledIds, presetId: null });
  };

  return (
    <section className="tr-atlas cp-card" aria-label="Atlas">
      <p className="onyx-eyebrow tr-center">WORLD CYCLES</p>
      <p className="tr-lede">
        One Julian spine, many cultural projections. Pick a pack, or open any row for its detail.
      </p>

      <div className="tr-chips" role="group" aria-label="Atlas packs">
        {ATLAS_PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            className={`tr-chip${prefs.presetId === p.id ? " on" : ""}`}
            aria-pressed={prefs.presetId === p.id}
            onClick={() => applyPreset(p.id)}
          >
            {p.label}
          </button>
        ))}
      </div>
      <p className="onyx-layer-meta tr-center tr-blurb">
        {activePreset ? activePreset.blurb : "Custom selection."}
      </p>

      <ul className="tr-list">
        {rows.map((p) => {
          const enabled = prefs.enabledIds.includes(p.id);
          const t = timeById.get(p.id);
          const open = openId === p.id;
          return (
            <li
              key={p.id}
              className={`tr-row${enabled ? " on" : ""}`}
              style={{ ["--sys-color" as string]: p.color }}
            >
              <div className="tr-row-head">
                <button
                  type="button"
                  className="tr-row-main"
                  aria-expanded={open}
                  onClick={() => setOpenId(open ? null : p.id)}
                >
                  <span className="tr-row-icon" aria-hidden>
                    {p.icon}
                  </span>
                  <span className="tr-row-text">
                    <span className="tr-row-title">
                      {p.title}
                      {t?.native ? ` · ${t.native}` : ""}
                    </span>
                    <span className="onyx-layer-meta">
                      {t ? (t.anchor === "sunrise" ? "seasonal · sunrise" : "fixed · midnight") : p.family}
                    </span>
                  </span>
                  <span aria-hidden className="tr-row-caret">
                    {open ? "▴" : "▾"}
                  </span>
                </button>
                <button
                  type="button"
                  className={`tr-switch${enabled ? " on" : ""}`}
                  aria-pressed={enabled}
                  aria-label={`${p.title} on the clock`}
                  onClick={() => toggleSystem(p.id)}
                >
                  {enabled ? "On" : "Off"}
                </button>
              </div>
              {open && (
                <div className="tr-detail">
                  {t ? (
                    <>
                      <p>{t.purpose}</p>
                      <p className="onyx-layer-meta">
                        Era {t.era}
                        {t.ancestor ? ` · from ${t.ancestor}` : ""} · {t.origin} · Tier {t.tier}
                      </p>
                      <ul className="tr-units">
                        {t.units.map((u) => (
                          <li key={u.id}>
                            <b>{u.name}</b>
                            {u.native ? ` (${u.native})` : ""} — {u.perDay}/day · {u.gloss}
                          </li>
                        ))}
                      </ul>
                      <p className="onyx-layer-meta">{t.sources.join(" · ")}</p>
                    </>
                  ) : (
                    <p className="onyx-layer-meta">
                      Tier {p.tier} · {p.family} · {p.region.join(", ")}
                    </p>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>

      <button type="button" className="tr-more" aria-expanded={more} onClick={() => setMore(!more)}>
        {more ? "Less" : "More"}
      </button>
      {more && (
        <div className="tr-more-body">
          <div className="tr-chips" role="group" aria-label="Show">
            {(
              [
                ["all", "All"],
                ["midnight", "Fixed · midnight"],
                ["sunrise", "Seasonal · sunrise"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                className={`tr-chip${filter === id ? " on" : ""}`}
                aria-pressed={filter === id}
                onClick={() => setFilter(id)}
              >
                {label}
              </button>
            ))}
          </div>
          <p className="onyx-layer-meta tr-center">
            Seasonal systems count from sunrise and breathe with the year; fixed ones from midnight.
          </p>
          {/* Maya: the canonical Tzolk'in is always GMT 584283; the DELPHI-anchor count is its own row. */}
          <label className="tr-ayan">
            <span>Ayanamsa</span>
            <select
              value={prefs.ayanamsa}
              onChange={(e) =>
                onChange({ ...prefs, ayanamsa: e.target.value === "fagan_bradley" ? "fagan_bradley" : "lahiri" })
              }
            >
              <option value="lahiri">Lahiri</option>
              <option value="fagan_bradley">Fagan–Bradley</option>
            </select>
          </label>
        </div>
      )}
    </section>
  );
}
