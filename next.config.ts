import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: [
    "@arcadiasystems/morse-sdk",
    "@mysten/sui",
    "@mysten/walrus",
    "@mysten/seal",
  ],
};

export default nextConfig;
