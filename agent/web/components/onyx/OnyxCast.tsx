"use client";

import { BLANK_POSTER } from "../../lib/blankPoster";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  castIChingMode,
  castOrishaMode,
  castRuneSpread,
  castTarotSpread,
  CAST_FRAMING,
  ICHING_MODES,
  ORISHA_MODES,
  RUNE_SPREADS,
  TAROT_SPREADS,
  type CastResult,
  type OrishaModeId,
  type RuneSpreadId,
  type TarotSpreadId,
} from "../../lib/lore/cast";
import { embraceCast, type EmbracedCast } from "../../lib/lore/castStore";
import { CAST_SYSTEMS } from "../../lib/lore/qualia";
import { CastCard } from "./CastCard";
import { CastCowrie } from "./CastArt";
import { CastGems, type CastGemChoice } from "./CastGems";
import { ChamberHeader } from "./ChamberHeader";
import { CoinTossStage, RuneBagStage, TarotDeckStage } from "./CastGestureStages";
import { CastHowToRead } from "./CastReadingGuide";
import { howToRead, whatItMeans } from "../../lib/lore/readingGuide";
import { castFilm, warmCastFilm, warmedCastFilm } from "../../lib/castFilm";
import { PmPanel } from "./PmDialog";

const RITUAL_FADE_MS = 480;
/** Longest the black veil waits for a film that is still downloading before it plays anyway. */
const FILM_WAIT_MS = 2500;

type Picker = "tarot" | "orisha" | "iching" | "rune" | null;
type Gesture =
  | { kind: "rune"; spreadId: RuneSpreadId; question: string; committing: boolean }
  | { kind: "coins"; committing: boolean }
  | { kind: "deck"; spreadId: TarotSpreadId; committing: boolean };

/**
 * Side-door divination — tradition-faithful modes, honest framing.
 * Never wired into the home chord. Gemstones: embrace / change / reject.
 */
/** Three of each tradition's own plates, fanned on its door. */
const DOOR_ART: Record<string, string[]> = {
  tarot: ["/cast/tarot/major/18-the-moon.webp", "/cast/tarot/major/17-the-star.webp", "/cast/tarot/major/19-the-sun.webp"],
  "iching-hexagram": ["/cast/iching/11.webp", "/cast/iching/01.webp", "/cast/iching/02.webp"],
  "rune-cast": ["/cast/runes/fehu.webp", "/cast/runes/algiz.webp", "/cast/runes/ansuz.webp"],
  "orisha-cast": ["/cast/orisha/plate-shango.webp", "/cast/orisha/plate-oshun.webp", "/cast/orisha/plate-yemoja.webp"],
};

