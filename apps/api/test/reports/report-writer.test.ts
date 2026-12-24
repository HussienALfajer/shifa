// A report as an Excel file (spec A-12 criterion 28; ADR-0062; slice A-12-03), read back as a
// spreadsheet would read it: Arabic sheets from right to left, text that is never a formula, amounts
// as numbers with their currency beside them, dates as dates.
import type { ReportPaper } from '@shifa/print-templates';
import { describe, expect, it } from 'vitest';
import { ExcelReportWriter } from '../../src/modules/reports/report-writer.ts';
import { sheetsOf, valuesOf } from './xlsx-reader.ts';

const writer = new ExcelReportWriter();

const paper = (over: Partial<ReportPaper> = {}): ReportPaper => ({
  title: 'الإيراد والتحصيل',
  clinic: {
    name: 'عيادة تجريبية',
    secondLine: null,
    address: null,
    phones: [],
    footer: null,
    logo: null,
  },
  maker: 'مالك تجريبي',
  madeAt: '2026-11-30T22:30:00.000Z',
  timeZone: 'Asia/Damascus',
  from: '2026-11-01',
  to: '2026-11-30',
  branches: 'كل الفروع',
  members: 'الكل',
  currency: 'الدولار',
  count: 2,
  figures: [
    { label: 'التحصيل', value: { money: { currency: 'USD', minor: '123456' } } },
    { label: 'نسبة عدم الحضور', value: { percent: '12.5' } },
  ],
  tables: [
    {
      title: 'حسب الطبيب',
      sheet: 'حسب الطبيب',
      columns: [
        { label: 'الطبيب', type: 'text' },
        { label: 'التحصيل', type: 'money' },
      ],
      rows: [
        [{ text: '=1+1' }, { money: { currency: 'USD', minor: '-50' } }],
        [{ text: '+963930000001' }, {}],
      ],
      total: [{ text: 'المجموع' }, { money: { currency: 'USD', minor: '-50' } }],
    },
  ],
  ...over,
});

/** Days since a spreadsheet's first one. */
const serial = (date: string) =>
  String((Date.parse(`${date}Z`) - Date.parse('1899-12-30T00:00:00Z')) / 86_400_000);

describe('a report as an Excel file', () => {
  it('says what it is on the first sheet, every sheet from right to left', async () => {
    const sheets = sheetsOf(await writer.write(paper()));
    expect(sheets.map((s) => [s.name, s.rightToLeft])).toEqual([
      ['عن الملف', true],
      ['حسب الطبيب', true],
      ['الأرقام', true],
    ]);
    expect(valuesOf(sheets[0])).toEqual([
      ['التقرير', 'الإيراد والتحصيل'],
      ['العيادة', 'عيادة تجريبية'],
      ['من', serial('2026-11-01T00:00:00')],
      ['إلى', serial('2026-11-30T00:00:00')],
      ['الفروع', 'كل الفروع'],
      ['الأطباء', 'الكل'],
      ['العملة', 'الدولار'],
      ['أعدّه', 'مالك تجريبي'],
      // As the clinic's clock shows it: 01:30 of the next day.
      ['الوقت', expect.stringMatching(/^46357\.0625/)],
      ['الصفوف', '2'],
    ]);
  });

  it('text is text whatever it begins with; an amount is a number beside its currency', async () => {
    const [, groups, figures] = sheetsOf(await writer.write(paper()));
    expect(groups?.rows).toEqual([
      [
        { type: 's', value: 'الطبيب' },
        { type: 's', value: 'التحصيل' },
        { type: 's', value: 'العملة' },
      ],
      [
        { type: 's', value: '=1+1' },
        { type: 'n', value: '-0.5' },
        { type: 's', value: 'USD' },
      ],
      [{ type: 's', value: '+963930000001' }, ...(groups?.rows[2]?.slice(1) ?? [])],
      [
        { type: 's', value: 'المجموع' },
        { type: 'n', value: '-0.5' },
        { type: 's', value: 'USD' },
      ],
    ]);
    expect(groups?.rows[2]?.slice(1).every((c) => c === null)).toBe(true);
    expect(valuesOf(figures)).toEqual([
      ['البيان', 'القيمة', 'العملة'],
      ['التحصيل', '1234.56', 'USD'],
      ['نسبة عدم الحضور (%)', '12.5'],
    ]);
  });

  it('what no spreadsheet can hold does not break the file', async () => {
    const [table] = paper().tables;
    if (!table) throw new Error('no table');
    const odd = `a\u0000\u0008b\ud800<&>"'\n${'ط'.repeat(40_000)}`;
    const long = 'اسم ورقة طويل جدا جدا أطول مما يقبله [إكسل]: أ/ب';
    const sheets = sheetsOf(
      await writer.write(
        paper({
          tables: [
            { ...table, sheet: long, rows: [[{ text: odd }, {}]] },
            { ...table, sheet: long },
          ],
        }),
      ),
    );
    const value = sheets[1]?.rows[1]?.[0]?.value ?? '';
    expect(value.startsWith(`ab<&>"'\nط`)).toBe(true);
    expect(value.length).toBeLessThanOrEqual(32_767);
    expect(value.length).toBeGreaterThan(32_000);
    const names = sheets.map((s) => s.name);
    expect(new Set(names).size).toBe(names.length);
    for (const name of names) {
      expect(name.length).toBeLessThanOrEqual(31);
      expect(name).not.toMatch(/[[\]:*?/\\]/);
    }
  });
});
