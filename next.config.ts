import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },
  async redirects() {
    return [
      // Short link to the manifesto, which lives under Works.
      { source: '/manifesto', destination: '/resources/works/manifesto', permanent: true },
    ];
  },
};

export default nextConfig;
