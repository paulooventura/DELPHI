import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { SLABS, slabShift } from "./slabLight";

const web = join(__dirname, "..");
const css = readFileSync(join(web, "components/onyx/onyx.css"), "utf8");
const portal = readFileSync(join(web, "public/portal.html"), "utf8");

describe("slab light", () => {
  it("shifts the light by where the slab sits, within bounds", () => {
    expect(slabShift(200, 400)).toBe(0);
    expect(slabShift(400, 400)).toBeCloseTo(0.45);
    expect(slabShift(-900, 400)).toBeCloseTo(-0.45);
    expect(slabShift(10, 0)).toBe(0);
  });
  it("lights only slabs the stylesheets really have", () => {
    for (const name of SLABS.match(/\.onyx-[\w-]+/g)!) expect(css, name).toContain(name);
    expect(portal).toContain('id="emerald-slabs"');
  });
});
