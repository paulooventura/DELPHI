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
              The phrase of this moment lives in Psyche. It is what the sky and the world&apos;s calendars say
              together right now, in one line, and it deepens with your birth chart and the readings you
              keep. Treasury → Why this chord shows where each voice comes from.
            </p>
            <p style={{ marginTop: 12 }}>
              The divinations are sacred to the peoples who keep them. We offer them with respect, for
              reflection, never as a game.
            </p>
          </div>

          <p className="onyx-eyebrow">LEGITIMACY — MEASURED VS CELEBRATED</p>
          <ul className="onyx-about-list">
            <li>
              <b>Measured</b> — real astronomy and math: the Moon&apos;s phase, planet and star
              positions, and where satellites, planes and galaxies are, from public data.
            </li>
            <li>
              <b>Celebrated</b> — how cultures have read the sky, offered with respect — not official
              representation of any nation or priesthood.
            </li>
          </ul>

          <p className="onyx-eyebrow">HONESTY TIERS</p>
          <ul className="onyx-about-list">
            <li>
              <b>Computed</b> — sky and calendar math, the same for anyone at that place and instant.
            </li>
            <li>
              <b>Through you</b> — birth data you save folds into a labeled layer. It is yours
              alone.
            </li>
            <li>
              <b>Drawn</b> — casts you embrace colour a labeled layer. Never without your yes.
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
          <p className="onyx-layer-meta">
            <a href="/terms" style={{ textDecoration: "underline" }}>
              Terms
            </a>{" "}
            · what you can expect from us, and what we ask of you.
          </p>
          <p className="onyx-layer-meta">
            Pneuma Mundi is made by Paulo Ventura.{" "}
            <a href="mailto:contact@pauloventura.org" style={{ textDecoration: "underline" }}>
              contact@pauloventura.org
            </a>
          </p>
          <UsageOptIn />
        </div>
      </div>
    </div>
  );
}
