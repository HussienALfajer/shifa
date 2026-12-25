// CalendarGrid (A-04-01, sheet A04SheetCalendarGrid approved by the owner 2026-11-30): hours in
// rows and a column per doctor (day), per day (week) or per room; working bands open «موعد جديد»
// unless read only; leave and closure hatched with a word; appointment blocks in their type's
// booking colour with time, name and type, «إضافي» dashed, a check when confirmed, two at once
// side by side; the queue block «12 من 30» with its numbers, full in the warning colour; the now
// line; today's column marked; a day off. Each column a group named by its title; each block a
// link or button named «10:15 name، type، حجز إضافي، مؤكد»; Tab follows time within a column; Up
// and Down move within a column, the reading-direction arrows to the neighbour column. Columns
// keep 150 px and the grid scrolls sideways. Compact: 48 px an hour instead of 64. The month
// view: a grid of days from Saturday with counts and marks; arrows move by day and week, a press
// picks the day. Loading and empty.
import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { people } from '../../test/fixtures.ts';
import {
  arrows,
  expectAxeClean,
  expectFocusRing,
  renderDir,
  tokenColor,
} from '../../test/support/index.ts';
import { type CalendarColumn, CalendarGrid, type CalendarMonthDay } from './calendar-grid.tsx';

const DIRS = ['rtl', 'ltr'] as const;
const [lina, basel, samer] = people(3, { prefix: 'د. ', seed: 11 }).map((p) => p.name);
const P = people(8, { seed: 23 }).map((p) => p.name);
const name = (i: number) => P[i] ?? '';

const COLUMNS: CalendarColumn[] = [
  {
    id: 'd1',
    title: lina ?? '',
    sub: 'باطنية',
    work: [{ from: '09:00', to: '13:00' }],
    blocks: [
      {
        id: 'a1',
        from: '09:00',
        to: '09:20',
        title: name(0),
        sub: 'استشارة جديدة',
        hue: 'teal',
        confirmed: true,
      },
      {
        id: 'a2',
        from: '10:15',
        to: '10:35',
        title: name(1),
        sub: 'استشارة جديدة',
        hue: 'teal',
        lane: 0,
      },
      {
        id: 'a3',
        from: '10:15',
        to: '10:30',
        title: name(2),
        sub: 'مراجعة',
        hue: 'blue',
        extra: true,
        lane: 1,
      },
      { id: 'a4', from: '11:00', to: '12:00', title: name(3), sub: 'إجراء صغير', hue: 'amber' },
    ],
  },
  {
    id: 'd2',
    title: basel ?? '',
    sub: 'أطفال',
    work: [{ from: '10:00', to: '14:00' }],
    shades: [{ from: '12:00', to: '14:00', label: 'إجازة' }],
    blocks: [
      { id: 'b1', from: '10:00', to: '10:45', title: name(4), sub: 'إجراء صغير', hue: 'amber' },
    ],
  },
  {
    id: 'd3',
    title: samer ?? '',
    sub: 'قلبية',
    work: [{ from: '09:00', to: '13:00' }],
    queues: [
      {
        id: 'q1',
        from: '11:00',
        to: '13:00',
        label: 'دور',
        taken: 12,
        capacity: 30,
        rows: [
          { n: 1, name: name(5) },
          { n: 2, name: name(6) },
        ],
        more: '+ 10',
      },
    ],
  },
];

/** `value`, or a failed test when it is missing. */
function must<T>(value: T | null | undefined, what: string): T {
  if (value === null || value === undefined) throw new Error(`missing: ${what}`);
  return value;
}

const one = (selector: string) => must(document.querySelector<HTMLElement>(selector), selector);

const poll = (fn: () => unknown, message: string) => expect.poll(fn, { timeout: 500, message });
const block = (label: string) =>
  [...document.querySelectorAll<HTMLElement>('[data-slot="calendar-block"]')].find((b) =>
    (b.getAttribute('aria-label') ?? '').includes(label),
  ) ??
  (() => {
    throw new Error(`no block ${label}`);
  })();

function Day(props: Partial<Parameters<typeof CalendarGrid>[0]> = {}) {
  return (
    <CalendarGrid aria-label="التقويم" columns={COLUMNS} from={9} to={14} now="10:40" {...props} />
  );
}

