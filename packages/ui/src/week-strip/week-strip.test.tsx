// WeekStrip (A-04-01, sheet A04SheetWeekStrip approved by the owner 2026-11-30, improvement 22):
// seven lanes, Saturday first, on the branch's hours (08–24 by default). A slot shift in the brand
// colour, a queue shift dashed, the doctor's hours in another branch hatched and read only, a
// conflict in the danger colour. Read only: nothing inside takes focus. Each lane is an image
// with a full text description for screen readers; the axis starts at the reading start; a
// legend and the week's days and hours below. A tick every 2 hours, every 4 when compact.
import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { expectAxeClean, renderDir, tokenColor } from '../../test/support/index.ts';
import { WeekStrip, type WeekStripSegment } from './week-strip.tsx';

const DIRS = ['rtl', 'ltr'] as const;
const AM: WeekStripSegment = { from: '09:00', to: '13:00', kind: 'slot' };
const PM: WeekStripSegment = { from: '17:00', to: '21:00', kind: 'queue' };
const WEEK: WeekStripSegment[][] = [
  [AM],
  [AM],
  [AM, PM],
  [AM, { from: '17:00', to: '20:00', kind: 'other' }],
  [AM, PM],
  [AM, { from: '16:00', to: '19:00', kind: 'other' }],
  [],
];
const CONFLICT: WeekStripSegment[][] = [
  [AM],
  [],
  [],
  [AM, { from: '16:00', to: '20:00', kind: 'conflict' }],
  [],
  [],
  [],
];

describe.each(DIRS)('WeekStrip in %s', (dir) => {
  const rtl = dir === 'rtl';

  it('is a named group with seven lanes from Saturday, each described in words', async () => {
    const screen = await renderDir(<WeekStrip days={WEEK} />, { dir });
    const name = rtl ? 'الأسبوع في لمحة' : 'Week at a glance';
    const group = screen.getByRole('group', { name }).element();
    const lanes = [...group.querySelectorAll('[role="img"]')];
    expect(lanes).toHaveLength(7);
    expect(lanes[0]?.getAttribute('aria-label')).toBe(
      rtl ? 'السبت: بالوقت 09:00–13:00' : 'Sat: by time 09:00–13:00',
    );
    expect(lanes[3]?.getAttribute('aria-label')).toBe(
      rtl
        ? 'الثلاثاء: بالوقت 09:00–13:00، فرع آخر 17:00–20:00'
        : 'Tue: by time 09:00–13:00, other branch 17:00–20:00',
    );
    expect(lanes[2]?.getAttribute('aria-label')).toContain(
      rtl ? 'بأرقام الدور 17:00–21:00' : 'by queue number 17:00–21:00',
    );
    expect(lanes[6]?.getAttribute('aria-label')).toBe(rtl ? 'الجمعة: لا عمل' : 'Fri: off');
    await screen.unmount();
  });

  it('places a segment on the hour axis from the reading start', async () => {
    const screen = await renderDir(
      <div style={{ width: '800px' }}>
        <WeekStrip days={WEEK} />
      </div>,
      { dir },
    );
    const lane = document.querySelectorAll('[role="img"]')[0] as HTMLElement;
    const seg = lane.firstElementChild as HTMLElement;
    const l = lane.getBoundingClientRect();
    const s = seg.getBoundingClientRect();
    // 09:00–13:00 on 08–24: starts 1/16 in, a quarter of the lane wide.
    expect(Math.abs(s.width - l.width / 4)).toBeLessThan(2);
    const offset = rtl ? l.right - s.right : s.left - l.left;
    expect(Math.abs(offset - l.width / 16)).toBeLessThan(2);
    await screen.unmount();
  });

  it('draws each kind from its tokens: slot, queue dashed, other branch, conflict', async () => {
    const screen = await renderDir(<WeekStrip days={WEEK} />, { dir });
    const lanes = document.querySelectorAll('[role="img"]');
    const slot = lanes[2]?.children[0] as HTMLElement;
    const queue = lanes[2]?.children[1] as HTMLElement;
    expect(getComputedStyle(slot).borderTopColor).toBe(
      tokenColor('--shifa-color-brand-primary', slot),
    );
    expect(getComputedStyle(queue).borderTopStyle).toBe('dashed');
    expect(getComputedStyle(queue).borderTopColor).toBe(
      tokenColor('--shifa-color-status-info-border', queue),
    );
    const other = lanes[3]?.children[1] as HTMLElement;
    expect(getComputedStyle(other).backgroundImage).toContain('gradient');
    await screen.unmount();
    const second = await renderDir(<WeekStrip days={CONFLICT} />, { dir });
    const bad = document.querySelectorAll('[role="img"]')[3]?.children[1] as HTMLElement;
    expect(getComputedStyle(bad).backgroundColor).toBe(
      tokenColor('--shifa-color-status-danger-bg', bad),
    );
    await second.unmount();
  });

  it('shows the legend for the kinds present and the week’s days and hours', async () => {
    const screen = await renderDir(<WeekStrip days={WEEK} />, { dir });
    const text = document.body.textContent;
    // Six working days; 6 × 4 h by time + 2 × 4 h by queue = 32 h (other branch not counted).
    expect(text).toContain(rtl ? '6 أيام · 32 ساعة في الأسبوع' : '6 days · 32 h a week');
    expect(text).toContain(rtl ? 'فرع آخر' : 'Other branch');
    expect(text).not.toContain(rtl ? 'تعارض' : 'Conflict');
    await screen.unmount();
    const second = await renderDir(<WeekStrip days={CONFLICT} otherLabel="فرع الجميلية" />, {
      dir,
    });
    const after = document.body.textContent;
    expect(after).toContain(rtl ? 'تعارض' : 'Conflict');
    expect(after).not.toContain('فرع الجميلية');
    await second.unmount();
  });

  it('an empty week says so; loading is busy with a placeholder', async () => {
    const empty = Array.from({ length: 7 }, () => []);
    const screen = await renderDir(<WeekStrip days={empty} summary="لا ساعات بعد" />, { dir });
    expect(document.body.textContent).toContain('لا ساعات بعد');
    await screen.unmount();
    const second = await renderDir(<WeekStrip days={[]} loading />, { dir });
    const group = second.getByRole('group').element();
    expect(group.getAttribute('aria-busy')).toBe('true');
    expect(group.querySelectorAll('[role="img"]')).toHaveLength(0);
    await second.unmount();
  });

  it('takes no focus', async () => {
    const screen = await renderDir(<WeekStrip days={WEEK} />, { dir });
    await userEvent.tab();
    expect(screen.getByRole('group').element().contains(document.activeElement)).toBe(false);
    await screen.unmount();
  });

  it('labels a tick every 2 hours, every 4 when compact', async () => {
    for (const [density, ticks] of [
      ['comfortable', 9],
      ['compact', 5],
    ] as const) {
      const screen = await renderDir(<WeekStrip days={WEEK} />, { dir, density });
      const shown = [...document.querySelectorAll('[data-slot="week-strip-tick"]')].filter(
        (t) => getComputedStyle(t).display !== 'none',
      );
      expect(shown.map((t) => t.textContent).slice(0, 2), density).toEqual(
        density === 'compact' ? ['08', '12'] : ['08', '10'],
      );
      expect(shown, density).toHaveLength(ticks);
      await screen.unmount();
    }
  });

  it('is clean under axe, light and dark', async () => {
    for (const theme of ['light', 'dark'] as const) {
      const screen = await renderDir(<WeekStrip days={CONFLICT} />, { dir, theme });
      await expectAxeClean(document.body);
      await screen.unmount();
    }
  });
});
