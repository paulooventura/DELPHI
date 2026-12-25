/** The far spacecraft up close: simple solid models from their real proportions (dish, body, booms, power source). */
type V = [number, number, number];
type Part = { pts: V[]; fill?: string; line?: string; width?: number };

const circle = (r: number, z: number, n = 26, cx = 0, cy = 0): V[] => Array.from({ length: n }, (_, i) => [cx + r * Math.cos((i / n) * Math.PI * 2), cy + r * Math.sin((i / n) * Math.PI * 2), z]);
const prism = (n: number, r: number, z0: number, z1: number, fill: string, turn = 0): Part[] => {
  const at = (i: number, z: number): V => [r * Math.cos((i / n) * Math.PI * 2 + turn), r * Math.sin((i / n) * Math.PI * 2 + turn), z];
  const sides = Array.from({ length: n }, (_, i): Part => ({ pts: [at(i, z0), at(i + 1, z0), at(i + 1, z1), at(i, z1)], fill, line: "rgba(20, 16, 8, 0.6)" }));
  return [...sides, { pts: Array.from({ length: n }, (_, i) => at(i, z0)), fill, line: "rgba(20, 16, 8, 0.6)" }, { pts: Array.from({ length: n }, (_, i) => at(i, z1)), fill, line: "rgba(20, 16, 8, 0.6)" }];
};
const rod = (a: V, b: V, width: number, line: string): Part => ({ pts: [a, b], line, width });
/** A bowl of rings, white inside. */
const dish = (r: number, z: number, depth: number): Part[] => {
  const out: Part[] = [];
  for (let k = 0; k < 4; k++) {
    const [a, b] = [k / 4, (k + 1) / 4];
    const A = circle(r * Math.max(0.001, a), z + depth * a * a);
    const B = circle(r * b, z + depth * b * b);
    for (let i = 0; i < A.length; i++) {
      const j = (i + 1) % A.length;
      out.push({ pts: [A[i]!, A[j]!, B[j]!, B[i]!], fill: "#e9e6dc" });
    }
  }
  out.push({ pts: circle(r, z + depth, 40), line: "#ffffff", width: 0.02 });
  for (let i = 0; i < 3; i++) {
    const t = (i / 3) * Math.PI * 2;
    out.push(rod([r * 0.75 * Math.cos(t), r * 0.75 * Math.sin(t), z + depth * 0.55], [0, 0, z + depth * 1 + r * 0.55], 0.025, "#cfd4da"));
  }
  out.push({ pts: circle(r * 0.13, z + depth + r * 0.55, 12), fill: "#8d8a80" });
  return out;
};
const GOLD = "#c79a45";
const DARK = "#5b5f68";

const MODELS: Record<string, Part[]> = {
  voyager: [
    ...dish(1, 0.12, 0.3), ...prism(10, 0.48, -0.14, 0.12, DARK),
    rod([-0.45, 0, 0], [-3.4, 0.5, 0], 0.03, "#d9d5c6"), // magnetometer boom, 13 m
    rod([0.45, 0, 0], [1.35, -0.1, 0], 0.07, "#9a9ca3"), { pts: [[1.2, -0.25, -0.12], [1.6, -0.25, -0.12], [1.6, 0.12, 0.12], [1.2, 0.12, 0.12]], fill: GOLD, line: "#3a2c12" },
    rod([0, -0.45, 0], [0, -1.7, -0.1], 0.06, "#9a9ca3"), ...[-0.8, -1.15, -1.5].map((y): Part => rod([-0.0, y, -0.05], [0, y - 0.28, -0.07], 0.24, "#3b3d44")),
    rod([0.2, 0.42, -0.1], [2.1, 2.2, -0.2], 0.015, "#b9bcc4"), rod([-0.2, 0.42, -0.1], [-2.1, 2.2, -0.2], 0.015, "#b9bcc4"),
    { pts: circle(0.13, -0.15, 16, 0.2, 0.2), fill: "#f0c35a", line: "#6b4d10" }, // the Golden Record
  ],
  pioneer: [
    ...dish(1, 0.1, 0.34), ...prism(6, 0.42, -0.26, 0.1, GOLD), rod([0, 0.4, -0.1], [0, 4.2, -0.1], 0.025, "#d9d5c6"),
    ...[[-0.86, -0.5], [0.86, -0.5]].flatMap(([a, b]): Part[] => [rod([a! * 0.4, b! * 0.4, -0.1], [a! * 2, b! * 2, -0.1], 0.04, "#9a9ca3"), rod([a! * 1.85, b! * 1.85, -0.1], [a! * 2.3, b! * 2.3, -0.1], 0.24, "#3b3d44")]),
  ],
  newhorizons: [
    ...dish(0.95, 0.34, 0.2), ...prism(3, 1.05, -0.16, 0.26, GOLD, 0.4), rod([0.85, 0.35, 0.05], [2.1, 0.86, 0.05], 0.3, "#33353b"), ...[1.15, 1.45, 1.75].map((k): Part => rod([k * 0.92, k * 0.38 - 0.24, 0.05], [k * 0.92, k * 0.38 + 0.24, 0.05], 0.05, "#5a5d66")),
  ],
};
const modelFor = (id: string) => MODELS[id.startsWith("voyager") ? "voyager" : id.startsWith("pioneer") ? "pioneer" : "newhorizons"]!;

export function drawProbe(ctx: CanvasRenderingContext2D, id: string, x: number, y: number, s: number, eye: { yaw: number; pitch: number }, light: [number, number, number]): void {
  // turned a little so its dish faces inward, back toward home
  const [ca, sa] = [Math.cos(eye.yaw + 0.7), Math.sin(eye.yaw + 0.7)];
  const [cb, sb] = [Math.cos(eye.pitch + 0.45), Math.sin(eye.pitch + 0.45)];
  const turn = ([px, py, pz]: V): V => {
    const X = px * ca + pz * sa;
    const Z = -px * sa + pz * ca;
    return [X, py * cb - Z * sb, py * sb + Z * cb];
  };
  const parts = modelFor(id)
    .map(p => ({ ...p, at: p.pts.map(turn) }))
    .map(p => ({ ...p, z: p.at.reduce((n, q) => n + q[2], 0) / p.at.length }))
    .sort((a, b) => a.z - b.z);
  ctx.lineJoin = ctx.lineCap = "round";
  for (const p of parts) {
    ctx.beginPath();
    p.at.forEach((q, i) => (i ? ctx.lineTo(x + q[0] * s, y - q[1] * s) : ctx.moveTo(x + q[0] * s, y - q[1] * s)));
    if (p.fill) {
      ctx.closePath();
      const [a, b, c] = [p.at[0]!, p.at[1]!, p.at[Math.min(p.at.length - 1, Math.max(2, p.at.length >> 1))]!];
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const n = [u[1]! * v[2]! - u[2]! * v[1]!, u[2]! * v[0]! - u[0]! * v[2]!, u[0]! * v[1]! - u[1]! * v[0]!];
      const l = Math.hypot(n[0]!, n[1]!, n[2]!) || 1;
      const lit = Math.abs((n[0]! * light[0] + n[1]! * light[1] + n[2]! * light[2]) / l);
      ctx.fillStyle = p.fill;
      ctx.fill();
      ctx.fillStyle = `rgba(2, 4, 12, ${(0.72 * (1 - Math.min(1, 0.18 + lit * 0.95))).toFixed(3)})`;
      ctx.fill();
    }
    if (p.line) {
      ctx.strokeStyle = p.line;
      ctx.lineWidth = Math.max(0.7, (p.width ?? 0.008) * s);
      ctx.stroke();
    }
  }
}