describe.each(DIRS)('CalendarGrid in %s', (dir) => {
  const rtl = dir === 'rtl';

  it('names the calendar, each column a group by its title, columns in reading order', async () => {
    const screen = await renderDir(<Day />, { dir });
    expect(screen.getByRole('region', { name: 'التقويم' }).element()).toBeTruthy();
    const cols = [lina, basel, samer].map((t) =>
      screen.getByRole('group', { name: t ?? '', exact: true }).element(),
    );
    const x = cols.map((c) => c.getBoundingClientRect().left);
    const [a, b, c] = [0, 1, 2].map((i) => must(x[i], 'column'));
    if (a === undefined || b === undefined || c === undefined) throw new Error('three columns');
    expect(rtl ? a > b && b > c : a < b && b < c).toBe(true);
    await screen.unmount();
  });

  it('names a block by time, name, type, extra and confirmed', async () => {
    const screen = await renderDir(<Day onOpen={vi.fn()} />, { dir });
    const extraWord = rtl ? 'حجز إضافي' : 'extra booking';
    const confirmedWord = rtl ? 'مؤكد' : 'confirmed';
    const sep = rtl ? '، ' : ', ';
    expect(block(name(2)).getAttribute('aria-label')).toBe(
      `10:15 ${name(2)}${sep}مراجعة${sep}${extraWord}`,
    );
    expect(block(name(0)).getAttribute('aria-label')).toBe(
      `09:00 ${name(0)}${sep}استشارة جديدة${sep}${confirmedWord}`,
    );
    expect(block(name(2)).textContent).toContain(rtl ? 'إضافي' : 'Extra');
    await screen.unmount();
  });

  it('names a booking the clinic has not accepted yet as awaiting, with a clock', async () => {
    const columns = COLUMNS.map((c) => ({
      ...c,
      blocks: c.blocks?.map((b) => ({ ...b, confirmed: false, awaiting: b.id === 'a1' })),
    }));
    const screen = await renderDir(<CalendarGrid aria-label="x" columns={columns} />, { dir });
    const word = rtl ? 'ينتظر موافقتك' : 'awaits your approval';
    expect(block(name(0)).getAttribute('aria-label')).toContain(word);
    expect(block(name(1)).getAttribute('aria-label')).not.toContain(word);
    expect(block(name(0)).querySelectorAll('svg')).toHaveLength(1);
    await screen.unmount();
  });

  it('places blocks on the hour rows: 64 px an hour, 48 compact', async () => {
    for (const [density, hour] of [
      ['comfortable', 64],
      ['compact', 48],
    ] as const) {
      const screen = await renderDir(<Day />, { dir, density });
      const a4 = block(name(3)).getBoundingClientRect();
      const a1 = block(name(0)).getBoundingClientRect();
      expect(Math.round(a4.height), density).toBe(hour);
      expect(Math.round(a4.top - a1.top), density).toBe(hour * 2);
      await screen.unmount();
    }
  });

  it('paints a block in its type’s booking colours; extra is dashed', async () => {
    for (const theme of ['light', 'dark'] as const) {
      const screen = await renderDir(<Day />, { dir, theme });
      const amber = block(name(3));
      expect(getComputedStyle(amber).backgroundColor).toBe(
        tokenColor('--shifa-color-booking-amber-bg', amber),
      );
      expect(getComputedStyle(amber).color).toBe(
        tokenColor('--shifa-color-booking-amber-fg', amber),
      );
      expect(getComputedStyle(block(name(2))).borderTopStyle).toBe('dashed');
      await screen.unmount();
    }
  });

  it('sets two blocks at once side by side', async () => {
    const screen = await renderDir(<Day />, { dir });
    const a = block(name(1)).getBoundingClientRect();
    const b = block(name(2)).getBoundingClientRect();
    expect(Math.round(a.top)).toBe(Math.round(b.top));
    expect(a.right <= b.left + 1 || b.right <= a.left + 1).toBe(true);
    await screen.unmount();
  });

  it('opens a block, and books in a working band unless read only', async () => {
    const onOpen = vi.fn();
    const onBook = vi.fn();
    const screen = await renderDir(<Day onOpen={onOpen} onBook={onBook} />, { dir });
    await userEvent.click(block(name(4)));
    expect(onOpen).toHaveBeenCalledWith('b1');
    const bandName = rtl
      ? `موعد جديد مع ${basel ?? ''} بين 10:00 و14:00`
      : `New appointment with ${basel ?? ''} between 10:00 and 14:00`;
    const band = screen.getByRole('button', { name: bandName }).element() as HTMLElement;
    band.focus();
    await userEvent.keyboard('{Enter}');
    const keyboard = { columnId: 'd2', from: '10:00', to: '14:00', at: '10:00' }; // A-04-07
    expect(onBook).toHaveBeenCalledWith(keyboard);
    await screen.unmount();
    const second = await renderDir(<Day onOpen={onOpen} onBook={onBook} readOnly />, { dir });
    expect(second.getByRole('button', { name: bandName }).all()).toHaveLength(0);
    await second.unmount();
  });

  it('a block with an href is a link', async () => {
    const second = must(COLUMNS[1], 'column 2');
    const first = must(second.blocks?.[0], 'block b1');
    const columns = [{ ...second, blocks: [{ ...first, href: '#a/b1' }] }];
    const screen = await renderDir(<Day columns={columns} />, { dir });
    expect(block(name(4)).tagName).toBe('A');
    expect(block(name(4)).getAttribute('href')).toBe('#a/b1');
    await screen.unmount();
  });

  it('shows leave hatched with its word, the queue block, the now line', async () => {
    const screen = await renderDir(<Day />, { dir });
    const shade = one('[data-slot="calendar-shade"]');
    expect(shade.textContent).toContain('إجازة');
    expect(getComputedStyle(shade).backgroundImage).toContain('gradient');
    const queue = one('[data-slot="calendar-queue"]');
    expect(queue.textContent).toContain('12');
    expect(queue.textContent).toContain(rtl ? 'من 30' : 'of 30');
    expect(queue.textContent).toContain(name(5));
    expect(queue.getAttribute('aria-label')).toBe(
      rtl ? 'دور 11:00 إلى 13:00: 12 من 30' : 'Queue 11:00 to 13:00: 12 of 30',
    );
    const now = one('[data-slot="calendar-now"]');
    expect(getComputedStyle(now).borderTopColor).toBe(
      tokenColor('--shifa-color-brand-primary', now),
    );
    expect(document.body.textContent).toContain('10:40');
    await screen.unmount();
  });

  it('a full queue shows its count in the warning colour', async () => {
    const third = must(COLUMNS[2], 'column 3');
    const shift = must(third.queues?.[0], 'queue');
    const full = [{ ...third, queues: [{ ...shift, taken: 30 }] }];
    const screen = await renderDir(<Day columns={full} />, { dir });
    const count = one('[data-slot="calendar-queue-count"]');
    expect(getComputedStyle(count).color).toBe(
      tokenColor('--shifa-color-status-warning-fg', count),
    );
    await screen.unmount();
  });

  it('week columns: the day number, today marked, a day off with its word', async () => {
    const week: CalendarColumn[] = [
      {
        id: 's',
        title: 'السبت',
        sub: '28/11',
        dayNumber: '28',
        work: [{ from: '09:00', to: '13:00' }],
      },
      { id: 'w', title: 'الأربعاء', sub: '02/12', dayNumber: '2', today: true },
      { id: 'f', title: 'الجمعة', sub: '04/12', dayNumber: '4', offLabel: 'لا دوام' },
    ];
    const screen = await renderDir(<Day columns={week} />, { dir });
    const today = one('[data-today]');
    expect(today.textContent).toContain('الأربعاء');
    expect(getComputedStyle(today).backgroundColor).toBe(
      tokenColor('--shifa-color-selection-subtle', today),
    );
    expect(document.body.textContent).toContain('لا دوام');
    await screen.unmount();
  });

  it('keyboard: Tab enters on the first item; Up and Down in a column, reading arrows across', async () => {
    const screen = await renderDir(<Day onOpen={vi.fn()} readOnly />, { dir });
    await userEvent.tab();
    expect(document.activeElement).toBe(block(name(0)));
    await expectFocusRing(block(name(0)));
    await userEvent.keyboard('{ArrowDown}');
    await poll(() => document.activeElement, 'down').toBe(block(name(1)));
    await userEvent.keyboard('{ArrowUp}');
    await poll(() => document.activeElement, 'up').toBe(block(name(0)));
    await userEvent.keyboard(`{${arrows(dir).forward}}`);
    await poll(() => document.activeElement, 'next column').toBe(block(name(4)));
    await userEvent.keyboard(`{${arrows(dir).backward}}`);
    await poll(() => document.activeElement, 'back').toBe(block(name(1)));
    await screen.unmount();
  });

  it('keeps each column at least 150 px and scrolls sideways when they do not fit', async () => {
    const screen = await renderDir(
      <div style={{ width: '358px' }}>
        <Day />
      </div>,
      { dir },
    );
    const col = screen.getByRole('group', { name: lina ?? '', exact: true }).element();
    expect(col.getBoundingClientRect().width).toBeGreaterThanOrEqual(150);
    const scroller = one('[data-slot="calendar-scroll"]');
    expect(scroller.scrollWidth).toBeGreaterThan(scroller.clientWidth);
    await screen.unmount();
  });

  it('loading is busy; empty shows its title and action', async () => {
    const screen = await renderDir(<Day loading />, { dir });
    expect(screen.getByRole('region').element().getAttribute('aria-busy')).toBe('true');
    expect(document.querySelectorAll('[data-slot="calendar-block"]')).toHaveLength(0);
    await screen.unmount();
    const onSetup = vi.fn();
    const second = await renderDir(
      <Day
        columns={[]}
        empty={{
          title: 'لم تُضبط أوقات العمل بعد',
          description: 'لا يُحجز موعد قبل أن تُضبط أوقات عمل الأطباء.',
          action: { label: 'اضبط أوقات العمل', onClick: onSetup },
        }}
      />,
      { dir },
    );
    expect(document.body.textContent).toContain('لم تُضبط أوقات العمل بعد');
    await userEvent.click(second.getByRole('button', { name: 'اضبط أوقات العمل' }));
    expect(onSetup).toHaveBeenCalledOnce();
    await second.unmount();
  });

  it('is clean under axe, light and dark', async () => {
    for (const theme of ['light', 'dark'] as const) {
      const screen = await renderDir(<Day onOpen={vi.fn()} onBook={vi.fn()} />, { dir, theme });
      await expectAxeClean(document.body);
      await screen.unmount();
    }
  });
});

