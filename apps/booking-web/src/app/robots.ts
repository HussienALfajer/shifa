import type { MetadataRoute } from 'next';

/** Published pages are for everyone (spec A-11a criterion 12); the reads behind them are not pages. */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: '*', allow: '/', disallow: '/api/' } };
}
