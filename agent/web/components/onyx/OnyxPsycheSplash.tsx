"use client";

/**
 * Psyche (“You”) entry film — plays when opening natal / self.
 * Black → film → fade → live Psyche. Tap skips. Once per tab session.
 * Muted autoplay (same contract as Agon / orrery / boot splash).
 */

import { BLANK_POSTER } from "../../lib/blankPoster";
import { useEffect, useRef, useState } from "react";
import { DELPHI_BUILD } from "../../lib/buildStamp";

const FADE_MS = 720;
/** Hard cap if `ended` never fires (stalled decode / odd duration). */
const SAFETY_MS = 12_000;

export function OnyxPsycheSplash({ onEnter }: { onEnter: () => void }) {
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
      aria-label="Psyche splash"
      onClick={finish}
    >
      <div className="onyx-device onyx-splash-only">
        <div className="onyx-film onyx-film-graded">
          <video
            poster={BLANK_POSTER}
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
            <source src={`/psyche-intro-g.mp4?v=${DELPHI_BUILD}`} type="video/mp4" />
          </video>
        </div>

        <div className="onyx-dimmer" aria-hidden />

        <div
          className={`onyx-splash-wordmark${markOn ? " on" : ""}`}
          aria-hidden={!markOn}
        >
          PSYCHE
        </div>

        <div className={`onyx-splash-veil${veilOn ? " on" : ""}`} aria-hidden />
      </div>
    </div>
  );
}
