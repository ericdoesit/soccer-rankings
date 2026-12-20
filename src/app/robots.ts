import type { MetadataRoute } from "next";

// Keep crawlers off the data endpoints (they are not pages and each hit runs a function), and keep the two AI
// crawlers that made most of the traffic in Dec 2026 (ClaudeBot: 223K requests in a day, Meta's agent: 35K) away
// from the 60,000 team pages and 500,000 match pages. Search engines are unaffected.
const AI_CRAWLERS = ["ClaudeBot", "meta-externalagent"];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: AI_CRAWLERS, disallow: "/" },
      { userAgent: "*", allow: "/", disallow: ["/api/"] },
    ],
  };
}
