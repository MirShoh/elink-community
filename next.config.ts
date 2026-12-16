import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Sahifa manzillari "/" bilan tugaydi; yo'naltirishni proxy.ts o'zi qiladi (/api/* aynan shu manzilda ishlaydi)
  trailingSlash: true,
  skipTrailingSlashRedirect: true,
  distDir: process.env.NEXT_DIST_DIR || '.next',
  poweredByHeader: false,
  reactStrictMode: true,
  // app/global-not-found.tsx: community sahifalaridan tashqaridagi manzillar (/api/... va h.k.) uchun o'z dizaynimizdagi 404
  experimental: { globalNotFound: true },
  async headers() {
    return [
      { source: '/:path*', headers: [{ key: 'X-Content-Type-Options', value: 'nosniff' }] },
      { source: '/images/:path*', headers: [{ key: 'Cache-Control', value: 'public, max-age=2592000, stale-while-revalidate=604800' }] },
    ];
  },
};

export default nextConfig;
