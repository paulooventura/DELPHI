"use client";

import { useEffect, useState } from "react";
import { PmDialog } from "./PmDialog";
import { GuideReadalong, type GuideProgress } from "./GuideReadalong";
import { guideVoiceEnabled, speakGuideLine, stopGuideVoice, subscribeGuideVoice } from "../../lib/guideVoice";
import { loadWordTiming, type GuideWordTiming } from "../../lib/guideWords";
import {
  STORE_GATE,
  startTrial,
  type PreviewId,
  type StoreGateState,
} from "../../lib/store/storeGate";
import { isNativeShell } from "../../lib/native/shell";
import { buyTemple, restoreTemple, templePrice, type PurchaseResult } from "../../lib/native/purchase";

/** What to say when the store did not unlock it. A cancel needs no words. */
const PURCHASE_NOTES: Partial<Record<PurchaseResult, string>> = {
  pending: "Your payment is waiting for approval. The temple opens once the store confirms it.",
  none: "No earlier purchase was found on this store account.",
  unavailable: "Payment isn't open yet. Please try again soon.",
  failed: "The store could not finish that. Try again in a moment.",
};

/** What each locked room holds, read by the pilgrimage's narrator (scripts/make_guide_voice.py). */
const PREVIEWS: Record<PreviewId, { title: string; then: string; now: string; art: string; plates?: string[] }> = {
  aether: {
    title: "Aether, the living sky.",
    then: "Hold up your phone and the real heavens appear where they truly are: planets, stars, satellites and aircraft, named as you point. Pull back into the Orrery to watch the solar system turn, or fly down to the Earth itself.",
    now: "Aether opens with the full temple.",
    art: "/aether-sky-splash-g.jpg",
  },
  psyche: {
    title: "Psyche, your own chart.",
    then: "Enter the day and place you were born, and the moment you arrived is read across the world's calendars, folded into the chord of now. It stays on your device.",
    now: "Psyche opens with the full temple.",
    art: "/allow-access-backdrop.jpg",
  },
  cast: {
    title: "The divinations.",
    then: "Draw from the tarot, toss the coins of the I Ching, pull a rune, or cast the cowries of the Orisha, each by true chance and each in its own way. A cast is a mirror to reflect with, not a prediction.",
    now: "The divinations open with the full temple.",
    art: "/cast-tarot-g.jpg",
    plates: [
      "/cast/tarot/major/17-the-star.webp",
      "/cast/runes/algiz.webp",
      "/cast/iching/11.webp",
      "/cast/orisha/plate-yemoja.webp",
    ],
  },
  instruments: {
    title: "The Treasury's instruments.",
    then: "The Atlas of the world's calendars, the senses of your device, and why this chord sounds as it does.",
    now: "They open with the full temple.",
    art: "/studies-atmosphere.jpg",
  },
  heliodrome: {
    title: "The Heliodrome, the great clock.",
    then: "The clocks of the world, turning together. Each ring is a different way people have counted time. Tap one to read where it comes from and what it says now.",
    now: "The Heliodrome opens with the full temple.",
    art: "/aether-sky-splash-g.jpg",
  },
  mouseion: {
    title: "The Mouseion, the library.",
    then: "Every quality is an axis: cold to hot, still to moving, silence to noise. Walk the scales between opposites, and find where the balance sits in each.",
    now: "The Mouseion opens with the full temple.",
    art: "/studies-atmosphere.jpg",
  },
};

/** Rooms whose preview the Pythia has recorded. The others are read in silence, not by the device's voice. */
const VOICED: readonly PreviewId[] = ["aether", "psyche", "cast", "instruments"];

/**
 * A locked room in the demo: a short narrated preview of what it holds, then one clear choice,
 * Unlock or Not now. Agon stays open to everyone.
 */
export function StoreGateSheet({
  state,
  preview,
  onClose,
  onUnlocked,
}: {
  state: StoreGateState;
  preview: PreviewId;
  onClose: () => void;
  onUnlocked: () => void;
}) {
  const p = PREVIEWS[preview];
  const lineId = `preview.${preview}.pythia`;
  const [timing, setTiming] = useState<GuideWordTiming | null>(null);
  const [progress, setProgress] = useState<GuideProgress | null>(null);
  const [price, setPrice] = useState<string>(STORE_GATE.priceLabel);
  const inApp = isNativeShell();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    void templePrice().then(v => {
      if (alive && v) setPrice(v);
    });
    return () => {
      alive = false;
    };
  }, []);

  const ask = async (action: () => Promise<PurchaseResult>) => {
    if (busy) return;
    setBusy(true);
    setNote(null);
    const result = await action();
    setBusy(false);
    if (result === "unlocked") onUnlocked();
    else setNote(PURCHASE_NOTES[result] ?? null);
  };

  useEffect(() => {
    let alive = true;
    if (VOICED.includes(preview)) void loadWordTiming(lineId).then(t => {
      if (alive) setTiming(t);
    });
    const off = subscribeGuideVoice(v =>
      setProgress(v.playing && v.id === lineId ? { elapsed: v.elapsed, duration: v.duration } : null),
    );
    const t = window.setTimeout(() => {
      if (VOICED.includes(preview) && guideVoiceEnabled()) void speakGuideLine(lineId, `${p.title} ${p.then} ${p.now}`);
    }, 350);
    return () => {
      alive = false;
      window.clearTimeout(t);
      off();
      stopGuideVoice();
    };
  }, [lineId, preview, p.title, p.then, p.now]);

  return (
    <PmDialog title="A glimpse inside" size="m" onClose={onClose} closeLabel="Not now">
      {p.plates ? (
        <div className="pm-preview-art pm-preview-plates" aria-hidden>
          {p.plates.map(src => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={src} src={src} alt="" loading="eager" />
          ))}
        </div>
      ) : (
        <div className="pm-preview-art" style={{ backgroundImage: `url(${p.art})` }} aria-hidden />
      )}
      <div className="pm-preview-read">
        <GuideReadalong title={p.title} then={p.then} now={p.now} timing={timing} progress={progress} />
      </div>
      {note ? <p role="status">{note}</p> : null}
      <div className="pm-list">
        <button
          type="button"
          className="pm-row pm-row-unlock"
          disabled={busy}
          onClick={() => void ask(buyTemple)}
        >
          Unlock the whole temple
          <span>{busy ? "Asking the store…" : `${price}, once · no subscription`}</span>
        </button>
        {inApp ? (
          <button type="button" className="pm-row" disabled={busy} onClick={() => void ask(restoreTemple)}>
            Restore purchase
            <span>Already unlocked it on this store account</span>
          </button>
        ) : (
          <a className="pm-row" href="mailto:contact@pauloventura.org?subject=Pneuma%20Mundi%20unlock">
            Already paid?
            <span>Open the link you saved after paying, or write to us with your receipt</span>
          </a>
        )}
        {state.trialAvailable ? (
          <button
            type="button"
            className="pm-row"
            onClick={() => {
              startTrial();
              onUnlocked();
            }}
          >
            Try everything free
            <span>{STORE_GATE.trialDays} days, nothing to pay</span>
          </button>
        ) : null}
        <button type="button" className="pm-row" onClick={onClose}>
          Not now
          <span>Agon stays free and open</span>
        </button>
      </div>
    </PmDialog>
  );
}
