#!/usr/bin/env node
/**
 * Puts modern distances into public/orrery/stars.json. The Yale catalogue's own were measured from the ground and are far
 * off for bright distant stars (Rigel 251 ly; Hipparcos and Gaia say about 860).
 * Source: HYG database v4.1 (David Nash, CC BY-SA 4.0), which gathers Hipparcos and Gaia parallaxes.
 * Matched by place in the sky (within 0.03°) and brightness (within 0.7 mag). Unknown stays 0, never guessed.
 * Run: node scripts/build-star-distances.mjs <hygdata_v41.csv>
 */
import { readFileSync, writeFileSync } from "node:fs";

const file = new URL("../public/orrery/stars.json", import.meta.url);
const json = JSON.parse(readFileSync(file, "utf8"));
const split = l => l.match(/("([^"]*)"|[^,]*)(,|$)/g).map(x => x.replace(/,$/, "").replace(/^"|"$/g, ""));
const [head, ...lines] = readFileSync(process.argv[2], "utf8").trim().split(/\r?\n/);
const at = Object.fromEntries(split(head).map((h, i) => [h, i]));
const cells = new Map();
const key = (ra, dec) => `${Math.floor(ra)}:${Math.floor(dec)}`;
for (const l of lines) {
  const c = split(l);
  const s = { ra: Number(c[at.ra]) * 15, dec: Number(c[at.dec]), mag: Number(c[at.mag]), pc: Number(c[at.dist]) };
  if (!(s.mag < 9) || s.pc <= 0) continue;
  const k = key(s.ra, s.dec);
  cells.set(k, [...(cells.get(k) ?? []), s]);
}
let set = 0;
const kept = [];
const r = json.rows;
for (let i = 0; i < r.length; i += 6) {
  const [ra, dec, mag] = [r[i], r[i + 1], r[i + 2]];
  const cos = Math.cos((dec * Math.PI) / 180);
  let best = null;
  for (let a = -1; a <= 1; a++)
    for (let d = -1; d <= 1; d++)
      for (const s of cells.get(key((ra + a + 360) % 360, dec + d)) ?? []) {
        const da = ((s.ra - ra + 540) % 360) - 180;
        const off = Math.hypot(da * cos, s.dec - dec);
        if (off < 0.03 && Math.abs(s.mag - mag) < 0.7 && (!best || off < best.off)) best = { off, s };
      }
  if (!best) kept.push(i);
  else {
    const ly = best.s.pc >= 100000 ? 0 : best.s.pc * 3.26156;
    r[i + 3] = ly < 100 ? Math.round(ly * 10) / 10 : Math.round(ly);
    set++;
  }
}
// The second light of a close pair stands as far away as the first.
let pairs = 0;
const lone = new Set(kept);
for (const i of kept) {
  for (let j = Math.max(0, i - 24); j <= Math.min(r.length - 6, i + 24); j += 6) {
    if (lone.has(j)) continue;
    const da = (r[j] - r[i]) * Math.cos((r[i + 1] * Math.PI) / 180);
    if (Math.hypot(da, r[j + 1] - r[i + 1]) < 0.03) {
      r[i + 3] = r[j + 3];
      pairs++;
      break;
    }
  }
}
json.source = "Yale Bright Star Catalogue, 5th rev. ed. (Hoffleit & Warren 1991); star colors (B−V) via d3-celestial (Hipparcos); distances from the HYG database v4.1 (astronexus, CC BY-SA 4.0: Hipparcos, Gaia)";
writeFileSync(file, JSON.stringify(json));
console.log(`${set} distances set, ${pairs} second stars of pairs, ${kept.length - pairs} kept as they were`);
