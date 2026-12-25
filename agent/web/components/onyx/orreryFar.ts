/**
 * The Orrery's far scene: the Milky Way with every star on its orbit, the Local Group, and the galaxies out past
 * Laniakea, all at true distance in light-years. Positions, sizes, types and tilts are measured; the stars inside a
 * galaxy are drawn from its type, since no one can map them one by one.
 */
import { DEEP_SKY_OBJECTS } from "../../lib/deepSkyCatalog";
import { CONSTELLATION_NAMES, type CatalogStar } from "../../lib/orreryCatalog";
import { GALAXY, andromedaDistanceLy, sunGalacticPosition, type Vec3 } from "../../lib/skyOrrery";
import {
  GALAXY_KIND, INNER_SKY_LY, LANIAKEA, armGlow, discStarAt, equatorialToGalactic, fromSunToday, galaxyAt, insideGalaxy, lyLabel, orbitSweep, spaceScale, turnYears,
  type ClusterMark, type DiscStar, type Galaxy,
} from "../../lib/universe";
import { sunGalacticAngle } from "../../lib/skyOrrery";
import { SUN_RADIUS_LY, starBody, starDepth, type StarBody } from "../../lib/starBody";
import type { OrbGl } from "./orbGl";

type Far = { list: Galaxy[]; clusters: ClusterMark[] } | null;
type P2 = { x: number; y: number; depth: number };
type Row = [string, string];

export type FarObject = {
  name: string;
  pos: Vec3;
  /** Half-width of view that shows it well, light-years. */
  frame: number;
  /** Half-width of view at its surface, light-years: only for stars, whose true size we can work out. */
  close?: number;
  /** How many times closer than filling the view you can still go. */
  deep?: number;
  near: boolean;
  group: boolean;
  card: () => { key: string; title: string; sub: string; rows: Row[] };
};

const times = (v: Vec3, k: number): Vec3 => ({ x: v.x * k, y: v.y * k, z: v.z * k });
const galaxyName = (g: Galaxy) => g.common || g.cat;

