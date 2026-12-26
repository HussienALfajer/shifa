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
  // The image service is off, so its 16 MB of native code stay out of the image.
  outputFileTracingExcludes: {
    '*': [
      '../../node_modules/.pnpm/sharp@*/**',
      '../../node_modules/.pnpm/@img+*/**',
      '../../node_modules/.pnpm/detect-libc@*/**',
    ],
  },
  turbopack: { root: join(import.meta.dirname, '../..') },
  transpilePackages: [
    '@shifa/contracts',
    '@shifa/i18n',
    '@shifa/map',
    '@shifa/money',
    '@shifa/tokens',
    '@shifa/ui',
  ],
  // `next dev` writes no AGENTS.md of its own into the repository; ours are the CLAUDE.md files.
  agentRules: false,
  poweredByHeader: false,
  reactStrictMode: true,
  // `pnpm typecheck` checks the types with the repository's settings.
  typescript: { ignoreBuildErrors: true },
  images: { unoptimized: true },
  // No request of a patient is longer (src/lib/patient-api.ts): the rest is cut off, never
  // read into memory.
  experimental: { inlineCss: true, proxyClientMaxBodySize: '16kb', agentUpgrade: false },
};

export default config;
