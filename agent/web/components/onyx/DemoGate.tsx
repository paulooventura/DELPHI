"use client";

/**
 * DEMO GATE — narrated preview before a demo chamber (Agon / Heliodrome / Studies) is entered.
 *
 * The gate holds the Pythia's spoken preview for the chamber (lib/lore/demoGuides) and
 * keeps the pilgrim in control: the narrator speaks, the pilgrim may enter or pass. The
 * voice rides lib/guideVoice (bundled Pythia clip, then on-device speech) and stops the
 * moment the gate closes.
 */

import { useEffect, useRef } from "react";
import { stopGuideVoice, speakGuide } from "../../lib/guideVoice";
import { demoPreviewScript, type DemoChamberGuide } from "../../lib/lore/demoGuides";

export function DemoGate({
  chamber,
  onAllow,
  onSkip,
}: {
  chamber: DemoChamberGuide;
  onAllow: () => void;
  onSkip?: () => void;
}) {
  const script = demoPreviewScript(chamber.id);
  const spokenRef = useRef(false);

  useEffect(() => {
    if (spokenRef.current) return;
    spokenRef.current = true;
    void speakGuide(script, `demo.${chamber.id}`);
    return () => {
      spokenRef.current = false;
      stopGuideVoice();
    };
  }, [script, chamber.id]);

  const close = (kind: "allow" | "skip") => {
    stopGuideVoice();
    if (kind === "allow") onAllow();
    else onSkip?.();
  };

  return (
    <div className="demo-gate" role="dialog" aria-label={`Demo gate: ${chamber.name}`}>
      <div className="demo-gate-panel">
        <p className="demo-gate-kicker">The temple shows you a door</p>
        <h2 className="demo-gate-title">{chamber.name}</h2>
        <p className="demo-gate-tagline">{chamber.tagline}</p>
        <p className="demo-gate-preview">{script}</p>
        <div className="demo-gate-actions">
          <button type="button" className="demo-gate-allow" onClick={() => close("allow")}>
            Enter the {chamber.name}
          </button>
          {onSkip ? (
            <button type="button" className="demo-gate-skip" onClick={() => close("skip")}>
              Not yet
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
