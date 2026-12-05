import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@prisma/client", "bcryptjs"],
  // Allows the dev server to be opened from another device on the LAN,
  // such as an older tablet used for testing.
  allowedDevOrigins: ["192.168.1.24"],
  webpack: (config, { isServer, webpack }) => {
    if (!isServer) {
      // Chrome 64 (the newest browser available on some Android 5.1 tablets)
      // predates globalThis. Webpack's client runtime and some Next.js client
      // modules reference it directly, before any polyfill script can run.
      // Substituting window keeps those bundles working on the old tablet.
      config.plugins.push(
        new webpack.DefinePlugin({
          globalThis: "window",
        }),
      );
      config.output.globalObject = "window";
    }
    return config;
  },
};

export default nextConfig;
