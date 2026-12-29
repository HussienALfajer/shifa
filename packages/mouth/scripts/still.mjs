#!/usr/bin/env node
// Bakes the still mouth of the patient's app (OD-335) from the solid one:
//   node scripts/still.mjs [primary-upper …]
// Run it after a change of how the solid mouth looks, look at the app, and commit the files. Two
// machines do not draw the same bytes, so no check compares them.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const root = join(import.meta.dirname, '..');
const out = join(root, '..', 'shifa_ui', 'assets', 'mouth');
const every = ['permanent', 'mixed', 'primary'].flatMap((d) => [`${d}-upper`, `${d}-lower`]);
const asked = process.argv.slice(2);
const jobs = asked.length > 0 ? asked : every;
mkdirSync(out, { recursive: true });

const server = await createServer({
  root,
  configFile: false,
  logLevel: 'error',
  server: { port: 0, hmr: false, watch: null },
});
await server.listen();
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch({
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
});
const work = async () => {
  for (let job = jobs.shift(); job; job = jobs.shift()) {
    const [dentition, jaw] = job.split('-');
    const page = await browser.newPage();
    page.on('pageerror', (e) => console.error(job, e.message));
    await page.route('**/bake.html', (r) =>
      r.fulfill({ contentType: 'text/html', body: '<!doctype html>' }),
    );
    await page.goto(`${url}bake.html`);
    const text = await page.evaluate(
      async ([kind, isUpper]) => {
        const { bakeJaw } = await import('/src/still/bake.ts');
        const bytes = await bakeJaw(kind, isUpper);
        let s = '';
        for (let i = 0; i < bytes.length; i += 8192)
          s += String.fromCharCode(...bytes.subarray(i, i + 8192));
        return btoa(s);
      },
      [dentition, jaw === 'upper'],
    );
    const bytes = Buffer.from(text, 'base64');
    writeFileSync(join(out, `${job}.bin`), bytes);
    console.log(`${job}: ${String(Math.round(bytes.length / 1024))} KB`);
    await page.close();
  }
};
await Promise.all([work(), work(), work()]);
await browser.close();
await server.close();
