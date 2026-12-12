import type { NextConfig } from "next";
import { contentSecurityPolicy } from "./src/lib/contentSecurityPolicy";

const mediaSecurityPolicy = contentSecurityPolicy(process.env.NEXT_PUBLIC_SUPABASE_URL);

const mediaSecurityHeaders = [
  { key: "Content-Security-Policy", value: mediaSecurityPolicy },
];

const nextConfig: NextConfig = {
  // Use standard build for Netlify (not static export)
  // This allows API routes to work as Netlify Functions

  // Word-study API routes read JSON via fs; include gitignored data/stepbible in the serverless trace.
  outputFileTracingIncludes: {
    "/api/scripture/word-study": ["./data/stepbible/**/*"],
    "/api/scripture/lexicon": ["./data/stepbible/**/*"],
  },

  // Disable image optimization for Netlify
  images: {
    unoptimized: true
  },
  
  // Optional: Add trailing slash for better hosting compatibility  
  trailingSlash: true,
  
  // Disable source maps in production to avoid 404 errors in console
  productionBrowserSourceMaps: false,

  async headers() {
    return [
      { source: "/", headers: mediaSecurityHeaders },
      { source: "/:path*", headers: mediaSecurityHeaders },
    ];
  },
};

export default nextConfig;
