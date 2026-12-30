/** @type {import('next').NextConfig} */
const nextConfig = {
  // Discord avatars come from cdn.discordapp.com; user-uploaded banners may be
  // hosted anywhere, so allow all remote images. Rendered via next/image with
  // explicit width/height, never as raw HTML.
  images: {
    remotePatterns: [{ protocol: "https", hostname: "**" }],
  },
  eslint: {
    // Type-checking runs separately (`npm run typecheck`); do not block builds.
    ignoreDuringBuilds: true,
  },
  experimental: {
    // discord.js has optional native deps (zlib-sync etc.); keep it external
    // to the server bundle. Bot mode is lazy-loaded anyway.
    serverComponentsExternalPackages: ["discord.js", "@discordjs/rest"],
  },
};

module.exports = nextConfig;
