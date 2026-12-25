// A clinic's report on paper and its words (spec A-12 criteria 27, 29; slice A-12-03): a typed text
// stays text wherever it stands, the page's margins included, and no key of a report is printed as
// it is written in the code.
import {
  AppointmentSource,
  AppointmentStatus,
  CancelReason,
  InstallmentCallOutcome,
  ReportGroupBy,
  ReportKey,
} from '@shifa/contracts';
import { describe, expect, it } from 'vitest';
import { codeText, fontCss, reportHtml, reportPaper } from '../src/index.ts';
import { GROUP_HEAD, GROUP_TITLE, REPORT_TITLE } from '../src/report-words.ts';
import { report, rows, source, usd } from './report-fixtures.ts';

const options = { fontCss: fontCss((n) => n) };
const NASTY = `"><script>alert(1)</script></style><img src=x onerror=alert(1)>'&}body{display:none}`;
const styleOf = (text: string) => text.slice(text.indexOf('<style>'), text.indexOf('</style>'));

describe('a typed text stays text', () => {
  it('in every place a report prints one', () => {
    const plain = source();
    const [first] = plain.report.groups;
    const collected = rows(1);
    const [row] = collected.items;
    if (!first || !row) throw new Error('an empty fixture');
    const nasty = source({
      report: report({ groups: [{ ...first, label: NASTY }] }),
      sections: new Map([
        ['collected', { ...collected, items: [{ ...row, cells: Array(4).fill({ text: NASTY }) }] }],
      ]),
      clinic: {
        ...plain.clinic,
        name: NASTY,
        secondLine: NASTY,
        address: NASTY,
        phones: [NASTY],
      },
      maker: NASTY,
    });
    const text = reportHtml(reportPaper(nasty), null, options);
    expect(text).not.toMatch(/<script>alert|onerror=alert\(1\)>|<img src=x/);
    expect(text.match(/&lt;script&gt;/g)).toHaveLength(10);
    // The style, and the margins it prints, are the same whatever was typed.
    expect(styleOf(text)).toBe(styleOf(reportHtml(reportPaper(plain), null, options)));
  });

  it('a report’s title of the margins cannot end the style', () => {
    const paper = { ...reportPaper(source()), title: NASTY };
    const text = reportHtml(paper, null, options);
    expect(text.match(/<\/style>/g)).toHaveLength(1);
    expect(text).not.toMatch(/<script>alert/);
  });
});

describe('the words', () => {
  it('every code a cell may carry has its own', () => {
    const codes = [
      ...AppointmentSource.options,
      ...AppointmentStatus.options,
      ...CancelReason.options,
      ...['declined', 'unanswered'],
      ...InstallmentCallOutcome.options,
      'photo',
      ...['saturday', 'sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday'],
      ...['same_day', 'days_1_3', 'days_4_7', 'days_8_14', 'days_15_more'],
    ];
    for (const code of codes) expect([code, codeText(code)]).not.toEqual([code, code]);
  });

  it('every report and group has its own', () => {
    for (const key of ReportKey.options) expect(REPORT_TITLE[key]).toMatch(/[\u0621-\u064a]/);
    for (const by of ReportGroupBy.options) {
      expect(`${GROUP_TITLE[by]}${GROUP_HEAD[by]}`).toMatch(/[\u0621-\u064a]/);
    }
  });
});

describe('what a report’s file says', () => {
  it('the branches and doctors it covers, and what does not add up', () => {
    const paper = reportPaper(source());
    expect(paper).toMatchObject({ branches: 'كل الفروع (2)', members: 'كل الأطباء' });
    const { reconciliation } = report();
    if (!reconciliation) throw new Error('no reconciliation');
    const some = reportPaper(
      source({
        report: report({
          coverage: { branches: 1, ofBranches: 2 },
          filters: { ...report().filters, memberIds: ['x'] },
          reconciliation: { ...reconciliation, difference: usd(-100), ok: false },
          unconverted: [{ figure: 'collected', amount: usd(500), count: 2 }],
        }),
        branchNames: ['فرع اعزاز'],
        memberNames: ['د. مثال'],
      }),
    );
    expect(some).toMatchObject({ branches: 'فرع اعزاز', members: 'د. مثال' });
    const heads = some.tables.flatMap((t) => t.columns.map((c) => c.label));
    expect(heads).toContain('فرق غير مفسَّر');
    expect(some.tables.map((t) => t.title)).toContain('بلا سعر صرف يومها، خارج المجاميع');
  });

  it('nothing in the period is said, not left empty', () => {
    const empty = source({ report: report({ groups: [], rowCount: 0 }), sections: new Map() });
    const text = reportHtml(reportPaper(empty), null, options);
    expect(text).toContain('لا شيء في هذه المدة');
  });
});