export function farObject(id: string, far: Far, stars: CatalogStar[], years: number): FarObject | null {
  if (id === "sun")
    return {
      name: "Sun", pos: sunGalacticPosition(years), frame: 9_000, near: true, group: true,
      card: () => ({ key: id, title: "Sun", sub: "Our star, with every planet", rows: [["From the centre", "26,000 ly"], ["Speed", "about 230 km/s"], ["One lap", "about 230 million years"], ["Laps so far", "about 20"]] }),
    };
  if (id === "core")
    return {
      name: "Milky Way", pos: { x: 0, y: 0, z: 0 }, frame: 62_000, near: true, group: true,
      card: () => ({ key: id, title: "Milky Way", sub: "Our galaxy · barred spiral", rows: [["Across", "about 100,000 ly"], ["Stars", "100 to 400 billion"], ["At its heart", "Sagittarius A*, a black hole of 4 million Suns"], ["From the Sun", "26,000 ly to the centre"]] }),
    };
  const kind = id[0];
  const i = Number(id.slice(2));
  if (kind === "s") {
    const s = stars[i];
    if (!s || !(s.distLy > 0)) return null;
    const name = s.name || `A star in ${CONSTELLATION_NAMES[s.con] ?? s.con}`;
    const b = starBody(s.vmag, s.distLy, s.bv);
    const n = (v: number) => (v >= 100 ? Math.round(v).toLocaleString("en-US") : v >= 10 ? v.toFixed(0) : v.toFixed(1));
    const known: Row[] = s.bv === null ? [] : [["Surface", `about ${(Math.round(b.tempK / 100) * 100).toLocaleString("en-US")} K (the Sun: 5,800 K)`], ["Size", `about ${n(b.radius)} Suns across`], ["Gives off", `about ${n(b.lum)} times the Sun's light`], ["Surface boils in", b.boil > 0.2 ? `cells about ${lengthWords((b.radius * 695_700) / b.grain)} across` : "hardly at all: too hot"]];
    return {
      name, pos: insideGalaxy(equatorialToGalactic(s.raDeg / 15, s.decDeg), s.distLy, years), frame: Math.max(400, s.distLy * 1.6), close: b.radiusLy * 2.4, deep: starDepth(b), near: true, group: true,
      card: () => ({ key: id, title: name, sub: s.bv === null ? "Star in our galaxy" : b.kind, rows: [["Distance", lyLabel(s.distLy)], ["Light left it", `${Math.round(s.distLy).toLocaleString("en-US")} years ago`], ...known, ["Brightness", `mag ${s.vmag.toFixed(2)}`], ["Constellation", CONSTELLATION_NAMES[s.con] ?? s.con]] }),
    };
  }
  if (kind === "d") {
    const d = DEEP_SKY_OBJECTS[i];
    const ly = d && INNER_SKY_LY[d.id];
    if (!d || !ly) return null;
    return {
      name: d.name, pos: insideGalaxy(equatorialToGalactic(d.ra, d.dec), ly, years), frame: Math.max(1500, ly * 0.9), near: true, group: true,
      card: () => ({ key: id, title: d.name, sub: d.kind === "nebula" ? "Nebula in our galaxy" : "Star cluster in our galaxy", rows: [["Known as", d.subtitle ?? "—"], ["Distance", `about ${lyLabel(ly)}`], ["Light left it", `about ${ly.toLocaleString("en-US")} years ago`], ["Brightness", `mag ${d.mag.toFixed(1)}`]] }),
    };
  }
  if (!far) return null;
  if (kind === "c") {
    const c = far.clusters[i];
    if (!c) return null;
    const big = /Supercluster/.test(c.name);
    return {
      name: c.name, pos: fromSunToday(times(c.p, spaceScale(years))), frame: big ? 60e6 : 9e6, near: false, group: false,
      card: () => ({
        key: id, title: c.name, sub: big ? "Supercluster, beyond Laniakea" : "Cluster of galaxies",
        rows: [["Distance", `about ${lyLabel(c.dist * spaceScale(years))}`], ["Light left it", `about ${lyLabel(c.dist).replace(" ly", "")} years ago`], ...(big ? ([["Note", "Laniakea itself may be flowing toward it"]] as Row[]) : [])],
      }),
    };
  }
  const g = far.list[i];
  if (!g) return null;
  const at = galaxyAt(g, years);
  return {
    name: galaxyName(g), pos: at, frame: g.size * 0.75, near: false, group: g.home === 1,
    card: () => {
      const m31 = g.cat === "M31";
      const d = m31 ? andromedaDistanceLy(years) : g.home === 1 ? g.dist : g.dist * spaceScale(years);
      const rows: Row[] = [
        ["Catalog", g.cat], ["Distance", lyLabel(d)], ["Light left it", `${lyLabel(g.dist).replace(" ly", "")} years ago`], ["Across", `about ${lyLabel(Math.round(g.size / 1000) * 1000)}`],
        ["Belongs to", g.home === 1 ? "the Local Group, with us" : g.home === 2 ? "Laniakea, with us" : "beyond Laniakea"],
      ];
      if (g.kind === "s" || g.kind === "b") rows.push(["Turns once in", `about ${Math.round(turnYears(g.size) / 1e6)} million years (typical)`]);
      if (m31) rows.push(["Coming closer at", "110 km/s"], ["May meet the Milky Way", "in several billion years"]);
      else if (g.home !== 1) rows.push(["Space carries it away", `about ${Math.round((g.dist / 3.26156e6) * 70).toLocaleString("en-US")} km/s`]);
      return { key: id, title: galaxyName(g), sub: GALAXY_KIND[g.kind], rows };
    },
  };
}

/** Where the far view looks: the chosen object, or the level's own middle. */
export function farCentre(focus: string | null, level: string, far: Far, stars: CatalogStar[], years: number): Vec3 {
  const o = focus ? farObject(focus, far, stars, years) : null;
  if (o) return o.pos;
  if (level === "laniakea") return times(LANIAKEA.centre, spaceScale(years) * 0.92);
  if (level === "group") {
    const m31 = far?.list.find(g => g.cat === "M31");
    return m31 ? times(galaxyAt(m31, years), 0.5) : { x: 0, y: 0, z: 0 };
  }
  return { x: 0, y: 0, z: 0 };
}

