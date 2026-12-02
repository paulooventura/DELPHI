import { describe, expect, it } from "vitest";
import { guideClipUrl, guideNarrationAvailable, normalizeGuideText } from "./guideVoice";

describe("guideClipUrl", () => {
  it("maps a stable line id to its bundled asset", () => {
    expect(guideClipUrl("pilgrim.pythia")).toBe("/voice/pilgrim-pythia.m4a");
    expect(guideClipUrl("guide.01.pythia")).toBe("/voice/guide-01-pythia.m4a");
    expect(guideClipUrl("chamber.aether.what")).toBe("/voice/chamber-aether-what.m4a");
  });

  it("never lets a line id escape the voice folder", () => {
    expect(guideClipUrl("../secret")).toBe("/voice/secret.m4a");
    expect(guideClipUrl("chamber/aether what?")).toBe("/voice/chamber-aether-what.m4a");
  });
});

describe("guideNarrationAvailable", () => {
  it("is false without a window", () => {
    expect(guideNarrationAvailable()).toBe(false);
  });
});

describe("normalizeGuideText", () => {
  it("straightens typography and collapses whitespace for device speech", () => {
    expect(normalizeGuideText("  Aether’s  sky — now.\n")).toBe("Aether's sky — now.");
  });

  it("makes the Delphic maxim pronounceable by a device voice", () => {
    expect(normalizeGuideText("ΓΝΩΘΙ ΣΑΥΤΟΝ")).toBe("gnothi seauton");
  });

  it("keeps an empty line empty", () => {
    expect(normalizeGuideText("   ")).toBe("");
  });
});
