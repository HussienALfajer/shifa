// TEMPORARY, removed before the merge: the drawings of B-03 opened in CI's browser, because the
// machine they are drawn on has none. Every state at two sizes, light and dark: no error, nothing
// wider than its box, no control over another, axe clean. What it finds goes out as annotations.
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { expect, type Page, test } from '@playwright/test';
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
    `${e.tagName.toLowerCase()}.${(e.getAttribute('class') ?? '').split(' ', 1).join('')} «${e.textContent.trim().slice(0, 40)}»`;
  const root = document.documentElement;
  if (root.scrollWidth > root.clientWidth + 1)
    out.push(`page wider by ${String(root.scrollWidth - root.clientWidth)}`);
  // Behind a dialog nothing is pressed.
  const dialog = document.querySelector('[role="dialog"]') !== null;
  const seen = [...document.querySelectorAll<HTMLElement>('.v-visit *, .pa-frame *')].filter(
    (e) => {
      const r = e.getBoundingClientRect();
      return r.width > 1 && r.height > 1 && !e.closest('.sr-only, svg') && !dialog;
    },
  );
  const frame = document.querySelector('.v-frame')?.getBoundingClientRect();
  for (const e of seen) {
    const r = e.getBoundingClientRect();
    if (frame && (r.left < frame.left - 1 || r.right > frame.right + 1))
      out.push(`outside the frame: ${name(e)}`);
    // Only the box whose own child sticks out of it; the hidden inputs of the kit are not seen.
    const box = [...e.children].find((c) => {
      const k = c.getBoundingClientRect();
      return (
        k.width > 1 &&
        !c.matches('input, [aria-hidden="true"], .v-bar') &&
        getComputedStyle(c).position !== 'absolute' &&
        (k.left < r.left - 2 || k.right > r.right + 2)
      );
    });
    if (box && getComputedStyle(e).display !== 'inline')
      out.push(`sticks out: ${name(box)} of ${name(e)}`);
    if (e.children.length === 0 && e.scrollWidth > e.clientWidth + 2 && e.clientWidth > 0)
      if (getComputedStyle(e).display !== 'inline' && !e.matches('input, textarea'))
        out.push(`cut text by ${String(e.scrollWidth - e.clientWidth)}: ${name(e)}`);
  }
  const press = seen.filter((e) =>
    e.matches('button, input, textarea, [role="tab"], [role="radio"]'),
  );
  for (const [i, a] of press.entries()) {
    const r = a.getBoundingClientRect();
    if (a.matches('button:not([role="radio"], [role="checkbox"])') && r.height < 35)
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
    note: `head ${at('.c-head')} jump ${at('.c-jump')} bar ${at('.v-bar')} page ${at('.v-visit')} under ${String(says)}/${String(document.querySelectorAll('.c-ask').length)}`,
  };
}
async function look(page: Page, id: string, size: string, theme: 'light' | 'dark') {
  const where = `${id} ${size} ${theme}`;
  await page.addScriptTag({ content: axe.source });
  const got = await page.evaluate(measure);
  for (const o of got.out) lines.push(`${where}: ${o}`);
  if (theme === 'light') notes.push(`${id} ${size}: ${got.note}`);
  const found = await page.evaluate(async () => {
    const r = await (globalThis as unknown as { axe: typeof axe }).axe.run(
      document.querySelector('.v-visit') ?? '#root',
      {
        rules: { region: { enabled: false }, 'page-has-heading-one': { enabled: false } },
      },
    );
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
  // GitHub keeps 4 KB of an annotation and ten of a kind: the same finding is said once, with where.
  const wide = (text: string) => Buffer.byteLength(text);
  const say = (kind: string, title: string, all: string[]) => {
    const parts: string[] = [''];
    for (const line of all) {
      const now = parts.at(-1) ?? '';
      if (wide(now) + wide(line) > 3600) parts.push(line);
      else parts[parts.length - 1] = now ? `${now}\n${line}` : line;
    }
    for (const [i, p] of parts.slice(0, 9).entries())
      process.stdout.write(
        `\n::${kind} title=${title} ${String(i + 1)} of ${String(parts.length)}::${p.replaceAll('%', '%25').replaceAll('\n', '%0A')}\n`,
      );
  };
  const once = new Map<string, string[]>();
  for (const l of lines) {
    const [where = '', ...rest] = l.split(': ');
    const what = rest.join(': ');
    once.set(what, [...(once.get(what) ?? []), where]);
  }
  const found = [...once].map(([what, where]) => {
    const states = [...new Set(where)];
    return `${what} @ ${states.slice(0, 4).join(', ')}${states.length > 4 ? ` +${String(states.length - 4)}` : ''}`;
  });
  say('notice', 'b03 sizes', notes);
  if (found.length > 0) say('error', `b03 found ${String(found.length)}`, found);
  expect(found, 'the drawings hold together at both sizes').toEqual([]);
});
