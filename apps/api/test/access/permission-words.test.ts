// Every sensitive permission has its Arabic name on the member's page (team/data.ts of web-shell):
// GET /team/permissions lists them all, and a key without a word showed the owner its code name.
// Read as text: the API does not depend on the web's package.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PRODUCTION_PERMISSIONS } from '../../src/access/permissions.ts';

const read = (path: string) =>
  readFileSync(new URL(`../../../../${path}`, import.meta.url), 'utf8');

const map = /PERMISSION_WORD[^=]*= \{([\s\S]*?)\n\};/.exec(
  read('packages/web-shell/src/team/data.ts'),
)?.[1];
const wordKeys = new Map(
  [...(map ?? '').matchAll(/'([a-z._]+)': '(\w+)'/g)].map(([, key, word]) => [key, word] as const),
);
const arabic = JSON.parse(read('packages/i18n/src/locales/ar/common.json')) as Record<
  string,
  string
>;

const sensitive = PRODUCTION_PERMISSIONS.filter((p) => p.sensitive).map((p) => p.key);

describe('the names of the sensitive permissions', () => {
  it.each(sensitive)('%s has an Arabic name', (key) => {
    const word = arabic[wordKeys.get(key) ?? ''];
    expect(word, `${key} has no word in PERMISSION_WORD`).toMatch(/[\u0600-\u06FF]/);
  });

  it('no two permissions share a name', () => {
    const words = sensitive.map((key) => arabic[wordKeys.get(key) ?? ''] ?? key);
    expect(new Set(words).size).toBe(words.length);
  });
});
