import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  serverExternalPackages: ["pino", "pino-pretty"],
  // Dev server only: prints each server fetch with its full URL, not a stub.
  logging: { fetches: { fullUrl: true } },
  // Server actions default to 1 MB; covers are up to 2 MB, plus multipart overhead.
  experimental: { serverActions: { bodySizeLimit: "3mb" } },
  async rewrites() {
    return [
      {
        source: "/api/v1/:path*",
        destination: `${process.env.API_URL || "http://localhost:3001"}/:path*`,
      },
    ];
  },
};

export default nextConfig;
