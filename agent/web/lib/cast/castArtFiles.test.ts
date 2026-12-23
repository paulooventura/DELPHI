import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { poolFor } from "../lore/cast";
import { castArtSrcs } from "./castArt";

const has = (src: string) => existsSync(path.join(process.cwd(), "public", src));

describe("every figure that can be drawn has its picture in the app", () => {
  for (const system of ["tarot", "rune-cast", "iching-hexagram", "orisha-cast"]) {
    it(system, () => {
      const pool = poolFor(system);
      expect(pool.length).toBeGreaterThan(7);
      const bare = pool.filter(e => {
        const first = castArtSrcs(system, e.id)[0];
        return !first || !has(first);
      });
      expect(bare.map(e => e.id)).toEqual([]);
    });
  }
});