/** Five weeks from Saturday 28/11/2026; 2/12 today, 6/12 closed, Fridays off. */
function month(): CalendarMonthDay[][] {
  const weeks: CalendarMonthDay[][] = [];
  for (let r = 0; r < 5; r++) {
    const row: CalendarMonthDay[] = [];
    for (let c = 0; c < 7; c++) {
      const i = r * 7 + c;
      const inMonth = i >= 3 && i < 34;
      const n = i < 3 ? 28 + i : inMonth ? i - 2 : 1;
      const date = `2026-${inMonth ? '12' : i < 3 ? '11' : '01'}-${String(n).padStart(2, '0')}`;
      const day: CalendarMonthDay = { date, label: String(n), outside: !inMonth };
      if (c === 6) {
        day.off = true;
        day.marks = [{ text: 'لا دوام' }];
      } else if (inMonth && n === 6) {
        day.closed = true;
        day.marks = [{ text: 'عطلة رسمية', kind: 'closure' }];
      } else day.count = `${String(((i * 7) % 13) + 2)} موعدًا`;
      if (inMonth && n === 2) {
        day.today = true;
        day.fill = 0.4;
      }
      row.push(day);
    }
    weeks.push(row);
  }
  return weeks;
}

describe.each(DIRS)('CalendarGrid month view in %s', (dir) => {
  const rtl = dir === 'rtl';
  const cell = (date: string) => one(`[data-date="${date}"]`);

  it('is a grid with weekday headers from Saturday and a cell per day', async () => {
    const screen = await renderDir(
      <CalendarGrid aria-label="كانون الأول 2026" view="month" weeks={month()} />,
      { dir },
    );
    const grid = screen.getByRole('grid', { name: 'كانون الأول 2026' }).element();
    const heads = [...grid.querySelectorAll('[role="columnheader"]')].map((h) => h.textContent);
    expect(heads[0]).toBe(rtl ? 'السبت' : 'Sat');
    expect(heads).toHaveLength(7);
    expect(grid.querySelectorAll('[role="gridcell"]')).toHaveLength(35);
    expect(cell('2026-12-02').textContent).toContain('موعدًا');
    expect(cell('2026-12-06').textContent).toContain('عطلة رسمية');
    const today = must(
      cell('2026-12-02').querySelector('[data-slot="calendar-day-number"]'),
      'day number',
    );
    expect(getComputedStyle(today).backgroundColor).toBe(
      tokenColor('--shifa-color-brand-primary', today),
    );
    await screen.unmount();
  });

  it('one Tab stop on today; arrows by day in reading order and by week; Enter picks', async () => {
    const onPickDay = vi.fn();
    // Tab starts from a button before the grid: the other direction's run tabbed out of the page.
    const screen = await renderDir(
      <>
        <button type="button">قبل</button>
        <CalendarGrid
          aria-label="كانون الأول 2026"
          view="month"
          weeks={month()}
          onPickDay={onPickDay}
        />
      </>,
      { dir },
    );
    screen.getByRole('button', { name: 'قبل' }).element().focus();
    await userEvent.tab();
    expect(document.activeElement).toBe(cell('2026-12-02'));
    await expectFocusRing(cell('2026-12-02'));
    await userEvent.keyboard(`{${arrows(dir).forward}}`);
    await poll(() => document.activeElement, 'next day').toBe(cell('2026-12-03'));
    await userEvent.keyboard('{ArrowDown}');
    await poll(() => document.activeElement, 'next week').toBe(cell('2026-12-10'));
    await userEvent.keyboard('{Enter}');
    expect(onPickDay).toHaveBeenCalledWith('2026-12-10');
    await userEvent.tab();
    expect(screen.getByRole('grid').element().contains(document.activeElement)).toBe(false);
    await screen.unmount();
  });

  it('is clean under axe, light and dark', async () => {
    for (const theme of ['light', 'dark'] as const) {
      const screen = await renderDir(
        <CalendarGrid
          aria-label="كانون الأول 2026"
          view="month"
          weeks={month()}
          onPickDay={vi.fn()}
        />,
        { dir, theme },
      );
      await expectAxeClean(document.body);
      await screen.unmount();
    }
  });
});
