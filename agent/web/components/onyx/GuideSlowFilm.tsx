"use client";

import { BLANK_POSTER } from "../../lib/blankPoster";
import { useEffect, useRef, useState } from "react";
import { DELPHI_BUILD } from "../../lib/buildStamp";
import type { OpeningClipId } from "../../lib/openingSequence";

/**
 * The film itself, re-cut at build time to half speed with motion interpolation,
 * plays behind the gem while a guide box is open. It is a local file: no service,
 * no key, and the 30 fps encode keeps the slow motion smooth rather than juddery.
 * Reduced-motion users keep the still key-frame loop instead.
 */
export function GuideSlowFilm({
  clip,
  active,
  leaving,
  onReadyChange,
}: {
  clip: OpeningClipId;
  active: boolean;
  leaving: boolean;
  onReadyChange?: (ready: boolean) => void;
}) {
  const ref = useRef<HTMLVideoElement | null>(null);
  const [ready, setReady] = useState(false);
  const [reduce, setReduce] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    // ?motion=1 is a review hook: the HQ browser reports reduced motion, but Paulo
    // still needs to see the real film while approving it.
    const forced = new URLSearchParams(window.location.search).get("motion") === "1";
    setReduce(!forced && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
  }, []);

  useEffect(() => {
    const video = ref.current;
    if (!video || reduce || !active) {
      setReady(false);
      onReadyChange?.(false);
      return;
    }
    let cancelled = false;
    try {
      video.currentTime = 0;
      video.playbackRate = 1; // the file is already half speed and interpolated
    } catch {
      /* the browser may not have the file ready yet */
    }
    const play = video.play();
    if (play && typeof play.then === "function") {
      play.then(() => {
        if (!cancelled) {
          setReady(true);
          onReadyChange?.(true);
        }
      }).catch(() => {
        if (!cancelled) {
          setReady(false);
          onReadyChange?.(false);
        }
      });
    }
    return () => {
      cancelled = true;
      video.pause();
      setReady(false);
      onReadyChange?.(false);
    };
  }, [active, reduce, clip, onReadyChange]);

  if (reduce) return null;

  return (
    <video
      poster={BLANK_POSTER}
      ref={ref}
      className={`onyx-guide-slow${ready && !leaving ? " on" : ""}`}
      src={`/pneuma-boot-${clip}-slow.mp4?v=${DELPHI_BUILD}`}
      muted
      loop
      playsInline
      preload="auto"
      aria-hidden="true"
    />
  );
}
