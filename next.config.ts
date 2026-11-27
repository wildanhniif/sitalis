import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["mammoth", "unpdf"],
  experimental: {
    agentUpgrade: "security",
  },
};

export default nextConfig;
