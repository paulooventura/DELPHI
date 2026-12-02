"use client";

/**
 * Agon entry film — plays when opening Show Thyself (/tonal).
 * Black → film → fade → live Agon. Tap skips. Once per tab session.
 * Muted autoplay (same contract as orrery / boot splash).
 */

import { useEffect, useRef, useState } from "react";
import { DELPHI_BUILD } from "../../lib/buildStamp";
import { speakGuide, speakGuideLine, stopGuideVoice } from "../../lib/guideVoice";
import { agonGuideLine } from "../../lib/lore/demoGuides";

const FADE_MS = 720;
/** Hard cap if `ended` never fires (stalled decode / odd duration). */
const SAFETY_MS = 12_000;

export function OnyxAgonSplash({ onEnter }: { onEnter: () => void }) {
  const entered = useRef(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [videoReady, setVideoReady] = useState(false);
  const [veilOn, setVeilOn] = useState(true);
  const [markOn, setMarkOn] = useState(false);

  const finish = () => {
    if (entered.current) return;
    entered.current = true;
    setMarkOn(false);
    setVeilOn(true);
    window.setTimeout(() => onEnter(), FADE_MS);
  };

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = true;
    void v.play().catch(() => {
      /* autoplay blocked — still reveal once a frame is ready */
    });
  }, []);

  // Demo gate narration: the Agon voice guide speaks the chamber's preview while the
  // entry film rolls. Bundled Pythia clip when it exists, on-device speech otherwise.
  useEffect(() => {
    let cancelled = false;
    void speakGuideLine("agon.guide", agonGuideLine("open")).then(ok => {
      if (!cancelled && !ok) void speakGuide(agonGuideLine("open"), "agon.guide");
    });
    return () => {
      cancelled = true;
      stopGuideVoice();
    };
  }, []);

  useEffect(() => {
    if (!videoReady) return;
    const t = window.setTimeout(() => {
      setVeilOn(false);
      setMarkOn(true);
    }, 180);
    return () => clearTimeout(t);
  }, [videoReady]);

  useEffect(() => {
    const readyFallback = window.setTimeout(() => setVideoReady(true), 2200);
    const safety = window.setTimeout(() => finish(), SAFETY_MS);
    return () => {
      clearTimeout(readyFallback);
      clearTimeout(safety);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      className="onyx-root"
      role="dialog"
      aria-label="Agon splash"
      onClick={finish}
    >
      <div className="onyx-device onyx-splash-only">
        <div className="onyx-film onyx-film-graded">
          <video
            ref={videoRef}
            autoPlay
            muted
            playsInline
            preload="auto"
            className={videoReady ? "onyx-film-ready" : undefined}
            onLoadedData={() => setVideoReady(true)}
            onPlaying={() => setVideoReady(true)}
            onEnded={finish}
          >
            <source src={`/agon-intro-g.mp4?v=${DELPHI_BUILD}`} type="video/mp4" />
          </video>
        </div>

        <div className="onyx-dimmer" aria-hidden />

        <div
          className={`onyx-splash-wordmark${markOn ? " on" : ""}`}
          aria-hidden={!markOn}
        >
          AGON
        </div>

        <div className={`onyx-splash-veil${veilOn ? " on" : ""}`} aria-hidden />
      </div>
    </div>
  );
}
