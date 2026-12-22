import type { NextConfig } from "next";
import { networkInterfaces } from "node:os";

// The dev server blocks requests from other devices by default. Allow this
// computer's own Wi-Fi addresses, so a phone on the same network can open it.
function localNetworkAddresses(): string[] {
  return Object.values(networkInterfaces())
    .flat()
    .flatMap((net) =>
      net && net.family === "IPv4" && !net.internal ? [net.address] : [],
    );
}

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  allowedDevOrigins: localNetworkAddresses(),
  // Keep every page and file out of search results, including the icons and manifest.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
