import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  async rewrites() {
    return [
      {
        source: "/api/v1/:path*",
        destination: "https://abhaya-k1b8.onrender.com/api/v1/:path*",
      },
    ];
  },
};

export default nextConfig;
