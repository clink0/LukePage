import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Print Lab is a standalone static site in public/print-lab
  async redirects() {
    return [{ source: '/print-lab', destination: '/print-lab/index.html', permanent: false }];
  },
};

export default nextConfig;
