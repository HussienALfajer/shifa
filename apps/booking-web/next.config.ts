// The public site (slice A-11a-03, ADR-0010): pages rendered per request on our own server, no
// image service, no telemetry of visitors, the CSS inside the page (one round trip less on 3G).
import { join } from 'node:path';
import type { NextConfig } from 'next';

const config: NextConfig = {
  // A folder with only what the server needs, for the image (Dockerfile).
  output: 'standalone',
  // The site's own test builds beside a real build (test/site.test.ts).
  distDir: process.env['SHIFA_SITE_DIST'] ?? '.next',
  outputFileTracingRoot: join(import.meta.dirname, '../..'),
  turbopack: { root: join(import.meta.dirname, '../..') },
  transpilePackages: [
    '@shifa/contracts',
    '@shifa/i18n',
    '@shifa/map',
    '@shifa/money',
    '@shifa/tokens',
    '@shifa/ui',
  ],
  poweredByHeader: false,
  reactStrictMode: true,
  // `pnpm typecheck` checks the types with the repository's settings.
  typescript: { ignoreBuildErrors: true },
  images: { unoptimized: true },
  experimental: { inlineCss: true },
};

export default config;
