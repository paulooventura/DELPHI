import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { appCorsHeaders } from "./lib/cors";

const UNDER_CONSTRUCTION_HTML =
  '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
  '<meta name="robots" content="noindex,nofollow"><title>Under construction</title>' +
  '<style>html,body{height:100%;margin:0;background:#0b0b10;color:#d8d8e0;font:16px/1.4 system-ui,sans-serif}' +
  'body{display:flex;align-items:center;justify-content:center;padding:0 16px}' +
  'p{letter-spacing:.18em;text-transform:uppercase;font-size:14px;opacity:.8;text-align:center}</style></head>' +
  "<body><p>Under construction</p></body></html>";

/** Open while the rest is closed (Paulo, Dec 4 2026): the Agon page and what it needs, nothing else. */
const OPEN_EXACT = new Set(["/agon", "/agonprivacy", "/agonrules", "/agonterms", "/agonagreements", "/manifest.webmanifest"]);
const OPEN_PREFIX = ["/api/agon/", "/agon-", "/agonagreements/", "/voice/agon-guide-pythia", "/voice/agon-tour-"];
function openWhileClosed(path: string): boolean {
  const p = path.length > 1 ? path.replace(/\/+$/, "") : path;
  return OPEN_EXACT.has(p) || OPEN_PREFIX.some((x) => p.startsWith(x));
}

/** The public site stays on the Agon door. A local `next dev` (npm run dev / serve.ps1) loads the whole app. */
function constructionWall(): boolean {
  if (process.env.VERCEL) return process.env.UNDER_CONSTRUCTION === "1";
  if (process.env.NODE_ENV === "development") return false;
  return process.env.UNDER_CONSTRUCTION === "1";
}

/** Never cache HTML/shell routes — phones and PWAs otherwise freeze on old builds. */
export function middleware(request: NextRequest) {
  const path = request.nextUrl.pathname;
  // Paulo, Dec 4 2026: while the UNDER-CONSTRUCTION file exists at the repo root (next.config.ts reads it
  // at build time), every page, API call and public file answers with one line and nothing else.
  // Local dev is the exception: the full Pneuma Mundi app loads on this machine.
  if (constructionWall() && !openWhileClosed(path)) {
    if (path === "/robots.txt")
      return new NextResponse("User-agent: *" + String.fromCharCode(10) + "Disallow: /" + String.fromCharCode(10), { headers: { "Content-Type": "text/plain" } });
    return new NextResponse(UNDER_CONSTRUCTION_HTML, {
      status: 200,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store, must-revalidate",
        "X-Robots-Tag": "noindex, nofollow",
      },
    });
  }
  const cors = path.startsWith("/api/") ? appCorsHeaders(request.headers.get("origin")) : null;
  if (cors && request.method === "OPTIONS") {
    return new NextResponse(null, { status: 204, headers: cors });
  }
  const response = NextResponse.next();
  if (cors) for (const [k, v] of Object.entries(cors)) response.headers.set(k, v);
  if (
    path.startsWith("/_next/static") ||
    path.startsWith("/_next/image") ||
    path.startsWith("/api/orbits/") ||
    path.startsWith("/api/aircraft") ||
    path.startsWith("/api/seafloor/")
  ) {
    return response;
  }
  response.headers.set("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0");
  response.headers.set("Pragma", "no-cache");
  response.headers.set("Expires", "0");
  response.headers.set("CDN-Cache-Control", "no-store");
  response.headers.set("Vercel-CDN-Cache-Control", "no-store");
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg|.*\\.(?:woff2?|png|jpg|svg)$).*)"],
};
