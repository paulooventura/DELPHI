/** The Orrery past Laniakea: superclusters, the galaxy highways that join them, and the edge of what can be seen. */
import { OBSERVABLE_LY, SUPERCLUSTERS, along, deepWeb, nearWeb, type Highway } from "../../lib/cosmicWeb";
import type { Vec3 } from "../../lib/skyOrrery";
import { fromSunToday } from "../../lib/universe";

type P2 = { x: number; y: number; depth: number };
type Label = { id: string; text: string; x: number; y: number; a: number; rank: number; r: number };
type View = {
  ctx: CanvasRenderingContext2D;
  dpr: number;
  alpha: number;
  F: number;
  frame: number;
  clockMs: number;
  focus: string | null;
  project: (p: Vec3) => P2 | null;
  hit: (id: string, x: number, y: number, r: number) => void;
};

const ramp = (v: number, from: number, to: number) => Math.max(0, Math.min(1, (v - from) / (to - from)));

function roads(o: View, list: Highway[], k: number, show: number, tint: string, flow: boolean): void {
  const { ctx, dpr, project } = o;
  const place = (p: Vec3) => project(fromSunToday({ x: p.x * k, y: p.y * k, z: p.z * k }));
  ctx.lineCap = "round";
  for (const h of list) {
    const a = place(h.a);
    const m = place(h.bend);
    const b = place(h.b);
    if (!a || !m || !b) continue;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.quadraticCurveTo(m.x, m.y, b.x, b.y);
    ctx.globalAlpha = o.alpha * show;
    ctx.strokeStyle = `rgba(${tint}, ${flow ? 0.1 : 0.32})`;
    ctx.lineWidth = (flow ? 5 : 1) * dpr;
    ctx.stroke();
    if (!flow) continue;
    ctx.strokeStyle = `rgba(${tint}, 0.32)`;
    ctx.lineWidth = 0.9 * dpr;
    ctx.stroke();
    // galaxies on the move: matter drains from the middle of a thread toward the superclusters at both ends
    ctx.fillStyle = "#fff0d2";
    const n = Math.max(3, Math.min(9, Math.round(h.length / 35e6)));
    for (let i = 0; i < n; i++) {
      const t = (i / n + o.clockMs / 26_000) % 1;
      ctx.globalAlpha = o.alpha * show * 0.85 * Math.sin(Math.PI * t);
      for (const at of [0.5 + t / 2, 0.5 - t / 2]) {
        const p = place(along(h, at));
        if (p) ctx.fillRect(p.x - 0.7 * dpr, p.y - 0.7 * dpr, 1.4 * dpr, 1.4 * dpr);
      }
    }
  }
}

export function drawCosmicWeb(o: View, labels: Label[], k: number): void {
  const { ctx, dpr, frame, project, F } = o;
  const near = ramp(frame, 3.6e8, 7e8) * (1 - ramp(frame, 5e9, 1.4e10));
  const far = ramp(frame, 2.5e9, 9e9);
  if (far > 0) {
    roads(o, deepWeb(), k, far, "176, 190, 255", false);
    const c = project({ x: 0, y: 0, z: 0 });
    const R = OBSERVABLE_LY * k;
    if (c && c.depth > R * 1.01) {
      const r = (F * R) / Math.sqrt(c.depth * c.depth - R * R);
      const g = ctx.createRadialGradient(c.x, c.y, r * 0.86, c.x, c.y, r);
      g.addColorStop(0, "rgba(255, 170, 110, 0)");
      g.addColorStop(1, "rgba(255, 170, 110, 0.2)");
      ctx.globalAlpha = o.alpha * far;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(c.x, c.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(255, 206, 150, 0.6)";
      ctx.lineWidth = dpr;
      ctx.stroke();
      labels.push({ id: "", text: "The edge of what we can see · 46.5 billion ly", x: c.x, y: Math.max(110 * dpr, c.y - r - 8 * dpr), a: far, rank: 2e9, r: 0 });
    }
  }
  if (near > 0) {
    roads(o, nearWeb(), k, near, "255, 200, 128", true);
    SUPERCLUSTERS.forEach((s, i) => {
      const p = project(fromSunToday({ x: s.p.x * k, y: s.p.y * k, z: s.p.z * k }));
      if (!p) return;
      const id = `w:${i}`;
      const r = Math.max(4 * dpr, Math.min(30 * dpr, (F * 45e6) / p.depth));
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
      g.addColorStop(0, "rgba(255, 238, 205, 0.85)");
      g.addColorStop(0.3, "rgba(255, 196, 120, 0.35)");
      g.addColorStop(1, "rgba(255, 176, 90, 0)");
      ctx.globalAlpha = o.alpha * near;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
      if (near < 0.4) return;
      o.hit(id, p.x, p.y, Math.max(10 * dpr, r * 0.6));
      if ((s.named && frame < 3e9) || o.focus === id) labels.push({ id, text: s.name.replace(" Supercluster", ""), x: p.x, y: p.y + r * 0.6 + 12 * dpr, a: 0.85 * near, rank: o.focus === id ? 8e8 : 6e8 - i, r });
    });
  }
}
