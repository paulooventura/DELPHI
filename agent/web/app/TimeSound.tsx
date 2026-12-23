"use client";

import { useEffect } from "react";

/**
 * The temple's time sound on the plain document pages (rules, terms, templates, privacy, credits),
 * so it never drops while reading (Paulo, Dec 22 2026: "always be present, anytime throughout the app").
 * Same clock, chord and Sound switch as Agon and the Mouseion.
 */
export function TimeSound() {
  useEffect(() => {
    void import("../lib/portalClock");
  }, []);
  return null;
}
