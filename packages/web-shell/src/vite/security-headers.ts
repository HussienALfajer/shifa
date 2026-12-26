// What the browser allows a page of clinic web or admin web (docs/process/edge.md). The preview server
// of the journeys and infra/edge/Caddyfile send the same words; test/security-headers.test.ts holds
// them together, so a journey that passes here passes behind the edge.
import { PAGES_SCRIPT_HASH } from '@shifa/print-templates';

const POLICY: readonly (readonly [directive: string, sources: string])[] = [
  ['default-src', "'none'"],
  // The hash: the script that lays an issued document out on its pages (ADR-0058). The frame a
  // document is drawn and printed in takes this policy over, on top of the document's own.
  ['script-src', `'self' 'sha256-${PAGES_SCRIPT_HASH}'`],
  // Styles are written on elements by the components, the map and the printed ticket.
  ['style-src', "'self' 'unsafe-inline'"],
  // blob: a patient's files, decrypted by the API and never cached. data: a clinic's logo and a QR.
  ['img-src', "'self' data: blob:"],
  ['font-src', "'self'"],
  ['connect-src', "'self'"],
  // The service worker, and the map's.
  ['worker-src', "'self'"],
  // blob: a patient's PDF in the browser's own reader.
  ['frame-src', 'blob:'],
  ['base-uri', "'none'"],
  ['form-action', "'none'"],
  ['frame-ancestors', "'none'"],
];

export const CONTENT_SECURITY_POLICY = POLICY.map((parts) => parts.join(' ')).join('; ');

/** On every file of the two apps. */
export const SECURITY_HEADERS: Readonly<Record<string, string>> = {
  'Content-Security-Policy': CONTENT_SECURITY_POLICY,
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  // The camera reads a paper's QR code; the place of a branch is found on the map.
  'Permissions-Policy':
    'camera=(self), geolocation=(self), microphone=(), payment=(), usb=(), serial=()',
};
