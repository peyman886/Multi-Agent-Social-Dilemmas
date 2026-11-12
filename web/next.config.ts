import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Self-contained server for the Docker image (docker/web.Dockerfile).
  output: "standalone",
  // The docs pages embed real source files from the repository root at build time.
  outputFileTracingRoot: process.cwd() + "/..",
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
};

export default nextConfig;
