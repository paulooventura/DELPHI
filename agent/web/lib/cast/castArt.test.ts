import { describe, expect, it } from "vitest";
import {
  castArtSrc,
  castArtSrcs,
  coinArtSrc,
  cowrieArtSrc,
  hasFullBleedArt,
  hexagramNumber,
  isTarotSystem,
  mayaPlateSrc,
} from "./castArt";

describe("cast art slots", () => {
  it("maps majors, runes, orisha, and coins", () => {
    expect(castArtSrc("tarot-major", "ta-maj-0")).toBe("/cast/tarot/major/00-the-fool.webp");
    expect(castArtSrc("rune-cast", "ru-algiz")).toBe("/cast/runes/algiz.png");
    expect(castArtSrc("orisha-cast", "or-oshun")).toBe("/cast/orisha/oshun.png");
    expect(coinArtSrc(true)).toBe("/cast/iching/coin-yang.png");
    expect(cowrieArtSrc(false)).toBe("/cast/orisha/cowrie-closed.png");
  });

  it("gives tarot-style divination faces the night-paper plates", () => {
    expect(castArtSrc("tarot-rune", "fehu")).toBe("/cast/runes/fehu.webp");
    expect(castArtSrc("tarot-iching", "ix-07")).toBe("/cast/iching/07.webp");
    expect(castArtSrc("tarot-orisha", "or-oshun")).toBe("/cast/orisha/plate-oshun.webp");
    expect(castArtSrcs("tarot-rune", "ru-algiz")).toEqual(["/cast/runes/algiz.webp"]);
  });

  it("tries webp, then png for majors", () => {
    expect(castArtSrcs("tarot-major", "ta-maj-XIII")).toEqual([
      "/cast/tarot/major/13-death.webp",
      "/cast/tarot/major/13-death.png",
    ]);
  });

  it("falls back from a missing minor rank to the suit plate", () => {
    expect(castArtSrcs("tarot-minor", "ta-cups-ace")).toEqual([
      "/cast/tarot/cups/ace.webp",
      "/cast/tarot/cups/ace.png",
      "/cast/tarot/cups/suit.png",
    ]);
  });

  it("flags tarot systems for full-bleed faces", () => {
    expect(isTarotSystem("tarot-minor")).toBe(true);
    expect(isTarotSystem("tarot-rune")).toBe(true);
    expect(isTarotSystem("tarot-iching")).toBe(true);
    expect(isTarotSystem("tarot-orisha")).toBe(true);
    expect(isTarotSystem("rune-cast")).toBe(false);
  });

  it("gives every rune, hexagram and Orisha its full plate, emblem as fallback", () => {
    expect(castArtSrcs("rune-cast", "ru-algiz")).toEqual(["/cast/runes/algiz.webp", "/cast/runes/algiz.png"]);
    expect(castArtSrcs("iching-hexagram", "ix-29")[0]).toBe("/cast/iching/29.webp");
    expect(castArtSrcs("orisha-cast", "or-oshun")[0]).toBe("/cast/orisha/plate-oshun.webp");
    for (let n = 1; n <= 64; n += 1) expect(hasFullBleedArt("iching-hexagram", `ix-${n}`)).toBe(true);
    expect(hasFullBleedArt("iching-hexagram", "ix-65")).toBe(false);
  });

  it("names the Maya day-sign plates", () => {
    expect(mayaPlateSrc(0)).toBe("/cast/maya/00-imix.webp");
    expect(mayaPlateSrc(19)).toBe("/cast/maya/19-ajaw.webp");
    expect(mayaPlateSrc(-1)).toBe("/cast/maya/19-ajaw.webp");
  });

  it("reads the lore's real hexagram ids (ic-hex-NN), so every hexagram gets its plate", () => {
    expect(hexagramNumber("ic-hex-01")).toBe(1);
    expect(hexagramNumber("ic-hex-64")).toBe(64);
    expect(hexagramNumber("ix-7")).toBe(7);
    expect(hexagramNumber("ic-hex-65")).toBeNull();
    expect(castArtSrcs("iching-hexagram", "ic-hex-29")[0]).toBe("/cast/iching/29.webp");
    expect(castArtSrcs("tarot-iching", "ic-hex-29")).toEqual(["/cast/iching/29.webp"]);
    for (let n = 1; n <= 64; n += 1) {
      expect(hasFullBleedArt("iching-hexagram", `ic-hex-${String(n).padStart(2, "0")}`)).toBe(true);
    }
  });
});
