// Slice plan 1 and 6: three.js is in a part of its own, asked for when a solid mouth is shown.
import { join } from 'node:path';
import { build, type Rolldown } from 'vite';
import { describe, expect, it } from 'vitest';

describe('the bundle', () => {
  it('keeps three.js out of everything but the solid mouth’s own chunk', async () => {
    const out = (await build({
      root: join(import.meta.dirname, '..'),
      configFile: false,
      logLevel: 'silent',
      build: {
        write: false,
        minify: false,
        rolldownOptions: {
          input: 'src/index.ts',
          external: [/^react/],
          preserveEntrySignatures: 'strict',
        },
      },
    })) as Rolldown.RolldownOutput;
    const chunks = out.output.filter((c) => c.type === 'chunk');
    const withThree = chunks.filter((c) => c.moduleIds.some((id) => id.includes('/three/')));
    const entry = chunks.find((c) => c.isEntry);
    expect(entry?.moduleIds.some((id) => id.endsWith('mouth-solid.tsx'))).toBe(true);
    expect(withThree.map((c) => c.isEntry)).toEqual([false]);
    // The name the service worker leaves out of its list (packages/web-shell).
    expect(withThree[0]?.fileName).toMatch(/mouth-stage/);
    expect(entry?.imports ?? []).not.toContain(withThree[0]?.fileName);
    expect(entry?.dynamicImports).toEqual([withThree[0]?.fileName]);
  });
});
