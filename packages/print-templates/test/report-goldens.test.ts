// A clinic's report as the pinned PDF service makes it (spec A-12 criterion 29; slice A-12-03),
// compared with goldens a person has looked at: A4 on the letterhead, the heading of a table on each
// of its pages, and every page with its number.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { reportHtml, reportPaper } from '../src/index.ts';
import { convertToPdf, fontAssets, SERVER_FONT_CSS } from '../src/node.ts';
import { readPdf, squash, startPdfService, type TestPdfService } from '../test-harness/index.ts';
import { LOGO_ONLY } from './fixtures.ts';
import { matchesGolden, UPDATE } from './golden.ts';
import { report, rows, source } from './report-fixtures.ts';

let service: TestPdfService;
beforeAll(async () => {
  service = await startPdfService();
});
afterAll(async () => {
  await service.stop();
});

const made = async (of: ReturnType<typeof source>, logo: string | null) => {
  const html = reportHtml(reportPaper(of), logo, { fontCss: SERVER_FONT_CSS });
  return readPdf(await convertToPdf(service.config, html, fontAssets(), { timeoutMs: 60_000 }));
};
/** Either way round: a PDF may write a right-to-left word as it is seen, last letter first. */
const said = (text: string, word: string) =>
  text.includes(word) || text.includes(Array.from(word).reverse().join(''));

const pageOf = (n: number, count: number) =>
  new RegExp(`${String(n)}من${String(count)}|${String(count)}نم${String(n)}`);

describe('a clinic’s report on paper', () => {
  it('several pages: each with its number and the heading of the table on it', async () => {
    const pages = await made(source(), LOGO_ONLY.logo);
    if (!UPDATE) expect(pages).toHaveLength(4);
    pages.forEach(({ widthMm, heightMm, text }, i) => {
      expect([widthMm, heightMm]).toEqual([210, 297]);
      const all = squash(text);
      expect(said(all, 'صفحة')).toBe(true);
      expect(all).toMatch(pageOf(i + 1, pages.length));
      if (i > 0) expect(said(all, 'المريض')).toBe(true);
    });
    // Every receipt once.
    const all = pages.map((p) => p.text).join(' ');
    for (let n = 1; n <= 70; n += 1) {
      const number = `2026-${String(n).padStart(6, '0')}`;
      expect([number, all.split(number).length - 1]).toEqual([number, 1]);
    }
    matchesGolden('a4-clinic-report', pages);
  });

  it('what is owed now, in one branch, without a logo', async () => {
    const empty = report();
    const pages = await made(
      source({
        report: report({
          key: 'installments',
          filters: { ...empty.filters, from: null, to: null, groupBy: null, basis: 'overdue' },
          coverage: { branches: 1, ofBranches: 1 },
          figures: [],
          reconciliation: null,
          doctorPayouts: null,
          columns: [
            { key: 'number', type: 'text', rows: false },
            { key: 'dueDate', type: 'date', rows: false },
            { key: 'due', type: 'money', rows: false },
            { key: 'remaining', type: 'money', rows: false },
          ],
          groups: rows(4).items.map((r, i) => ({
            key: r.id,
            label: r.cells[1]?.text ?? null,
            values: [
              r.cells[0] ?? {},
              { date: '2026-11-15' },
              { money: { currency: 'SYP', minor: '25000000' } },
              { money: { currency: 'SYP', minor: '12550000' } },
            ],
            rowsKey: null,
            installment: {
              id: r.id,
              phone: '+963930000001',
              overdueDays: 17 * i,
              lastCall:
                i % 2 === 0
                  ? null
                  : { result: 'no_answer', promisedOn: null, at: r.at, byName: null },
            },
          })),
          rowCount: 4,
        }),
        sections: new Map(),
        branchNames: ['الفرع الرئيسي'],
        count: 4,
      }),
      null,
    );
    if (!UPDATE) expect(pages).toHaveLength(1);
    matchesGolden('a4-clinic-installments', pages);
  });
});
