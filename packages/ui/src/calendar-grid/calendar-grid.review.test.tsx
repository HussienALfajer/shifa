// CalendarGrid review findings (A-04-06): a block's lines follow its drawn height and keep their
// own height (the block clips whole lines); a month's today is the current date, not selected.
import { describe, expect, it } from 'vitest';
import { people } from '../../test/fixtures.ts';
import { renderDir } from '../../test/support/index.ts';
import { CalendarGrid } from './calendar-grid.tsx';

const [patient] = people(1, { seed: 29 }).map((p) => p.name);
const DIRS = ['rtl', 'ltr'] as const;

function Grid() {
  return (
    <CalendarGrid
      aria-label="التقويم"
      from={9}
      to={12}
      onOpen={() => undefined}
      columns={[
        {
          id: 'd',
          title: 'د',
          blocks: [
            { id: 'a', from: '09:00', to: '10:00', title: patient ?? '', sub: 'إجراء صغير' },
            { id: 'b', from: '10:15', to: '11:00', title: patient ?? '', sub: 'مراجعة' },
          ],
        },
      ]}
    />
  );
}

const blocks = () => [...document.querySelectorAll<HTMLElement>('[data-slot="calendar-block"]')];

describe.each(DIRS)('CalendarGrid block lines in %s', (dir) => {
  it('draws its type from 64 px; its name line keeps its height in compact', async () => {
    for (const [density, typed] of [
      ['comfortable', [true, false]],
      ['compact', [false, false]],
    ] as const) {
      const screen = await renderDir(<Grid />, { dir, density });
      blocks().forEach((block, i) => {
        expect(block.querySelector('[data-sub]') !== null, `${density} block ${String(i)}`).toBe(
          typed[i],
        );
        // The innermost span with the name (the outer one is `display: contents`).
        const name = [...block.querySelectorAll('span')]
          .reverse()
          .find((s) => s.textContent.includes(patient ?? '-'));
        expect(name?.getBoundingClientRect().height ?? 0, `${density} name line`).toBeGreaterThan(
          12,
        );
      });
      await screen.unmount();
    }
  });

  it('marks the month’s today as the current date, not selected', async () => {
    const screen = await renderDir(
      <CalendarGrid
        aria-label="كانون الأول 2026"
        view="month"
        weeks={[
          Array.from({ length: 7 }, (_, i) => ({
            date: `2026-12-0${String(i + 1)}`,
            label: String(i + 1),
            today: i === 1,
          })),
        ]}
      />,
      { dir },
    );
    const today = document.querySelector('[data-date="2026-12-02"]');
    expect(today?.getAttribute('aria-current')).toBe('date');
    expect(today?.hasAttribute('aria-selected')).toBe(false);
    await screen.unmount();
  });
});
