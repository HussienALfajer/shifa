import './globals.css';
import type { Metadata, Viewport } from 'next';
import { connection } from 'next/server';
import type { ReactNode } from 'react';
import { env } from '../lib/env.ts';
import { text } from '../lib/text.ts';

export function generateMetadata(): Metadata {
  return {
    metadataBase: new URL(env().site),
    title: text('platformName'),
    // A phone number in the text is a link already where it should be.
    formatDetection: { telephone: false, address: false, email: false },
    referrer: 'no-referrer',
  };
}

export const viewport: Viewport = { width: 'device-width', initialScale: 1 };

export default async function RootLayout({ children }: { children: ReactNode }) {
  // Every page is drawn per request: its scripts carry that request's nonce.
  await connection();
  return (
    <html lang="ar" dir="rtl">
      <body>{children}</body>
    </html>
  );
}
