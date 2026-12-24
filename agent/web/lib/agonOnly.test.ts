import { afterEach, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { middleware } from "../middleware";

const visit = (path: string, headers: Record<string, string> = {}) => middleware(new NextRequest(`https://delphi.pauloventura.org${path}`, { headers }));

describe("the website is Agon and nothing else", () => {
  afterEach(() => {
    delete process.env.AGON_ONLY;
    delete process.env.FULL_SITE;
  });
  it("sends every other room to Agon and hides its files", () => {
    process.env.AGON_ONLY = "1";
    for (const p of ["/", "/studies", "/portal", "/tonal", "/?mode=sky"]) {
      const r = visit(p);
      expect([p, r.status, r.headers.get("location")]).toEqual([p, 307, "https://delphi.pauloventura.org/agon"]);
    }
    for (const p of ["/portal.html", "/adyton-more.js", "/pm-portal.js", "/sky/constellations.json", "/pneuma-home-bg.mp4"]) expect([p, visit(p).status]).toEqual([p, 404]);
  });
  it("keeps Agon, the store pages and the apps' live data", () => {
    process.env.AGON_ONLY = "1";
    for (const p of ["/agon", "/agon-enroll.js", "/agonterms", "/agonagreements/x", "/privacy", "/terms", "/credits", "/admin", "/api/agon/enroll", "/api/satcat/25544"]) expect([p, visit(p).status]).toEqual([p, 200]);
    expect(visit("/api/earth/quakes", { origin: "capacitor://localhost" }).headers.get("access-control-allow-origin")).toBe("capacitor://localhost");
  });
  it("opens everything again when told to", () => {
    process.env.AGON_ONLY = "1";
    process.env.FULL_SITE = "1";
    expect(visit("/studies").status).toBe(200);
  });
});
