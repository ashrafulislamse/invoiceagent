import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Dev server: allow the hosts the local browser/tunnel might use, so
  // Next 16's dev-asset origin check does not block hydration scripts.
  allowedDevOrigins: ["127.0.0.1", "localhost", "172.20.10.3"],
  // Keep build parallelism low: tight cgroups (pids.max ~512) abort
  // pthread_create during static generation when Next spawns one worker
  // per CPU. cpus: 2 caps the worker pool at a safe level.
  experimental: { cpus: 2, workerThreads: false },
  async headers() {
    return [
      {
        // HTML and server responses must always revalidate — Next's default
        // s-maxage=31536000 on prerendered pages otherwise pins a stale UI
        // in browser/intermediate caches across deploys.
        source: "/:path*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=0, must-revalidate" },
        ],
      },
      {
        // Hash-named build assets are immutable and may be cached forever.
        // Kept last so it overrides the revalidate-everything rule above.
        source: "/_next/static/:path*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
        ],
      },
    ];
  },
};

export default nextConfig;
