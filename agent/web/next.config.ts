import type { NextConfig } from "next";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { DELPHI_BUILD } from "./lib/buildStamp";

const appRoot = path.dirname(fileURLToPath(import.meta.url));

// Paulo, Dec 4 2026: the UNDER-CONSTRUCTION file at the repo root turns the whole site into one line (see middleware.ts).
const underConstruction = fs.existsSync(path.join(appRoot, "..", "..", "UNDER-CONSTRUCTION"));

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // 127.0.0.1 is how serve.ps1 and a pasted local link reach the dev server.
  // Without this, Next blocks the scripts and the app stays a black screen.
  allowedDevOrigins: ["127.0.0.1", "localhost"],
  env: { UNDER_CONSTRUCTION: underConstruction ? "1" : "" },
  turbopack: {
    root: appRoot,
  },
  async redirects() {
    return [
      { source: "/fresh", destination: `/portal?b=${DELPHI_BUILD}`, permanent: false },
      { source: "/door", destination: `/portal?b=${DELPHI_BUILD}`, permanent: false },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          {
            key: "Content-Security-Policy",
            value:
              "frame-ancestors 'self' file: http://localhost:* http://127.0.0.1:* https://delphi.pauloventura.org",
          },
        ],
      },
    ];
  },
  async rewrites() {
    return [
      { source: "/studies", destination: "/portal.html" },
      { source: "/tonal", destination: "/portal.html" },
      { source: "/agon", destination: "/portal.html" },
      { source: "/portal", destination: "/portal.html" },
    ];
  },
};

export default nextConfig;