export function OnyxCast({
  onBack,
  onEmbraced,
  held = [],
  onResetHeld,
}: {
  onBack: () => void;
  onEmbraced?: (list: EmbracedCast[]) => void;
  /** Currently held (embraced) draws — for reset without leaving CAST. */
  held?: EmbracedCast[];
  onResetHeld?: () => void;
}) {
  const [result, setResult] = useState<CastResult | null>(null);
  const meaning = useMemo(() => (result ? whatItMeans(result) : null), [result]);
  const guide = useMemo(() => (result ? howToRead(result) : null), [result]);
  /** The Adyton's four doors open their own tradition: /?mode=cast&door=tarot */
  const [picker, setPicker] = useState<Picker>(() => {
    const door = typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("door");
    return door === "tarot" || door === "orisha" || door === "iching" || door === "rune" ? door : null;
  });
  const [gesture, setGesture] = useState<Gesture | null>(null);
  const [ritual, setRitual] = useState<{
    system: string;
    /** null while the warmed copy is still on its way. */
    src: string | null;
    fallback: string;
    poster: string;
    pending: CastResult;
  } | null>(null);
  const [ritualVeil, setRitualVeil] = useState(false);
  const ritualToken = useRef(0);
  const videoRef = useRef<HTMLVideoElement>(null);
  const finished = useRef(false);
  const pendingRef = useRef<CastResult | null>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const doorsRef = useRef<HTMLDivElement>(null);

  // Arriving through one of the Adyton's doors: go straight to that tradition's choices.
  useEffect(() => {
    const doors = doorsRef.current;
    const root = rootRef.current;
    if (!picker || !doors || !root) return;
    root.scrollTop += doors.getBoundingClientRect().bottom - root.getBoundingClientRect().top - 104;
    // Only on arrival; later taps stay where the hand is.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A new reading starts at its top, below the chamber header.
  useEffect(() => {
    if (result) resultRef.current?.scrollIntoView({ block: "start" });
  }, [result]);

  function revealCast() {
    if (finished.current || !pendingRef.current) return;
    finished.current = true;
    const pending = pendingRef.current;
    setRitualVeil(true);
    window.setTimeout(() => {
      setResult(pending);
      setRitual(null);
      setRitualVeil(false);
      pendingRef.current = null;
    }, RITUAL_FADE_MS);
  }

  function runRitual(pending: CastResult) {
    const film = castFilm(pending.system);
    finished.current = false;
    pendingRef.current = pending;
    setResult(null);
    setPicker(null);
    setGesture(null);
    if (!film) {
      setResult(pending);
      pendingRef.current = null;
      return;
    }
    const ready = warmedCastFilm(pending.system) ?? null;
    const token = ++ritualToken.current;
    setRitual({ system: pending.system, src: ready, fallback: film.video, poster: film.poster, pending });
    setRitualVeil(true);
    if (ready) return;
    const giveUp = new Promise<null>(res => window.setTimeout(() => res(null), FILM_WAIT_MS));
    void Promise.race([warmCastFilm(pending.system), giveUp]).then(url => {
      if (ritualToken.current !== token) return;
      setRitual(r => (r && r.src == null ? { ...r, src: url ?? r.fallback } : r));
    });
  }

  function openTradition(system: string) {
    void warmCastFilm(system);
    setResult(null);
    setGesture(null);
    if (system === "tarot" || system === "tarot-major") setPicker("tarot");
    else if (system.startsWith("orisha")) setPicker("orisha");
    else if (system.startsWith("iching")) setPicker("iching");
    else if (system === "rune-cast") setPicker("rune");
  }

  function openRuneBag(spreadId: RuneSpreadId, question = "") {
    setResult(null);
    setPicker(null);
    setGesture({ kind: "rune", spreadId, question, committing: false });
  }

  function openCoinToss() {
    setResult(null);
    setPicker(null);
    setGesture({ kind: "coins", committing: false });
  }

  function openTarotDeck(spreadId: TarotSpreadId) {
    setResult(null);
    setPicker(null);
    setGesture({ kind: "deck", spreadId, committing: false });
  }

  // The films are silent. Hold the black veil until the film can play through, then reveal it.
  useEffect(() => {
    if (!ritual?.src) return;
    const v = videoRef.current;
    if (!v) return;
    let cancelled = false;
    v.muted = true;
    const start = () => {
      if (cancelled || finished.current) return;
      v.removeEventListener("canplaythrough", start);
      window.clearTimeout(wait);
      try {
        v.currentTime = 0;
      } catch {
        /* ignore */
      }
      void v.play().then(
        () => {
          if (!cancelled) setRitualVeil(false);
        },
        () => revealCast(),
      );
    };
    const wait = window.setTimeout(start, FILM_WAIT_MS);
    if (v.readyState >= 4) start();
    else v.addEventListener("canplaythrough", start);
    const safety = window.setTimeout(() => revealCast(), 28000);
    return () => {
      cancelled = true;
      v.removeEventListener("canplaythrough", start);
      window.clearTimeout(wait);
      window.clearTimeout(safety);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ritual?.src]);

  if (ritual) {
    const framing =
      CAST_FRAMING[ritual.system] ??
      CAST_FRAMING[
        ritual.system.startsWith("orisha")
          ? "orisha-cast"
          : ritual.system.startsWith("iching")
            ? "iching-hexagram"
            : ritual.system.startsWith("tarot")
              ? "tarot"
              : ritual.system
      ];
    const label =
      ritual.pending.spreadLabel != null
        ? `${framing?.label ?? "Cast"} · ${ritual.pending.spreadLabel}`
        : framing?.label ?? "Cast";
    return (
      <div className="onyx-root">
        <div className="onyx-device onyx-cast-ritual" onClick={revealCast}>
          <button
            type="button"
            className="onyx-overlay-close"
            onClick={e => {
              e.stopPropagation();
              onBack();
            }}
          >
            ‹ Adyton
          </button>
          <div className="onyx-cast-film">
            {ritual.src ? (
              <video
                ref={videoRef}
                key={ritual.src}
                src={ritual.src}
                poster={ritual.poster ?? BLANK_POSTER}
                muted
                playsInline
                preload="auto"
                onEnded={revealCast}
                onError={() =>
                  setRitual(r => (r && r.src !== r.fallback ? { ...r, src: r.fallback } : r))
                }
              />
            ) : null}
          </div>
          <p className="onyx-cast-ritual-label">{label}</p>
          <p className="onyx-cast-ritual-hint">tap to reveal</p>
          <div className={`onyx-splash-veil${ritualVeil ? " on" : ""}`} aria-hidden />
        </div>
      </div>
    );
  }

  return (
    <div className="onyx-root">
      <div className="onyx-device" style={{ overflow: "auto" }}>
        <ChamberHeader title="Divinations" guide="cast" onBack={onBack} />
        <div className="onyx-overlay" ref={rootRef}>
          <p className="onyx-layer-lead">
            Enter with respect. These traditions belong to living peoples and have been cared for over
            centuries. Take a breath, hold one honest question, and choose the one that calls you. Every
            draw falls by true chance, and nothing is cast until you ask.
          </p>

          {held.length > 0 && !result && !picker && !gesture && (
            <div className="onyx-cast-held">
              <div className="onyx-held-head">
                <p className="onyx-held-eyebrow">
                  Holding {held.length} draw{held.length === 1 ? "" : "s"}
                </p>
                {onResetHeld && (
                  <button type="button" className="onyx-held-reset" onClick={onResetHeld}>
                    Reset divinations
                  </button>
                )}
              </div>
              <ul className="onyx-cast-held-list">
                {held.slice(0, 5).map(h => (
                  <li key={h.id}>
                    <b>{h.label}</b>
                    {" · "}
                    {h.names.slice(0, 2).join(" · ")}
                    {h.names.length > 2 ? "…" : ""}
                  </li>
                ))}
              </ul>
              <p className="onyx-cast-gem-hint">
                Reset clears every held draw from the moment. Red gem only drops the current reveal.
              </p>
            </div>
          )}

          <div className="onyx-tools-grid" ref={doorsRef}>
            {CAST_SYSTEMS.map(system => {
              const framing = CAST_FRAMING[system];
              const pickerFor =
                system === "tarot"
                  ? "tarot"
                  : system === "orisha-cast"
                    ? "orisha"
                    : system === "iching-hexagram"
                      ? "iching"
                      : system === "rune-cast"
                        ? "rune"
                        : null;
              const gesturing =
                (system === "rune-cast" && gesture?.kind === "rune") ||
                (system === "iching-hexagram" && gesture?.kind === "coins") ||
                (system === "tarot" && gesture?.kind === "deck");
              const active =
                picker === pickerFor ||
                gesturing ||
                result?.framing.label === framing?.label;
              const subtitle =
                system === "tarot"
                  ? "Feel the deck · spreads · reversals"
                  : system === "orisha-cast"
                    ? "Sixteen cowries · Orisha names"
                    : system === "iching-hexagram"
                      ? "Shake & toss three coins"
                      : "Ask · shake the bag · pull";
              return (
                <button
                  key={system}
                  type="button"
                  className={`onyx-tool-btn onyx-cast-door${active ? " on" : ""}`}
                  onClick={() => openTradition(system)}
                >
                  <span className="onyx-cast-door-art" aria-hidden>
                    {(DOOR_ART[system] ?? []).map(src => (
                      <img key={src} src={src} alt="" loading="lazy" />
                    ))}
                  </span>
                  {framing?.label ?? system}
                  <span>{subtitle}</span>
                </button>
              );
            })}
          </div>

          {picker === "tarot" && (
            <ModePicker
              title="TAROT SPREAD"
              hint="Choose a spread, then run your finger along the deck."
              onBack={() => setPicker(null)}
            >
              {TAROT_SPREADS.map(s => (
                <button
                  key={s.id}
                  type="button"
                  className="onyx-tool-btn"
                  onClick={() => openTarotDeck(s.id as TarotSpreadId)}
                >
                  {s.label}
                  <span>{s.blurb}</span>
                </button>
              ))}
            </ModePicker>
          )}

          {picker === "orisha" && (
            <ModePicker
              title="ORISHA METHOD"
              hint="Diloggun counts mouths. Names are a separate reflective draw — never a babalawo reading."
              onBack={() => setPicker(null)}
            >
              {ORISHA_MODES.map(m => (
                <button
                  key={m.id}
                  type="button"
                  className="onyx-tool-btn"
                  onClick={() => runRitual(castOrishaMode(m.id as OrishaModeId))}
                >
                  {m.label}
                  <span>{m.blurb}</span>
                </button>
              ))}
            </ModePicker>
          )}

          {picker === "iching" && (
            <ModePicker
              title="I CHING METHOD"
              hint="Three coins in the hand. Shake, then toss — changing lines when they appear."
              onBack={() => setPicker(null)}
            >
              {ICHING_MODES.map(m => (
                <button
                  key={m.id}
                  type="button"
                  className="onyx-tool-btn"
                  onClick={() => openCoinToss()}
                >
                  {m.label}
                  <span>{m.blurb}</span>
                </button>
              ))}
            </ModePicker>
          )}

          {picker === "rune" && (
            <ModePicker
              title="RUNE CAST"
              hint="Ask a question first. Then shake, tap, or rub the bag — and pull."
              onBack={() => setPicker(null)}
            >
              {RUNE_SPREADS.map(s => (
                <button
                  key={s.id}
                  type="button"
                  className="onyx-tool-btn"
                  onClick={() => openRuneBag(s.id as RuneSpreadId)}
                >
                  {s.label}
                  <span>{s.blurb}</span>
                </button>
              ))}
            </ModePicker>
          )}

          {gesture?.kind === "rune" && (
            <RuneBagStage
              spreadId={gesture.spreadId}
              question={gesture.question}
              committing={gesture.committing}
              onQuestion={q =>
                setGesture(g => (g?.kind === "rune" ? { ...g, question: q } : g))
              }
              onCommit={() => {
                const g = gesture;
                if (g.kind !== "rune" || g.committing || !g.question.trim()) return;
                setGesture({ ...g, committing: true });
                runRitual(castRuneSpread(g.spreadId, g.question));
              }}
              onBack={() => {
                if (gesture.committing) return;
                setGesture(null);
                setPicker("rune");
              }}
            />
          )}

          {gesture?.kind === "coins" && (
            <CoinTossStage
              committing={gesture.committing}
              onCommit={() => {
                if (gesture.committing) return;
                setGesture({ kind: "coins", committing: true });
                runRitual(castIChingMode("coins"));
              }}
              onBack={() => {
                if (gesture.committing) return;
                setGesture(null);
                setPicker("iching");
              }}
            />
          )}

          {gesture?.kind === "deck" && (
            <TarotDeckStage
              spreadId={gesture.spreadId}
              committing={gesture.committing}
              onCommit={() => {
                const g = gesture;
                if (g.kind !== "deck" || g.committing) return;
                setGesture({ ...g, committing: true });
                runRitual(castTarotSpread(g.spreadId));
              }}
              onBack={() => {
                if (gesture.committing) return;
                setGesture(null);
                setPicker("tarot");
              }}
            />
          )}

          {result && (
            <div className="onyx-cast-result-anchor" ref={resultRef}>
            <PmPanel
              size="l"
              className="onyx-cast-panel"
              title={`${result.framing.label}${result.spreadLabel ? ` · ${result.spreadLabel}` : ""}`}
              onClose={() => setResult(null)}
              closeLabel="Let this cast go"
            >
            <div className="onyx-cast-result">
              {result.question && (
                <p className="onyx-cast-question">
                  <span>You asked</span>
                  {result.question}
                </p>
              )}
              <p className="onyx-cast-frame">{result.framing.frame}</p>
              {guide && <CastHowToRead guide={guide} />}

              {result.cowrieUp != null && (
                <div className="onyx-cowrie-row" aria-label={`${result.cowrieUp} of 16 cowries mouth-up`}>
                  {Array.from({ length: 16 }, (_, i) => (
                    <CastCowrie key={i} open={i < result.cowrieUp!} size={28} />
                  ))}
                  <p className="onyx-layer-meta">
                    Shells mouth-up · {result.cowrieUp} of 16
                  </p>
                </div>
              )}
              {result.changingLines && result.changingLines.length > 0 && (
                <p className="onyx-layer-meta">
                  Changing lines · {result.changingLines.join(", ")} (bottom = 1)
                </p>
              )}
              {result.ichingLines && (
                <p className="onyx-layer-meta">
                  Line values · {result.ichingLines.join(" · ")} (6/7/8/9)
                </p>
              )}

              <div
                className={
                  result.drawn.length > 1 ? "onyx-cast-spread-grid" : "onyx-cast-drawing"
                }
              >
                {result.drawn.map((entry, i) => {
                  const position = result.positions?.[i];
                  const reversed = result.cards?.[i]?.reversed === true;
                  return (
                    <div key={`${entry.id}-${i}`} className="onyx-cast-spread-slot">
                      {position && (
                        <p className="onyx-cast-position">
                          {result.drawn.length > 1 ? `${i + 1}. ` : ""}
                          {position}
                        </p>
                      )}
                      <CastCard
                        entry={entry}
                        system={result.system}
                        frame={position ?? result.framing.frame}
                        reversed={reversed}
                      />
                      {meaning?.perDraw[i] && (
                        <p className="onyx-cast-meaning">{meaning.perDraw[i].meaning}</p>
                      )}
                    </div>
                  );
                })}
              </div>

              {meaning && (
                <>
                  <p className="onyx-cast-together">{meaning.together}</p>
                  <p className="onyx-cast-reflect">{meaning.reflect}</p>
                </>
              )}

              <p className="onyx-layer-meta">{result.framing.note}</p>

              <CastGems
                onChoose={(choice: CastGemChoice) => {
                  if (choice === "embrace") {
                    const qualities = [
                      ...new Set(
                        result.drawn.flatMap(d => d.qualities.map(q => q.toLowerCase())),
                      ),
                    ];
                    const list = embraceCast({
                      system: result.system,
                      label: result.framing.label,
                      names: result.drawn.map(d => d.name),
                      entryIds: result.drawn.map(d => d.id),
                      qualities,
                      spreadLabel: result.spreadLabel,
                    });
                    if (onEmbraced) {
                      // Kept: the held draws show at the top of the room.
                      onEmbraced(list);
                      setResult(null);
                      rootRef.current?.scrollTo({ top: 0, behavior: "smooth" });
                    } else onBack();
                    return;
                  }
                  if (choice === "reject") {
                    setResult(null);
                    return;
                  }
                  const sid = result.spreadId;
                  if (result.framing.label === "Tarot" && sid)
                    openTarotDeck(sid as TarotSpreadId);
                  else if (result.framing.label === "Orisha" && sid)
                    runRitual(castOrishaMode(sid as OrishaModeId));
                  else if (result.framing.label === "I Ching")
                    openCoinToss();
                  else if (result.framing.label === "Runes" && sid)
                    openRuneBag(sid as RuneSpreadId, result.question ?? "");
                  else openTradition(result.system);
                }}
              />
              <p className="onyx-cast-gem-hint">
                Green holds it in the moment · yellow draws again · red lets it go
              </p>
            </div>
            </PmPanel>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function ModePicker({
  title,
  hint,
  onBack,
  children,
}: {
  title: string;
  hint: string;
  onBack: () => void;
  children: ReactNode;
}) {
  return (
    <div className="onyx-cast-spreads">
      <p className="onyx-eyebrow">{title}</p>
      <p className="onyx-layer-meta">{hint}</p>
      <div className="onyx-tools-grid">{children}</div>
      <button type="button" className="onyx-ghost-btn" style={{ marginTop: 10 }} onClick={onBack}>
        Back
      </button>
    </div>
  );
}
