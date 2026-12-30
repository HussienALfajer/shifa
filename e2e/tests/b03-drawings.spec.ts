// TEMPORARY, removed before the merge: the drawings of B-03 opened in CI's browser, because the
// machine they are drawn on has none. Every state at two sizes, light and dark: no error, nothing
// wider than its box, no control over another, axe clean. What it finds goes out as annotations.
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { type Page, test } from '@playwright/test';
import axe from 'axe-core';

const HOME = fileURLToPath(new URL('../../spikes/s8-charts/prototype/', import.meta.url));
const PAGE = `file://${HOME}dist/index.html`;
const SIZES = [
  { name: 'laptop', width: 1366, height: 768 },
  { name: 'tablet', width: 800, height: 1180 },
] as const;
const lines: string[] = [];
const notes: string[] = [];

/** Runs in the page. */
function measure() {
  const out: string[] = [];
  const name = (e: Element) =>
    `${e.tagName.toLowerCase()}.${(e.getAttribute('class') ?? '').split(' ')[0] ?? ''} «${(e.textContent ?? '').trim().slice(0, 40)}»`;
  const root = document.documentElement;
  if (root.scrollWidth > root.clientWidth + 1)
    out.push(`page wider by ${String(root.scrollWidth - root.clientWidth)}`);
  const seen = [...document.querySelectorAll<HTMLElement>('.v-visit *')].filter((e) => {
    const r = e.getBoundingClientRect();
    return r.width > 1 && r.height > 1 && !e.closest('.sr-only, svg');
  });
  const frame = document.querySelector('.v-frame')?.getBoundingClientRect();
  for (const e of seen) {
    const r = e.getBoundingClientRect();
    if (frame && (r.left < frame.left - 1 || r.right > frame.right + 1))
      out.push(`outside the frame: ${name(e)}`);
    if (
      e.scrollWidth > e.clientWidth + 2 &&
      e.clientWidth > 0 &&
      getComputedStyle(e).display !== 'inline'
    )
      out.push(`cut or spilling by ${String(e.scrollWidth - e.clientWidth)}: ${name(e)}`);
  }
  const press = seen.filter((e) =>
    e.matches('button, input, textarea, [role="tab"], [role="radio"]'),
  );
  for (const [i, a] of press.entries()) {
    const r = a.getBoundingClientRect();
    if (a.matches('button') && r.height < 35)
      out.push(`low button ${String(Math.round(r.height))}: ${name(a)}`);
    for (const b of press.slice(i + 1)) {
      if (
        a.contains(b) ||
        b.contains(a) ||
        a.closest('.v-bar, .c-head') !== b.closest('.v-bar, .c-head')
      )
        continue;
      const s = b.getBoundingClientRect();
      const w = Math.min(r.right, s.right) - Math.max(r.left, s.left);
      const h = Math.min(r.bottom, s.bottom) - Math.max(r.top, s.top);
      if (w > 2 && h > 2) out.push(`over each other: ${name(a)} and ${name(b)}`);
    }
  }
  const at = (q: string) => {
    const e = document.querySelector(q);
    return e ? String(Math.round(e.getBoundingClientRect().height)) : '-';
  };
  const says = [...document.querySelectorAll('.c-ask')].slice(0, 40).filter((a) => {
    const [n, s] = [a.querySelector('.c-name'), a.querySelector('.c-says')];
    return n && s && s.getBoundingClientRect().top >= n.getBoundingClientRect().bottom - 1;
  }).length;
  return {
    out: [...new Set(out)].slice(0, 6),
    note: `head ${at('.c-head')} bar ${at('.v-bar')} page ${at('.v-visit')} answers-under-name ${String(says)}/${String(document.querySelectorAll('.c-ask').length)}`,
  };
}
async function look(page: Page, id: string, size: string, theme: 'light' | 'dark') {
  const where = `${id} ${size} ${theme}`;
  await page.addScriptTag({ content: axe.source });
  const got = await page.evaluate(measure);
  for (const o of got.out) lines.push(`${where}: ${o}`);
  if (theme === 'light') notes.push(`${where}: ${got.note}`);
  const found = await page.evaluate(async () => {
    const r = await (globalThis as unknown as { axe: typeof axe }).axe.run('.v-visit', {
      rules: { region: { enabled: false }, 'page-has-heading-one': { enabled: false } },
    });
    return r.violations.map(
      (v) =>
        `${v.id}: ${v.nodes[0]?.html.slice(0, 140) ?? ''} ${v.nodes[0]?.any[0]?.message.slice(0, 160) ?? ''}`,
    );
  });
  for (const f of found) lines.push(`${where}: axe ${f}`);
}
test('the drawings of B-03 in a browser', async ({ browser }) => {
  test.setTimeout(900_000);
  execFileSync('pnpm', ['exec', 'vite', 'build', '--mode', 'care'], {
    cwd: HOME,
    stdio: 'inherit',
  });
  for (const size of SIZES) {
    const page = await browser.newPage({ viewport: size, reducedMotion: 'reduce' });
    page.on('pageerror', (e) => lines.push(`${size.name}: ${e.message.slice(0, 200)}`));
    await page.goto(PAGE);
    // Every state of every group, read from the preview's own list.
    const ids = await page.evaluate(
      () => (globalThis as unknown as { CASES?: string[] }).CASES ?? [],
    );
    if (ids.length === 0) lines.push('no states listed');
    for (const id of ids) {
      await page.evaluate((x) => {
        location.hash = x;
      }, id);
      await page.waitForTimeout(60);
      await page.evaluate(() => {
        document.documentElement.dataset['theme'] = 'light';
      });
      await look(page, id, size.name, 'light');
      if (size.name === 'laptop') {
        await page.evaluate(() => {
          document.documentElement.dataset['theme'] = 'dark';
        });
        await look(page, id, size.name, 'dark');
      }
    }
    await page.close();
  }
  const say = (kind: string, title: string, all: string[]) => {
    const text = all.join('\n').replaceAll('%', '%25').replaceAll('\n', '%0A').slice(0, 60_000);
    console.log(`\n::${kind} title=${title}::${text}`);
  };
  say('notice', 'b03 sizes', notes);
  say('error', `b03 found ${String(lines.length)}`, lines.length > 0 ? lines : ['nothing']);
  throw new Error('temporary: ends red so that the log is shown');
});
