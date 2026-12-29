// Each status is told by a pattern and a word, never by colour alone: the flat drawing's paints.
import type { Item, Status } from '@shifa/dental-chart';
import { expect, it } from 'vitest';
import { render } from 'vitest-browser-react';
import { rec } from './build.ts';
import { button, Page } from './mount.tsx';

/** What is drawn on tooth 16, without its colours: paints by name, dashes, and how many lines. */
async function drawn(item: Item, status: Status) {
  const page = await render(<Page drawing="flat" records={[rec(16, item, status, ['O', 'B'])]} />);
  const svg = button(16).nextElementSibling;
  const shapes = [...(svg?.querySelectorAll('path, circle') ?? [])].map((el) =>
    [
      /«(.*)»/.exec(
        el.getAttribute('fill')?.replace(/^url\(#.*?(enamel|dentine|planned|caries)\)$/, '«$1»') ??
          '',
      )?.[1] ?? 'plain',
      el.getAttribute('stroke-dasharray') ? 'dashed' : 'whole',
      el.getAttribute('d')?.length ?? 'round',
    ].join(' '),
  );
  const label = button(16).getAttribute('aria-label') ?? '';
  await page.unmount();
  return { shapes: shapes.join('|'), label };
}

it('draws every status its own way, and says it', async () => {
  const cases: readonly (readonly [Item, Status])[] = [
    ['caries', 'finding'],
    ['filling', 'existing'],
    ['filling', 'planned'],
    ['crown', 'existing'],
    ['crown', 'planned'],
    ['root_canal', 'existing'],
    ['root_canal', 'planned'],
    ['implant', 'existing'],
    ['implant', 'planned'],
    ['extracted', 'existing'],
    ['extracted', 'planned'],
    ['missing', 'finding'],
  ];
  const all = [];
  for (const [item, status] of cases) all.push(await drawn(item, status));
  expect(new Set(all.map((a) => a.shapes)).size).toBe(cases.length);
  expect(new Set(all.map((a) => a.label)).size).toBe(cases.length);
});

it('leaves the decay to be seen under the filling that is planned for it', async () => {
  const both = [rec(16, 'caries', 'finding', ['O']), rec(16, 'filling', 'planned', ['O'])];
  const page = await render(<Page drawing="flat" records={both} />);
  const fills = [...(button(16).nextElementSibling?.querySelectorAll('path') ?? [])].map(
    (el) => el.getAttribute('fill') ?? '',
  );
  expect(fills.some((f) => f.endsWith('caries)'))).toBe(true);
  expect(fills.some((f) => f.endsWith('plannedOver)'))).toBe(true);
  expect(fills.some((f) => f.endsWith('planned)'))).toBe(false);
  await page.unmount();
});
