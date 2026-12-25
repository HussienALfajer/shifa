// CalendarGrid's mark of an online request (A-11a-05, sheet A11SheetComponents): said in the block's name,
// with a clock in the check's place.
import { describe, expect, it } from 'vitest';
import { people } from '../../test/fixtures.ts';
import { renderDir } from '../../test/support/index.ts';
import { CalendarGrid } from './calendar-grid.tsx';

const [asks = '', booked = ''] = people(2, { seed: 23 }).map((p) => p.name);
const block = (name: string): Element => {
  const found = [...document.querySelectorAll('[aria-label]')].find((e) =>
    e.getAttribute('aria-label')?.includes(name),
  );
  if (!found) throw new Error('no block');
  return found;
};

describe.each(['rtl', 'ltr'] as const)('CalendarGrid in %s', (dir) => {
  it('names a booking the clinic has not accepted yet as awaiting, with a clock', async () => {
    const at = { sub: 'مراجعة', hue: 'teal' as const, confirmed: false };
    const columns = [
      {
        id: 'd1',
        title: 'باطنية',
        work: [{ from: '09:00', to: '13:00' }],
        blocks: [
          { ...at, id: 'a1', from: '09:00', to: '09:20', title: asks, awaiting: true },
          { ...at, id: 'a2', from: '10:00', to: '10:20', title: booked },
        ],
      },
    ];
    const screen = await renderDir(<CalendarGrid aria-label="x" columns={columns} />, { dir });
    const word = dir === 'rtl' ? 'ينتظر موافقتك' : 'awaits your approval';
    expect(block(asks).getAttribute('aria-label')).toContain(word);
    expect(block(asks).querySelectorAll('svg')).toHaveLength(1);
    expect(block(booked).getAttribute('aria-label')).not.toContain(word);
    await screen.unmount();
  });
});