type Scene = {
  ctx: CanvasRenderingContext2D;
  w: number;
  h: number;
  dpr: number;
  alpha: number;
  years: number;
  project: (p: Vec3) => P2 | null;
  F: number;
  target: Vec3;
  /** Half-width of the view, light-years. */
  frame: number;
  focus: string | null;
  far: Far;
  stars: CatalogStar[];
  milkyStars: DiscStar[];
  otherStars: DiscStar[];
  /** Real time while playing (0 when paused): moves the light along the streams. */
  clockMs: number;
  orb: () => OrbGl | null;
  /** The viewer's swing around what it looks at, and height above it. */
  turn: number;
  tilt: number;
  /** Told how big the chosen star is on the glass, in dots. */
  seen: (r: number) => void;
  font: string;
  begin: () => void;
  label: (text: string, x: number, y: number, a: number, color?: string) => boolean;
  hit: (id: string, x: number, y: number, r: number) => void;
  probe: (id: string, x: number, y: number) => void;
};

const TINT: Record<string, [string, string]> = {
  s: ["214, 222, 255", "255, 226, 190"], b: ["206, 218, 255", "255, 222, 184"], l: ["255, 232, 206", "255, 220, 186"], e: ["255, 226, 192", "255, 214, 170"], i: ["190, 224, 255", "214, 236, 255"],
};

/* A small glowing picture per kind, laid into each galaxy's own plane, for all but the closest one. */
const sprites = new Map<string, HTMLCanvasElement>();
function sprite(kind: string, stars: DiscStar[]): HTMLCanvasElement {
  let c = sprites.get(kind);
  if (c) return c;
  c = document.createElement("canvas");
  c.width = c.height = 160;
  const x = c.getContext("2d")!;
  const [outer, inner] = TINT[kind]!;
  const g = x.createRadialGradient(80, 80, 0, 80, 80, 80);
  const soft = kind === "e" || kind === "l";
  g.addColorStop(0, `rgba(${inner}, 0.95)`);
  g.addColorStop(soft ? 0.25 : 0.12, `rgba(${inner}, ${soft ? 0.5 : 0.45})`);
  g.addColorStop(0.55, `rgba(${outer}, ${soft ? 0.14 : 0.13})`);
  g.addColorStop(1, `rgba(${outer}, 0)`);
  x.fillStyle = g;
  x.fillRect(0, 0, 160, 160);
  if (kind === "s" || kind === "b")
    for (const s of stars) {
      if (s.bulge) continue;
      x.fillStyle = `rgba(${outer}, ${(s.a * 0.75 * armGlow(s.r, s.th, 0, 0.5, 2)).toFixed(3)})`;
      x.fillRect(80 + s.r * 156 * Math.cos(s.th), 80 + s.r * 156 * Math.sin(s.th), 1.6, 1.6);
    }
  sprites.set(kind, c);
  return c;
}

