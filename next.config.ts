import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Standalone output keeps the Docker image small: only server.js plus the
  // node_modules it actually traces.
  output: "standalone",
};

export default nextConfig;
