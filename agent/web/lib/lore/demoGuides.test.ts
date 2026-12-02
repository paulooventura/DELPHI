import { describe, expect, it } from "vitest";
import {
  AGON_GUIDE_LINES,
  DEMO_CHAMBERS,
  agonGuideLine,
  demoChamberById,
  demoGateOpen,
  demoPreviewScript,
  takeDemoGate,
  armDemoGate,
} from "./demoGuides";

describe("demo guides", () => {
  it("lists the demo chambers the temple shows behind a gate", () => {
    expect(DEMO_CHAMBERS.map(c => c.id)).toEqual(["agon", "heliodrome", "studies"]);
  });

  it("resolves each demo chamber by id", () => {
    expect(demoChamberById("agon")?.name).toBe("Agon");
    expect(demoChamberById("heliodrome")?.name).toBe("Heliodrome");
    expect(demoChamberById("studies")?.name).toBe("Studies");
    expect(demoChamberById("nope")).toBeNull();
  });

  it("speaks the narrated preview for a chamber", () => {
    expect(demoPreviewScript("agon")).toContain("Agon");
    expect(demoPreviewScript("heliodrome")).toContain("Heliodrome");
    expect(demoPreviewScript("studies")).toContain("Mouseion");
    expect(demoPreviewScript("nope")).toBe("");
  });

  it("arms and takes the demo gate once", () => {
    expect(demoGateOpen()).toBe(false);
    armDemoGate("agon");
    expect(demoGateOpen()).toBe(true);
    expect(takeDemoGate()).toBe("agon");
    expect(demoGateOpen()).toBe(false);
    expect(takeDemoGate()).toBeNull();
  });
});

describe("agon voice guide", () => {
  it("has a calm opening line and fallbacks", () => {
    expect(AGON_GUIDE_LINES.open.length).toBeGreaterThan(0);
    expect(agonGuideLine("open")).toBe(AGON_GUIDE_LINES.open);
    expect(agonGuideLine("unknown-step")).toBe(AGON_GUIDE_LINES.open);
  });
});
