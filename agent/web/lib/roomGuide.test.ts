import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ROOM_GUIDES, roomClipId, type RoomId } from "./roomGuide";
import { guideClipUrl } from "./guideVoice";

const web = join(__dirname, "..");
const read = (...f: string[]) => f.map(x => readFileSync(join(web, x), "utf8")).join("\n");
const onyx = read(
  ...["OnyxSky", "SkyOrrery", "OnyxOrrery", "PneumaWhen", "OnyxYou", "OnyxCast", "OnyxDecompose", "OnyxAccountCard"].map(f => `components/onyx/${f}.tsx`),
);
const portal = read("public/portal.html");

describe("room guides", () => {
  it("keeps every step short enough to read at a glance", () => {
    for (const steps of Object.values(ROOM_GUIDES)) {
      expect(steps.length).toBeGreaterThan(1);
      expect(steps.length).toBeLessThan(8);
      for (const s of steps) expect(s.text.length).toBeLessThan(170);
    }
  });

  it("has the Pythia's recording for every step", () => {
    for (const id of Object.keys(ROOM_GUIDES) as RoomId[]) {
      ROOM_GUIDES[id].forEach((_, i) => {
        const file = guideClipUrl(roomClipId(id, i));
        expect(existsSync(join(web, "public", file)), file).toBe(true);
      });
    }
  });

  it("points only at things that are still in the rooms", () => {
    for (const id of ["aether", "orrery", "heliodrome", "psyche", "cast", "why"] as const) {
      for (const s of ROOM_GUIDES[id]) {
        const names = s.at[0]!.match(/\.onyx-[\w-]+|\.tr-[\w-]+/g)!;
        for (const n of names) expect(onyx, `${id}: ${n}`).toContain(n.slice(1));
      }
    }
    for (const id of ["mouseion", "adyton"] as const) {
      for (const s of ROOM_GUIDES[id]) {
        for (const n of s.at[0]!.match(/[#.][\w-]+/g)!) expect(portal, `${id}: ${n}`).toContain(n.slice(1));
      }
    }
  });
});
