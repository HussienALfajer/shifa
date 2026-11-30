// RecordList with the visit-queue tones (A-04-01 component change, owner 2026-11-30): the chart's
// «المواعيد» card shows an appointment's status as a Badge in the locked queue colours inside a
// row's second line and at its end. The tone is the Badge's own, with its dot.
import { describe, expect, it } from 'vitest';
import { people } from '../../test/fixtures.ts';
import { expectAxeClean, renderDir, tokenColor } from '../../test/support/index.ts';
import { RecordList, type RecordListItem } from './record-list.tsx';

const DIRS = ['rtl', 'ltr'] as const;
const [doctor] = people(1, { prefix: 'د. ', seed: 5 });

const ITEMS: RecordListItem[] = [
  {
    id: 'a1',
    title: 'الأربعاء 2 كانون الأول · 10:15',
    icon: 'calendar',
    details: [{ text: doctor?.name ?? '' }, { badge: 'مؤكد', tone: 'queue-confirmed' }],
    badge: { label: 'محجوز', tone: 'queue-booked' },
  },
  {
    id: 'a2',
    title: 'الاثنين 23 تشرين الثاني · 09:30',
    icon: 'calendar',
    details: [{ badge: 'ملغى', tone: 'queue-cancelled' }],
  },
];

describe.each(DIRS)('RecordList queue tones in %s', (dir) => {
  it('paints a row’s status badges in the locked queue colours', async () => {
    for (const theme of ['light', 'dark'] as const) {
      const screen = await renderDir(<RecordList aria-label="المواعيد" items={ITEMS} />, {
        dir,
        theme,
      });
      for (const [word, token] of [
        ['مؤكد', '--shifa-color-queue-confirmed-bg'],
        ['محجوز', '--shifa-color-queue-booked-bg'],
        ['ملغى', '--shifa-color-queue-cancelled-bg'],
      ] as const) {
        const badge = screen.getByText(word, { exact: true }).element().closest('span');
        const box = badge?.closest('[class*="bg-queue"]') ?? badge;
        if (!(box instanceof HTMLElement)) throw new Error(`no badge ${word}`);
        expect(getComputedStyle(box).backgroundColor, `${word} ${theme}`).toBe(
          tokenColor(token, box),
        );
      }
      await expectAxeClean(document.body);
      await screen.unmount();
    }
  });
});
