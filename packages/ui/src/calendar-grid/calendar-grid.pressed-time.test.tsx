// CalendarGrid: a press on a working band names the pressed time (A-04-07 part 4; backlog A-04-06
// N4; owner 2026-12-01): a pointer press gives the time under the pointer (whole minutes, the
// screen rounds it to the doctor's step); a keyboard press (Enter, Space) gives the band's start,
// since a key has no place in the band. Both directions.
import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { people } from '../../test/fixtures.ts';
import { renderDir } from '../../test/support/index.ts';
import { type CalendarColumn, CalendarGrid } from './calendar-grid.tsx';

const [doctor] = people(1, { prefix: 'د. ', seed: 31 }).map((p) => p.name);

const COLUMNS: CalendarColumn[] = [
  { id: 'd1', title: doctor ?? '', work: [{ from: '10:00', to: '14:00' }] },
];

describe.each(['rtl', 'ltr'] as const)('CalendarGrid pressed time in %s', (dir) => {
  const bandName =
    dir === 'rtl'
      ? `موعد جديد مع ${doctor ?? ''} بين 10:00 و14:00`
      : `New appointment with ${doctor ?? ''} between 10:00 and 14:00`;

  it('a pointer press names the time under the pointer', async () => {
    const onBook = vi.fn();
    const screen = await renderDir(
      <CalendarGrid aria-label="day" columns={COLUMNS} from={9} to={15} onBook={onBook} />,
      { dir },
    );
    const band = screen.getByRole('button', { name: bandName }).element() as HTMLElement;
    const { height } = band.getBoundingClientRect();
    // About 30% down the four hours: a little after 11:00.
    await userEvent.click(band, { position: { x: 10, y: Math.round(height * 0.3) } });
    const request = onBook.mock.calls[0]?.[0] as { at: string; from: string; to: string };
    expect(request).toMatchObject({ columnId: 'd1', from: '10:00', to: '14:00' });
    expect(request.at >= '11:00' && request.at < '11:20').toBe(true);
    expect(request.at).toMatch(/^\d\d:\d\d$/);
    await screen.unmount();
  });

  it('a keyboard press names the band’s start', async () => {
    const onBook = vi.fn();
    const screen = await renderDir(
      <CalendarGrid aria-label="day" columns={COLUMNS} from={9} to={15} onBook={onBook} />,
      { dir },
    );
    const band = screen.getByRole('button', { name: bandName }).element() as HTMLElement;
    band.focus();
    await userEvent.keyboard('{Enter}');
    expect(onBook).toHaveBeenCalledWith({
      columnId: 'd1',
      from: '10:00',
      to: '14:00',
      at: '10:00',
    });
    await screen.unmount();
  });
});