export function drawFarScene(o: Scene): void {
  const { ctx, w, h, dpr, alpha, years, project, F, frame, far } = o;
  const k = spaceScale(years);
  ctx.font = o.font;
  ctx.textAlign = "center";
  o.begin();
  const onScreen = (p: P2, pad = 0) => p.x > -pad && p.x < w + pad && p.y > -pad && p.y < h + pad;
  const labels: Array<{ id: string; text: string; x: number; y: number; a: number; rank: number; r: number }> = [];

  /* Laniakea: its rounded bounds, and streams of light running the way its galaxies flow. */
  if (frame > 3e7) {
    const show = Math.min(1, (frame - 3e7) / 8e7) * alpha;
    const c = fromSunToday(times(LANIAKEA.centre, k));
    const end = fromSunToday(times(LANIAKEA.attractor, k));
    const pc = project(c);
    if (pc) {
      const r = (F * LANIAKEA.radius * k) / Math.sqrt(Math.max(1, pc.depth * pc.depth - (LANIAKEA.radius * k) ** 2));
      if (Number.isFinite(r) && r < w * 6) {
        const g = ctx.createRadialGradient(pc.x, pc.y, r * 0.2, pc.x, pc.y, r);
        g.addColorStop(0, `rgba(255, 196, 110, ${(0.1 * show).toFixed(3)})`);
        g.addColorStop(0.85, `rgba(255, 176, 90, ${(0.045 * show).toFixed(3)})`);
        g.addColorStop(1, "rgba(255, 176, 90, 0)");
        ctx.globalAlpha = 1;
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(pc.x, pc.y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = `rgba(255, 206, 130, ${(0.4 * show).toFixed(3)})`;
        ctx.lineWidth = dpr;
        ctx.setLineDash([3 * dpr, 6 * dpr]);
        ctx.stroke();
        ctx.setLineDash([]);
        labels.push({ id: "", text: "Laniakea · about 520 million ly across", x: pc.x, y: Math.max(110 * dpr, pc.y - r - 8 * dpr), a: 0.95 * show, rank: 1e9, r: 0 });
      }
    }
    const e2 = project(end);
    ctx.lineCap = "round";
    ctx.lineWidth = 1.1 * dpr;
    ctx.setLineDash([10 * dpr, 16 * dpr]);
    ctx.lineDashOffset = -(o.clockMs / 45) * dpr;
    for (let i = 0; i < 54 && e2; i++) {
      // even points on a sphere, at different depths
      const z = 1 - (2 * (i + 0.5)) / 54;
      const t = i * 2.399963;
      const q = Math.sqrt(1 - z * z);
      const d = LANIAKEA.radius * k * (0.55 + 0.4 * ((i * 7) % 10) / 10);
      const a = { x: c.x + q * Math.cos(t) * d, y: c.y + q * Math.sin(t) * d, z: c.z + z * d };
      const mid = { x: (a.x + end.x) / 2 + (c.x - end.x) * 0.35, y: (a.y + end.y) / 2 + (c.y - end.y) * 0.35, z: (a.z + end.z) / 2 + (c.z - end.z) * 0.35 };
      const p0 = project(a);
      const p1 = project(mid);
      if (!p0 || !p1) continue;
      ctx.strokeStyle = `rgba(255, 214, 150, ${(0.2 * show).toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.quadraticCurveTo(p1.x, p1.y, e2.x, e2.y);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    if (e2) labels.push({ id: "", text: "Great Attractor", x: e2.x, y: e2.y + 14 * dpr, a: 0.8 * show, rank: 9e8, r: 0 });
  }

  /* Every catalogued galaxy. */
  const atGalaxy = o.focus?.startsWith("g:") ?? false;
  if (far && (frame > 90_000 || atGalaxy)) {
    const wide = atGalaxy ? 1 : Math.min(1, (frame - 90_000) / 500_000);
    const buckets: Record<string, number[]> = {};
    far.list.forEach((g, i) => {
      if (frame < 2.2e6 && g.home !== 1 && `g:${i}` !== o.focus && g.dist * k > frame * 60) return;
      const at = galaxyAt(g, years, k);
      const p = project(at);
      if (!p) return;
      // Our own neighbours are drawn a little larger than life when tiny, so the Local Group can be seen.
      const r = Math.max((F * g.size * 0.5) / p.depth, g.home === 1 && frame > 400_000 && frame < 2e7 ? Math.min(9, 3 + g.size / 25_000) * dpr : 0);
      if (!onScreen(p, r + 20)) return;
      if (g.cat === "M31") o.probe("g:M31", p.x, p.y);
      if (r > 2.6 * dpr) {
        const turning = g.kind === "s" || g.kind === "b" ? (-Math.PI * 2 * years) / turnYears(g.size) : 0;
        if (r > 95 * dpr) closeGalaxy(o, g, at, r, turning);
        else {
          const half = (r * p.depth) / F;
          const q = g.kind === "e" ? null : project({ x: at.x + g.e1.x * half, y: at.y + g.e1.y * half, z: at.z + g.e1.z * half });
          const s = q && project({ x: at.x + g.e2.x * half, y: at.y + g.e2.y * half, z: at.z + g.e2.z * half });
          ctx.save();
          ctx.globalAlpha = alpha * wide;
          if (q && s) ctx.transform((q.x - p.x) / 80, (q.y - p.y) / 80, (s.x - p.x) / 80, (s.y - p.y) / 80, p.x, p.y);
          else ctx.transform(r / 80, 0, 0, r / 80, p.x, p.y);
          ctx.rotate(turning);
          ctx.drawImage(sprite(g.kind, o.otherStars), -80, -80);
          ctx.restore();
        }
      } else {
        const big = Math.min(2, Math.floor(r / dpr + (g.size > 120_000 ? 0.6 : 0)));
        const key = `${g.home}${big}`;
        (buckets[key] ??= []).push(p.x, p.y);
      }
      if ((g.common || g.home === 1 || `g:${i}` === o.focus) && (r > 1.2 * dpr || g.size > 90_000 || `g:${i}` === o.focus) && frame < 1.2e8) {
        const rank = `g:${i}` === o.focus ? 8e8 : g.cat === "M31" ? 7e8 : (r / dpr) * 1000 + g.size / 1000;
        labels.push({ id: `g:${i}`, text: galaxyName(g), x: p.x, y: p.y + r + 13 * dpr, a: 0.85 * wide, rank, r });
      }
      if (r > 1.1 * dpr || frame > 3e6) o.hit(`g:${i}`, p.x, p.y, Math.min(60 * dpr, Math.max(r * 0.6, 3 * dpr)));
    });
    for (const [key, pts] of Object.entries(buckets)) {
      const size = (1 + Number(key[1]) * 0.7) * dpr;
      ctx.fillStyle = key[0] === "2" ? "#ffd9a0" : key[0] === "1" ? "#ffffff" : "#a9b6ff";
      ctx.globalAlpha = alpha * wide * (key[0] === "0" ? 0.55 : 0.8);
      for (let n = 0; n < pts.length; n += 2) ctx.fillRect(pts[n]! - size / 2, pts[n + 1]! - size / 2, size, size);
    }
    far.clusters.forEach((c, i) => {
      if (frame < 6e6 || frame > 2e9) return;
      const p = project(fromSunToday(times(c.p, k)));
      if (!p || !onScreen(p)) return;
      const r = Math.max(5 * dpr, (F * 5e6) / p.depth);
      ctx.globalAlpha = alpha * 0.55;
      ctx.strokeStyle = "rgba(127, 231, 176, 0.9)";
      ctx.lineWidth = dpr;
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.min(r, 60 * dpr), 0, Math.PI * 2);
      ctx.stroke();
      o.hit(`c:${i}`, p.x, p.y, 13 * dpr);
      labels.push({ id: `c:${i}`, text: c.name, x: p.x, y: p.y - Math.min(r, 60 * dpr) - 6 * dpr, a: 0.9, rank: 5e8 + (/Super|Virgo|Coma|Perseus/.test(c.name) ? 1e6 : 0) - i, r });
    });
  }

  /* The Milky Way. */
  const core = project({ x: 0, y: 0, z: 0 });
  if (core) {
    const R = (F * GALAXY.discRadiusLy) / core.depth;
    if (R > 5 * dpr && onScreen(core, R)) {
      const rr = R * 0.2;
      const g = ctx.createRadialGradient(core.x, core.y, 0, core.x, core.y, Math.max(2, rr));
      g.addColorStop(0, "rgba(255, 236, 210, 0.6)");
      g.addColorStop(1, "rgba(255, 210, 170, 0)");
      ctx.globalAlpha = alpha;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(core.x, core.y, Math.max(2, rr), 0, Math.PI * 2);
      ctx.fill();
      const step = R < 40 * dpr ? 4 : R < 90 * dpr ? 2 : 1;
      for (let i = 0; i < o.milkyStars.length; i += step) {
        const s = o.milkyStars[i]!;
        const p = project(discStarAt(s, years));
        if (!p) continue;
        const a = s.a * (s.bulge ? 0.7 : armGlow(s.r, s.th + orbitSweep(s.r, years), years));
        ctx.globalAlpha = alpha * Math.min(1, a * 1.05);
        ctx.fillStyle = s.bulge ? "#ffe3bf" : s.warm > 0.86 ? "#ffb9c6" : s.warm > 0.4 ? "#d8dcff" : "#bcd2ff";
        const size = Math.max(0.8, Math.min(2.6, (F / p.depth) * 300)) * dpr;
        ctx.fillRect(p.x, p.y, size, size);
      }
    }
    ctx.globalAlpha = alpha;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(core.x, core.y, 1.8 * dpr, 0, Math.PI * 2);
    ctx.fill();
    o.hit("core", core.x, core.y, Math.max(8 * dpr, Math.min(R * 0.25, 40 * dpr)));
    if (frame < 400_000) labels.push({ id: "core", text: "Sagittarius A* · the black hole at the centre", x: core.x, y: core.y + 18 * dpr, a: 0.85, rank: 6e8, r: 0 });
    else labels.push({ id: "core", text: "Milky Way · you are here", x: core.x, y: core.y + Math.max(R, 4 * dpr) + 13 * dpr, a: 1, rank: 9.5e8, r: 0 });
  }

  if (frame < 2600 && o.stars.length) neighbours(o, onScreen, labels);

  if (frame < 400_000) {
    const fade = Math.min(1, (400_000 - frame) / 200_000);
    const at = sunGalacticPosition(years);
    // the path behind and the lap ahead
    if (frame > 300) {
    ctx.strokeStyle = "rgba(255, 214, 140, 0.35)";
    ctx.lineWidth = 0.9 * dpr;
    ctx.setLineDash([3 * dpr, 5 * dpr]);
    ctx.globalAlpha = alpha * fade;
    ctx.beginPath();
    let pen = false;
    for (let i = 0; i <= 96; i++) {
      const p = project({ x: GALAXY.sunRadiusLy * Math.cos((i / 48) * Math.PI), y: GALAXY.sunRadiusLy * Math.sin((i / 48) * Math.PI), z: 0 });
      if (!p) pen = false;
      else if (pen) ctx.lineTo(p.x, p.y);
      else {
        ctx.moveTo(p.x, p.y);
        pen = true;
      }
    }
    ctx.stroke();
    ctx.setLineDash([]);
    }
    if (frame < 60_000) {
      // named stars and the great nebulae, once you are close enough to tell them apart
      const many = Math.min(1, (60_000 - frame) / 30_000);
      DEEP_SKY_OBJECTS.forEach((d, i) => {
        const ly = INNER_SKY_LY[d.id];
        if (!ly || frame < 1 || (frame > 22_000 && ly < 6000)) return;
        const p = project(insideGalaxy(equatorialToGalactic(d.ra, d.dec), ly, years));
        if (!p || !onScreen(p)) return;
        ctx.globalAlpha = alpha * many * 0.9;
        ctx.fillStyle = d.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 2.6 * dpr, 0, Math.PI * 2);
        ctx.fill();
        o.hit(`d:${i}`, p.x, p.y, 7 * dpr);
        labels.push({ id: `d:${i}`, text: d.name, x: p.x, y: p.y - 7 * dpr, a: 0.75 * many, rank: `d:${i}` === o.focus ? 8e8 : 1e5 - i, r: 0 });
      });
      if (frame >= 2600 && (frame < 14_000 || o.focus?.startsWith("s:")))
        o.stars.forEach((s, i) => {
          if (!s.name || (s.vmag > 2 && `s:${i}` !== o.focus) || !(s.distLy > frame * 0.02 || `s:${i}` === o.focus)) return;
          const p = project(insideGalaxy(equatorialToGalactic(s.raDeg / 15, s.decDeg), s.distLy, years));
          if (!p || !onScreen(p)) return;
          ctx.globalAlpha = alpha * 0.9;
          ctx.fillStyle = "#e8ecff";
          ctx.fillRect(p.x - dpr, p.y - dpr, 2.2 * dpr, 2.2 * dpr);
          o.hit(`s:${i}`, p.x, p.y, 5 * dpr);
          labels.push({ id: `s:${i}`, text: s.name, x: p.x, y: p.y - 6 * dpr, a: 0.65, rank: `s:${i}` === o.focus ? 8e8 : 5e4 - s.vmag * 1000, r: 0 });
        });
    }
    const sun = project(at);
    if (sun && (frame > 0.5 || o.focus === "sun")) {
      ctx.globalAlpha = alpha * fade;
      ctx.fillStyle = "#ffd98a";
      ctx.beginPath();
      ctx.arc(sun.x, sun.y, 3.2 * dpr, 0, Math.PI * 2);
      ctx.fill();
      o.hit("sun", sun.x, sun.y, 9 * dpr);
      labels.push({ id: "sun", text: "Sun + every planet · 26,000 ly out", x: sun.x, y: sun.y - 10 * dpr, a: 0.9 * fade, rank: 9e8, r: 0 });
    }
  }

  ctx.globalAlpha = alpha;
  labels.sort((a, b) => b.rank - a.rank);
  let shown = 0;
  for (const l of labels) {
    if (shown >= 22) break;
    if (l.x < 0 || l.x > w || l.y < 0 || l.y > h) continue;
    if (o.label(l.text, l.x, l.y, l.a, l.id === o.focus ? "255, 230, 180" : undefined)) shown++;
  }
}

const lengthWords = (km: number) => (km >= 2e6 ? `${(km / 1e6).toFixed(0)} million km` : km >= 1000 ? `${(Math.round(km / 100) * 100).toLocaleString("en-US")} km` : `${Math.round(km / 10) * 10} km`);

type Near = { at: Float64Array; abs: Float32Array; tint: string[]; body: StarBody[] };
const nearCache = new WeakMap<CatalogStar[], Near>();
function nearStars(stars: CatalogStar[]): Near {
  let n = nearCache.get(stars);
  if (n) return n;
  n = { at: new Float64Array(stars.length * 3), abs: new Float32Array(stars.length), tint: [], body: [] };
  stars.forEach((s, i) => {
    const d = equatorialToGalactic(s.raDeg / 15, s.decDeg);
    n!.at.set([d.x * s.distLy, d.y * s.distLy, d.z * s.distLy], i * 3);
    n!.abs[i] = s.distLy > 0 ? s.vmag - 5 * Math.log10(s.distLy / 32.6156) : 99;
    const b = starBody(s.vmag, s.distLy || 100, s.bv);
    n!.body.push(b);
    // lifted toward white, the way the eye sees starlight
    n!.tint.push(b.color.map(c => Math.round(c * 0.72 + 255 * 0.28)).join(", "));
  });
  nearCache.set(stars, n);
  return n;
}

/** Flying among the real stars: each where it truly is, as bright as it would look from here, and the chosen one up close. */
function neighbours(o: Scene, onScreen: (p: P2, pad?: number) => boolean, labels: Array<{ id: string; text: string; x: number; y: number; a: number; rank: number; r: number }>): void {
  const { ctx, w, h, dpr, alpha, years, project, F, frame } = o;
  const near = nearStars(o.stars);
  const turn = sunGalacticAngle(years) - Math.PI;
  const c = Math.cos(turn);
  const s = Math.sin(turn);
  const chosen = o.focus?.startsWith("s:") ? Number(o.focus.slice(2)) : -1;
  const show = alpha * Math.min(1, (2600 - frame) / 900);
  for (let i = 0; i < o.stars.length; i++) {
    const star = o.stars[i]!;
    if (!(star.distLy > 0) || star.distLy >= 3000 || i === chosen) continue;
    const x = near.at[i * 3]! - GALAXY.sunRadiusLy;
    const y = near.at[i * 3 + 1]!;
    const p = project({ x: x * c - y * s, y: x * s + y * c, z: near.at[i * 3 + 2]! });
    if (!p || p.x < 0 || p.x > w || p.y < 0 || p.y > h) continue;
    const mag = near.abs[i]! + 5 * Math.log10(Math.max(0.01, p.depth) / 32.6156);
    if (mag > 7.5) continue;
    const size = Math.max(0.8, Math.min(4.2, (7 - mag) * 0.42)) * dpr;
    ctx.globalAlpha = show * Math.max(0.2, Math.min(1, (8 - mag) / 6));
    ctx.fillStyle = `rgb(${near.tint[i]})`;
    if (size > 2 * dpr) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, size / 2, 0, Math.PI * 2);
      ctx.fill();
    } else ctx.fillRect(p.x - size / 2, p.y - size / 2, size, size);
    if (star.name && star.vmag < 3 && frame > 0.5) {
      o.hit(`s:${i}`, p.x, p.y, 7 * dpr);
      labels.push({ id: `s:${i}`, text: star.name, x: p.x, y: p.y - 7 * dpr, a: 0.7, rank: 5e4 - mag * 1000, r: 0 });
    }
  }
  const star = o.stars[chosen];
  if (!star) return;
  const p = project(insideGalaxy(equatorialToGalactic(star.raDeg / 15, star.decDeg), star.distLy, years));
  if (!p || !onScreen(p, w)) return;
  const b = near.body[chosen]!;
  const r = (F * b.radiusLy) / p.depth;
  const orb = r > 5 * dpr ? o.orb() : null;
  o.seen(r);
  ctx.globalAlpha = alpha;
  const [cr, cg, cb] = b.color;
  if (orb) {
    // Big stars turn slowly and boil in few huge cells; small ones are finer. Cool stars carry spots.
    const spots = b.tempK < 7000 ? Math.min(1, 0.55 + b.radius / 900) : 0.12;
    orb.paint(ctx, { kind: "star", color: [cr / 255, cg / 255, cb / 255], color2: [1, 1, 1], detail: spots, light: [0, 0, 1], turn: o.turn - Math.PI / 2, tilt: o.tilt, rate: b.radius > 20 ? 0.004 : 0.016, grain: b.grain, boil: b.boil, seed: chosen % 61, timeS: performance.now() / 1000 }, p.x, p.y, r);
    // the Sun beside it, at the same scale
    const sunR = (F * SUN_RADIUS_LY) / p.depth;
    if (sunR > 1.5 * dpr || b.radius > 3) {
      const sx = w * 0.14;
      const sy = Math.min(h * 0.74, p.y + r + 40 * dpr);
      if (sunR < w * 0.12) {
        ctx.fillStyle = "#ffe9bf";
        ctx.beginPath();
        ctx.arc(sx, sy, Math.max(0.9 * dpr, sunR), 0, Math.PI * 2);
        ctx.fill();
        labels.push({ id: "", text: "our Sun, same scale", x: sx + 18 * dpr, y: sy + Math.max(sunR, 2) + 14 * dpr, a: 0.85, rank: 9e8, r: 0 });
      }
    }
  } else {
    const glow = Math.max(9, Math.min(26, 30 - (near.abs[chosen]! + 5 * Math.log10(Math.max(0.001, p.depth) / 32.6156)))) * dpr;
    const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, glow);
    g.addColorStop(0, "rgba(255, 255, 255, 1)");
    g.addColorStop(0.16, `rgba(${near.tint[chosen]}, 0.75)`);
    g.addColorStop(1, `rgba(${cr}, ${cg}, ${cb}, 0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, p.y, Math.max(glow, r * 1.6), 0, Math.PI * 2);
    ctx.fill();
  }
  o.hit(`s:${chosen}`, p.x, p.y, Math.max(9 * dpr, Math.min(r, w * 0.4)));
  if (frame > 0.01) labels.push({ id: `s:${chosen}`, text: star.name || "this star", x: p.x, y: p.y - 16 * dpr, a: 0.95, rank: 9.6e8, r: 0 });
}

/** A galaxy near enough to fill the view: its own stars, turning in its own plane at the speed you chose. */
function closeGalaxy(o: Scene, g: Galaxy, at: Vec3, r: number, turning: number): void {
  const { ctx, dpr, alpha, project, F } = o;
  const [outer, inner] = TINT[g.kind]!;
  const c = project(at);
  if (!c) return;
  const n = { x: g.e1.y * g.e2.z - g.e1.z * g.e2.y, y: g.e1.z * g.e2.x - g.e1.x * g.e2.z, z: g.e1.x * g.e2.y - g.e1.y * g.e2.x };
  const round = g.kind === "e";
  const glow = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, r * (round ? 0.75 : 0.3));
  glow.addColorStop(0, `rgba(${inner}, 0.7)`);
  glow.addColorStop(1, `rgba(${inner}, 0)`);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(c.x, c.y, r * (round ? 0.75 : 0.3), 0, Math.PI * 2);
  ctx.fill();
  const arms = g.kind === "s" || g.kind === "b" ? 2 : 0;
  for (const s of o.otherStars) {
    const rr = s.r * g.size * (round ? 0.8 : 1);
    // outer stars take longer to go round than inner ones
    const th = s.th + turning * (0.25 / Math.max(0.06, s.r));
    let u = rr * Math.cos(th);
    let v = rr * Math.sin(th);
    let z = s.z * g.size;
    if (round) {
      const t = (s.warm * 2 - 1) * 1.45;
      z = rr * Math.sin(t);
      u *= Math.cos(t);
      v *= Math.cos(t);
    } else if (g.kind === "i") {
      u += (s.warm - 0.5) * g.size * 0.35;
      v += (s.a - 0.65) * g.size * 0.45;
    }
    const p = project({ x: at.x + g.e1.x * u + g.e2.x * v + n.x * z, y: at.y + g.e1.y * u + g.e2.y * v + n.y * z, z: at.z + g.e1.z * u + g.e2.z * v + n.z * z });
    if (!p) continue;
    const b = arms && !s.bulge ? armGlow(s.r, s.th + turning * (0.25 / Math.max(0.06, s.r)) - turning, 0, 0.5, arms) : 0.7;
    ctx.globalAlpha = alpha * Math.min(1, s.a * b * 1.1);
    ctx.fillStyle = s.bulge || round ? `rgb(${inner})` : s.warm > 0.88 ? "#ffb9c6" : `rgb(${outer})`;
    const size = Math.max(0.9, Math.min(2.6, (F / p.depth) * g.size * 0.004)) * dpr;
    ctx.fillRect(p.x, p.y, size, size);
  }
}
