import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Set by the Dockerfile. `next start` and Vercel use the normal output.
  output: process.env.BUILD_STANDALONE ? "standalone" : undefined,
  experimental: {
    // Imports are sent through a Server Action. Vercel caps requests at 4.5 MB.
    serverActions: { bodySizeLimit: "4mb" },
  },
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
};

export default nextConfig;
