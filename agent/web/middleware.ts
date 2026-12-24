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

/**
 * The website is Agon and nothing else (Paulo, Dec 24 2026: "I only want Agon available online"). Pneuma Mundi lives
 * in the iPhone and Android apps, which carry their own pages and only call /api here. The privacy, terms and credits
 * pages stay readable because the app stores require them. FULL_SITE=1 on the server opens the whole site again.
 */
const OPEN_EXACT = new Set([
  "/agon", "/agonprivacy", "/agonrules", "/agonterms", "/agonagreements", "/privacy", "/terms", "/credits", "/credits/open-source",
  "/admin", "/manifest.webmanifest", "/robots.txt", "/sitemap.xml", "/pm-telemetry.js",
]);
const OPEN_PREFIX = ["/api/", "/agon-", "/agonagreements/", "/voice/agon-guide-pythia", "/voice/agon-tour-", "/.well-known/", "/omphalos-opal-", "/allow-access-", "/favicon", "/apple-touch-icon", "/og-image"];
function openToAll(path: string): boolean {
  const p = path.length > 1 ? path.replace(/\/+$/, "") : path;
  return OPEN_EXACT.has(p) || OPEN_PREFIX.some((x) => p.startsWith(x));
}

/** A local `next dev` loads the whole app; every deployment keeps to Agon. */
function agonOnly(): boolean {
  if (process.env.FULL_SITE === "1") return false;
  return !!process.env.VERCEL || process.env.AGON_ONLY === "1";
}

/** The older full stop: the UNDER-CONSTRUCTION file at the repo root (next.config.ts reads it) closes all but Agon. */
function constructionWall(): boolean {
  if (process.env.NODE_ENV === "development") return false;
  return process.env.UNDER_CONSTRUCTION === "1";
}

/** Never cache HTML/shell routes — phones and PWAs otherwise freeze on old builds. */
export function middleware(request: NextRequest) {
  const path = request.nextUrl.pathname;
  if (constructionWall() && !openToAll(path)) {
    return new NextResponse(UNDER_CONSTRUCTION_HTML, {
      status: 200,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store, must-revalidate",
        "X-Robots-Tag": "noindex, nofollow",
      },
    });
  }
  if (agonOnly() && !openToAll(path)) {
    // a page address goes to Agon; a file or a data request simply isn't there
    if (/\.[a-z0-9]+$/i.test(path) || request.headers.get("rsc")) {
      return new NextResponse("Not found", { status: 404, headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });
    }
    const to = request.nextUrl.clone();
    to.pathname = "/agon";
    to.search = "";
    return NextResponse.redirect(to, { status: 307, headers: { "Cache-Control": "no-store" } });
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
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg|.*\\.(?:woff2?)$).*)"],
};
