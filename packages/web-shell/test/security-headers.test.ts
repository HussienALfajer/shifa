// The policy of clinic web and admin web (release blocker "Security headers", ADR-0058): what it
// allows and nothing more, and the edge's Caddyfile saying the same words as the preview server the
// journeys run on.
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { PAGES_SCRIPT_HASH } from '@shifa/print-templates';
import { describe, expect, it } from 'vitest';
import { CONTENT_SECURITY_POLICY, SECURITY_HEADERS, shellViteConfig } from '../src/vite/index.ts';

const directives = new Map(
  CONTENT_SECURITY_POLICY.split('; ').map((part) => {
    const [name = '', ...sources] = part.split(' ');
    return [name, sources] as const;
  }),
);

describe('the policy', () => {
  it('starts from nothing and lets no site frame the app', () => {
    expect(directives.get('default-src')).toEqual(["'none'"]);
    expect(directives.get('frame-ancestors')).toEqual(["'none'"]);
    expect(directives.get('base-uri')).toEqual(["'none'"]);
    expect(directives.get('form-action')).toEqual(["'none'"]);
  });

  it('names no other site, no wildcard and no eval, and no inline script but the print one', () => {
    for (const [name, sources] of directives) {
      for (const source of sources) {
        expect(source, name).toMatch(/^('(none|self|unsafe-inline|sha256-[\w+/=]+)'|data:|blob:)$/);
      }
    }
    expect(directives.get('script-src')).toHaveLength(2);
    expect(directives.get('script-src')).not.toContain("'unsafe-inline'");
    expect(directives.get('script-src')?.join(' ')).not.toMatch(/data:|blob:/);
  });

  it('allows the print script of the papers by its own hash', () => {
    // That it is the script's hash: packages/print-templates/test/templates.test.ts.
    expect(directives.get('script-src')).toContain(`'sha256-${PAGES_SCRIPT_HASH}'`);
  });

  it('allows blob: and data: pictures, and a PDF in the browser’s reader', () => {
    expect(directives.get('img-src')).toEqual(["'self'", 'data:', 'blob:']);
    expect(directives.get('frame-src')).toEqual(['blob:']);
  });
});

describe('who sends it', () => {
  it('is the preview server, not the dev server', () => {
    const config = shellViteConfig({ port: 5173 });
    expect(config.preview?.headers).toEqual(SECURITY_HEADERS);
    expect(config.server?.headers).toBeUndefined();
  });

  it('is the edge, in the same words', async () => {
    const file = join(import.meta.dirname, '..', '..', '..', 'infra', 'edge', 'Caddyfile');
    const lines = (await readFile(file, 'utf8')).split('\n').map((line) => line.trim());
    for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
      expect(lines.filter((line) => line.startsWith(`${name} `))).toEqual([`${name} "${value}"`]);
    }
  });
});
