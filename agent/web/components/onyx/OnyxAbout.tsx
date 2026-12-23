"use client";

import { ChamberHeader } from "./ChamberHeader";
import { UsageOptIn } from "./UsageOptIn";
import { PulseTester } from "./PulseTester";
import { requestPilgrimGuideReplay } from "../../lib/openingSequence";

export function OnyxAbout() {
  return (
    <div className="onyx-root">
      <div className="onyx-device" style={{ overflow: "auto" }}>
        <ChamberHeader title="About" />
        <div className="onyx-overlay">
          <p className="onyx-layer-lead">Integrity of the reading</p>

          <div className="onyx-about-replay-block">
            <p className="onyx-about-replay-lede">
              Walk the four opening films again with the emerald gem and Pythia&apos;s voice.
            </p>
            <button
              type="button"
              className="onyx-about-replay"
              onClick={() => {
                requestPilgrimGuideReplay();
                window.location.assign("/");
              }}
            >
              Walk the pilgrim&apos;s way again
            </button>
          </div>

          <PulseTester />

          <div className="onyx-about-block">
            <p>
              Calendar readings are computed from real astronomical positions to the arcminute.
              Tarot (majors, upright/reversed spreads), Orisha (mérìndílógún cowrie count — not a
              babalawo Ifá reading), I Ching (three-coin hexagrams with changing lines), and Elder
              Futhark rune casts are drawn by true chance, like a fair shuffle. Nothing here predicts the
              future — it is offered as a mirror for reflection.
            </p>
            <p style={{ marginTop: 12 }}>
              The chord of the moment is what all the voices make together — one shared character —
              not Leo, Horse, or any single source. Treasury → Why this chord shows where each voice
              comes from.
            </p>
          </div>

          <p className="onyx-eyebrow">LEGITIMACY — MEASURED VS CELEBRATED</p>
          <ul className="onyx-about-list">
            <li>
              <b>Measured</b> — real astronomy and math Delphi stakes precision on (moon phase,
              nakshatra position, and kin). Shown at the point of reading.
            </li>
            <li>
              <b>Celebrated</b> — how cultures have read the sky, offered with respect — not official
              representation of any nation or priesthood.
            </li>
          </ul>

          <p className="onyx-eyebrow">HONESTY TIERS</p>
          <ul className="onyx-about-list">
            <li>
              <b>Computed</b> — sky and calendar math on Layer 0 (“The moment”). Locked when you
              arrive home; same for anyone at that place and instant.
            </li>
            <li>
              <b>Through you</b> — birth data you save folds into a labeled layer. One tap returns
              to the pure moment.
            </li>
            <li>
              <b>Drawn</b> — casts you embrace colour a labeled layer. Never automatic onto Layer 0.
            </li>
            <li>
              <b>Acknowledged</b> — land heritage and sacred calendars shown with respect; they do
              not score the personality chord.
            </li>
          </ul>

          <p className="onyx-eyebrow">YOUR BIRTH DATA</p>
          <p className="onyx-layer-meta">
            If you enter a birth date in Psyche, it stays on your device unless you turn on
            encrypted backup — then only an encrypted copy leaves, which only your recovery key can
            open. It is never included in phrase requests and never used for analytics.
          </p>
          <p className="onyx-layer-meta">
            <a href="/privacy" style={{ textDecoration: "underline" }}>
              Privacy policy
            </a>{" "}
            · everything Pneuma Mundi keeps, sends, and how to delete it.
          </p>
          <p className="onyx-layer-meta">
            <a href="/credits" style={{ textDecoration: "underline" }}>
              Credits &amp; data
            </a>{" "}
            · the open data, software and type the app is built on.
          </p>
          <UsageOptIn />
        </div>
      </div>
    </div>
  );
}
