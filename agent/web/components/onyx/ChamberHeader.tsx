"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import { armRoomGuide, ensureRoomGuideCss, playRoomGuide, type RoomId } from "../../lib/roomGuide";
import { OnyxAudioStone } from "./OnyxAudioStone";
import { PmDialog } from "./PmDialog";

export type ChamberDoor = "home" | "sky" | "rings" | "you" | "tonal" | "studies" | "tools";

/** Which arm of the mini compass is lit. Matches the home gem: up Aether, right Heliodrome, down Agon, left Mouseion, centre Psyche. */
export type CompassLit = "up" | "right" | "down" | "left" | "centre" | null;

export type ChamberNav = {
  backLabel: string;
  onBack: () => void;
  onHome: () => void;
  onJump: (door: ChamberDoor) => void;
  lit: CompassLit;
  pulseEnabled: boolean;
  onPulseEnabledChange?: (on: boolean) => void;
};

export const ChamberNavContext = createContext<ChamberNav | null>(null);

const HOLD_HOME_MS = 550;

const DOORS: { door: ChamberDoor; name: string; note: string; arm: CompassLit }[] = [
  { door: "sky", name: "Aether", note: "The sky above you, live", arm: "up" },
  { door: "rings", name: "Heliodrome", note: "Every cycle, running now", arm: "right" },
  { door: "tonal", name: "Agon", note: "Show Thyself · events and crews", arm: "down" },
  { door: "studies", name: "Mouseion", note: "Scales, the Adyton and divinations", arm: "left" },
  { door: "you", name: "Psyche", note: "Your own chord", arm: "centre" },
  { door: "tools", name: "Treasury", note: "Atlas, Senses, About and more", arm: null },
];

function MiniCompass({ lit }: { lit: CompassLit }) {
  const arm = (which: CompassLit) => (lit === which ? "var(--onyx-ink-bright)" : "var(--onyx-ink-faint)");
  return (
    <svg width="30" height="30" viewBox="0 0 30 30" fill="none" aria-hidden>
      <path d="M15 2.5 L15 7.5" stroke={arm("up")} strokeWidth={lit === "up" ? 1.6 : 0.8} strokeLinecap="round" />
      <path d="M27.5 15 L22.5 15" stroke={arm("right")} strokeWidth={lit === "right" ? 1.6 : 0.8} strokeLinecap="round" />
      <path d="M15 27.5 L15 22.5" stroke={arm("down")} strokeWidth={lit === "down" ? 1.6 : 0.8} strokeLinecap="round" />
      <path d="M2.5 15 L7.5 15" stroke={arm("left")} strokeWidth={lit === "left" ? 1.6 : 0.8} strokeLinecap="round" />
      <image href="/omphalos-opal-a.webp" x="8.8" y="8.8" width="12.4" height="12.4" style={{ clipPath: "circle(50%)" }} />
      {lit === "centre" && <circle cx="15" cy="15" r="8.4" stroke="var(--onyx-ink-bright)" strokeWidth="0.9" />}
    </svg>
  );
}

/** Shared top bar for every screen except home: back (named for where it goes) · name · mini compass · stone switch. */
export function ChamberHeader({
  title,
  sub,
  guide,
  onBack,
}: {
  title: string;
  sub?: string;
  /** The room's short walkthrough: plays itself the first time, and again from the "?". */
  guide?: RoomId;
  /** Screens with an exit animation run it first, then call the real back. */
  onBack?: () => void;
}) {
  const nav = useContext(ChamberNavContext);
  const [sheetOpen, setSheetOpen] = useState(false);
  const holdTimer = useRef<number | null>(null);
  const heldHome = useRef(false);

  useEffect(() => () => {
    if (holdTimer.current) window.clearTimeout(holdTimer.current);
  }, []);

  useEffect(() => {
    if (!guide) return;
    ensureRoomGuideCss();
    return armRoomGuide(guide);
  }, [guide]);

  if (!nav) return null;

  const clearHold = () => {
    if (holdTimer.current) window.clearTimeout(holdTimer.current);
    holdTimer.current = null;
  };

  return (
    <>
      <header className="onyx-chamber">
        <button type="button" className="onyx-chamber-back" onClick={onBack ?? nav.onBack}>
          ‹ {nav.backLabel}
        </button>
        <div className="onyx-chamber-title">
          <p className="onyx-chamber-name">
            {title}
            {sub && <span className="onyx-chamber-sub"> · {sub}</span>}
          </p>
          {guide && (
            <button type="button" className="pm-tour-help" aria-label="Show me around this room" onClick={() => playRoomGuide(guide)}>
              ?
            </button>
          )}
        </div>
        <div className="onyx-chamber-right">
          <button
            type="button"
            className="onyx-chamber-compass"
            aria-label="Compass — tap to jump to any chamber, hold for the Omphalos"
            onPointerDown={() => {
              heldHome.current = false;
              clearHold();
              holdTimer.current = window.setTimeout(() => {
                heldHome.current = true;
                nav.onHome();
              }, HOLD_HOME_MS);
            }}
            onPointerUp={clearHold}
            onPointerLeave={clearHold}
            onPointerCancel={clearHold}
            onContextMenu={e => e.preventDefault()}
            onClick={() => {
              if (heldHome.current) {
                heldHome.current = false;
                return;
              }
              setSheetOpen(true);
            }}
          >
            <MiniCompass lit={nav.lit} />
          </button>
          <OnyxAudioStone enabled={nav.pulseEnabled} onEnabledChange={nav.onPulseEnabledChange} />
        </div>
      </header>
      {sheetOpen && (
        <PmDialog title="Jump to" size="s" onClose={() => setSheetOpen(false)}>
          <div className="pm-list">
            <button
              type="button"
              className="pm-row is-home"
              onClick={() => {
                setSheetOpen(false);
                nav.onHome();
              }}
            >
              Omphalos
              <span>Home · the centre</span>
            </button>
            {DOORS.map(d => (
              <button
                key={d.door}
                type="button"
                className={`pm-row${d.arm && d.arm === nav.lit ? " is-here" : ""}`}
                onClick={() => {
                  setSheetOpen(false);
                  nav.onJump(d.door);
                }}
              >
                {d.name}
                <span>{d.note}</span>
              </button>
            ))}
          </div>
        </PmDialog>
      )}
    </>
  );
}
