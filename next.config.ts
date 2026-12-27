import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  // Lets a production build run beside `next dev` (e.g. NEXT_DIST_DIR=.next-prod for load tests)
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // Pin the workspace root to this project. Without this, Turbopack picks up
  // the stray ~/package-lock.json and treats the home directory as the root,
  // which corrupts the dev cache and breaks module resolution.
  turbopack: {
    root: path.resolve(__dirname),
  },
  // Pages read data/ from disk at request time (snapshot, seeds, division labels, …). On Vercel
  // that folder holds the git-tracked seeds plus the runtime data release unpacked by
  // scripts/fetch-data.mjs (npm prebuild), so ship all of it with the server functions.
  // the club map became the Southern California page (rankings + map); keep shared /map links working
  async redirects() {
    return [
      { source: "/map", destination: "/socal", permanent: true },
      // Proven became a filter on the rankings table (2026-12-16)
      { source: "/proven", destination: "/rankings?proven=1", permanent: false },
      // Legends FC is listed by region, as on the club's own site (2026-12-27)
      { source: "/club/legends-fc-ca", destination: "/club/legends-fc-inland-empire", permanent: true },
      { source: "/club/legends-fc-santa-clarita", destination: "/club/legends-fc-santa-clarita-valley", permanent: true },
      { source: "/club/legends-fc-del-mar", destination: "/club/legends-fc-san-diego-del-mar", permanent: true },
      { source: "/club/legends-fc-sj", destination: "/club/legends-fc-norcal", permanent: true },
      { source: "/club/legends-fc-wa", destination: "/club/legends-fc-washington", permanent: true },
    ];
  },
  outputFileTracingIncludes: {
    "/*": ["./data/**/*"],
    "/**/*": ["./data/**/*"],
  },
};

export default nextConfig;
