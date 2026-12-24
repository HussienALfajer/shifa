// A doctor's statement on paper (spec A-12 criterion 19; slice A-12-06): the server's figures and none
// other, a typed text stays text, and an unfinished statement says so and is not signed.
import { describe, expect, it } from 'vitest';
import { fontCss, statementHtml } from '../src/index.ts';
import { paperOf, statement } from './statement-fixtures.ts';

const options = { fontCss: fontCss((n) => n) };
const NASTY = `"><script>alert(1)</script></style><img src=x onerror=alert(1)>'&}body{display:none}`;
const styleOf = (text: string) => text.slice(text.indexOf('<style>'), text.indexOf('</style>'));
/** What a person reads: no style, no tag, no mark of direction. */
const wordsOf = (html: string) =>
  html
    .slice(html.indexOf('</style>'))
    .replace(/<[^>]+>/g, ' ')
    .replace(/[\u200E\u200F\u2066-\u2069]/g, '')
    .replace(/\s+/g, ' ');
const said = (over: Parameters<typeof paperOf>[0] = {}) =>
  wordsOf(statementHtml(paperOf(over), options));

describe('a doctor’s statement on paper', () => {
  it('a typed text stays text in every place it prints one', () => {
    const plain = paperOf();
    const { lines, adjustments, payouts } = plain.statement;
    const nasty = {
      ...plain,
      clinicName: NASTY,
      maker: NASTY,
      statement: {
        ...plain.statement,
        name: NASTY,
        lines: lines.map((l) => ({ ...l, patientName: NASTY, service: NASTY })),
        adjustments: adjustments.map((a) => ({ ...a, patientName: NASTY, service: NASTY })),
        payouts: (payouts ?? []).map((p) => ({ ...p, note: NASTY })),
        approval: { byName: NASTY, at: '2026-12-02T22:30:00.000Z' },
      },
    };
    const text = statementHtml(nasty, options);
    expect(text).not.toMatch(/<script>alert|onerror=alert\(1\)>|<img src=x/);
    // The clinic, the maker, the doctor, who approved; 3 lines and 1 adjustment twice; 3 notes.
    expect(text.match(/&lt;script&gt;/g)).toHaveLength(4 + 8 + 3);
    expect(styleOf(text)).toBe(styleOf(statementHtml(plain, options)));
  });

  it('prints the total the server sent, though the lines add up to another', () => {
    const words = said();
    expect(words).toMatch(/المستحق \S*1,002\.44/);
    expect(words).toMatch(/الباقي \S*502\.44/);
    expect(words).not.toContain('120.03');
  });

  it('the day of the approval is the clinic’s, not the server’s', () => {
    expect(said()).toMatch(/الموافقة: .+ · +03\/12\/2026/);
  });

  it('a reversed payout is struck out and its reversal says why', () => {
    const html = statementHtml(paperOf(), options);
    expect(html.match(/class="off"/g)).toHaveLength(1);
    expect(wordsOf(html)).toContain('عكس دفعة · سُلّمت لشخص آخر');
  });

  it('the payment that closed it says its fraction', () => {
    const { payouts } = statement();
    const closing = (payouts ?? [])
      .slice(0, 1)
      .map((p) => ({ ...p, fraction: { currency: 'USD' as const, minor: '44' } }));
    expect(said({ payouts: closing })).toMatch(/الكسر \S*0\.44/);
    expect(said()).not.toContain('الكسر');
  });

  it('what is carried in stands among the adjustments', () => {
    const words = said();
    expect(words).toContain('تسويات من أشهر سابقة');
    expect(words).toContain('سالب منقول من شهر سابق');
  });

  it('signed only when it is approved', () => {
    expect(said()).toContain('توقيع الطبيب بالاستلام');
    // As the API answers before the approval: zero, never «nothing left».
    const none = { currency: 'USD', minor: '0' } as const;
    const ready = {
      state: 'ready' as const,
      approval: null,
      payouts: [],
      paid: none,
      remaining: none,
    };
    expect(said(ready)).toContain('لم يوافق عليه المالك بعد');
    expect(said(ready)).not.toContain('توقيع');
    expect(said(ready)).not.toContain('الباقي');
    expect(said({ ...ready, state: 'open' })).toContain('غير نهائي: الشهر لم ينتهِ');
  });

  it('a negative one says that it is carried to the next month', () => {
    const { ladder } = statement();
    const words = said({ ladder: { ...ladder, total: { currency: 'USD', minor: '-4000' } } });
    expect(words).toMatch(/يُنقل إلى الشهر التالي \S*[-−]\S*40/);
  });
});
