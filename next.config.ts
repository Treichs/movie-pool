import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // Posters are hotlinked from TMDB's CDN. The path prefix is pinned because
    // poster_path comes from an external API and is appended to this base.
    remotePatterns: [
      {
        protocol: "https",
        hostname: "image.tmdb.org",
        pathname: "/t/p/**",
      },
    ],
  },
};

export default nextConfig;
