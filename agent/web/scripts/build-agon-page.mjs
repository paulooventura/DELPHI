// /agon is portal.html with its own title, description and share card, so a shared Agon link says Agon.
// Runs before dev and build (package.json). The output, public/agon.html, is not committed.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const pub = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "public");
const TITLE = "Agon: find the people who make events happen";
const DESC = "Clients, venues, promoters, backers and crew, in one place. Enroll free, for any event from a corner bar to the world stage.";
const URL_ = "https://delphi.pauloventura.org/agon";
const IMG = "https://delphi.pauloventura.org/agon-og.jpg?v=2026-12-23a";

const swaps = [
  ["<title>Pneuma Mundi</title>", `<title>${TITLE}</title>\n<link rel="canonical" href="${URL_}">`],
  ['<meta name="description" content="Know Thyself">', `<meta name="description" content="${DESC}">`],
  ['<meta property="og:site_name" content="Paulo Ventura · Pneuma Mundi">', '<meta property="og:site_name" content="Agon · Pneuma Mundi">'],
  ['<meta property="og:title" content="Pneuma Mundi">', `<meta property="og:title" content="${TITLE}">\n<meta property="og:url" content="${URL_}">`],
  ['<meta property="og:description" content="Know Thyself">', `<meta property="og:description" content="${DESC}">`],
  [/<meta property="og:image" content="[^"]*">/, `<meta property="og:image" content="${IMG}">`],
  [/<meta name="twitter:image" content="[^"]*">/, `<meta name="twitter:image" content="${IMG}">`],
];

let html = fs.readFileSync(path.join(pub, "portal.html"), "utf8");
for (const [from, to] of swaps) {
  const next = html.replace(from, () => to);
  if (next === html) throw new Error(`build-agon-page: portal.html no longer has ${from}`);
  html = next;
}
fs.writeFileSync(path.join(pub, "agon.html"), html);
console.log("agon.html written");
