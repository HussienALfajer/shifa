// A doctor's monthly statement on paper (spec A-12 criterion 19; drawing `A12Sheets`; slice A-12-06):
// A4 with the clinic's name, the figures, every amount collected with what the patient paid in their
// own currency, the payments and where the doctor and the owner sign. It runs to as many pages as its
// lines need: the browser breaks them, as a report's (report-page.ts).
import type { CommissionRule, Money, Payout, ReportCell, Statement } from '@shifa/contracts';
import { documentShell, type PageOptions } from './parts.ts';
import { cellHtml, EMPTY, letterheadHtml, marginsCss, ROWS_STYLE } from './report-page.ts';
import { bdi, dayText, esc, ltr } from './text.ts';

export interface StatementPaper {
  /** With all its lines. */
  statement: Statement;
  clinicName: string;
  maker: string;
  madeAt: string;
}

/** What the paper is, on each of its pages; never whose. */
const NAME = 'كشف حصة طبيب';
/** Every clinic keeps its months in this zone (OD-62, the server's months). */
const ZONE = 'Asia/Damascus';

const STYLE = `
th{white-space:nowrap}
.sign{display:flex;justify-content:space-between;gap:10mm;margin-top:14mm;break-inside:avoid}
.sign span{flex:0 0 60mm;border-top:.25mm solid #1d2a26;padding-top:1mm;text-align:center}
.off{text-decoration:line-through}
.note{display:block;color:#5b6a63;font-size:8.5pt}
`;

const MONTH = new Intl.DateTimeFormat('ar-SY-u-nu-latn', {
  timeZone: 'UTC',
  month: 'long',
  year: 'numeric',
});
const monthText = (month: string): string => esc(MONTH.format(new Date(`${month}-01T00:00:00Z`)));

const DAY = new Intl.DateTimeFormat('en-CA', {
  timeZone: ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});
const dayOf = (at: string): string => ltr(dayText(DAY.format(new Date(at))));

const money = (m: Money): string => cellHtml({ money: m });
const isZero = ({ minor }: Money): boolean => /^-?0+$/.test(minor);
/** An amount taken off is written with its sign. */
const minus = (m: Money): Money => (isZero(m) ? m : { ...m, minor: `-${m.minor}` });

const LAB = {
  off: 'المخبر على العيادة',
  full: 'بعد تكلفة المخبر',
} as const;

function ruleHtml(rules: readonly CommissionRule[]): string {
  if (rules.length === 0) return 'لا قاعدة حصة';
  return rules
    .map((r) => {
      const lab =
        r.lab === 'percent' ? `بعد ${ltr(r.labPct ?? '')} بالمئة من تكلفة المخبر` : LAB[r.lab];
      return `النسبة ${ltr(r.pct)} بالمئة من ${ltr(dayText(r.effectiveFrom))}، ${lab}`;
    })
    .join('؛ ثم ');
}

const row = (cells: readonly string[]): string =>
  `<tr>${cells.map((c) => `<td>${c}</td>`).join('')}</tr>`;

function table(
  heads: readonly string[],
  rows: readonly (readonly string[])[],
  { title, foot }: { title?: string; foot?: readonly string[] } = {},
): string {
  return `${title === undefined ? '' : `<h2>${esc(title)}</h2>`}<table${
    title === undefined ? ' class="first"' : ''
  }><thead><tr>${heads.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows
    .map(row)
    .join('')}</tbody>${foot === undefined ? '' : `<tfoot>${row(foot)}</tfoot>`}</table>`;
}

function linesHtml({ lines, ladder }: Statement): string {
  if (lines.length === 0) return '';
  return table(
    ['المريض', 'العمل', 'التاريخ', 'المقبوض', 'المخبر', 'بالمئة', 'الحصة', 'الأصل'],
    lines.map((l) => [
      l.patientName === null ? EMPTY : bdi(l.patientName),
      bdi(l.service),
      ltr(dayText(l.on)),
      money(l.collected),
      isZero(l.labCost) ? EMPTY : money(l.labCost),
      l.pct === null ? EMPTY : ltr(l.pct),
      money(l.share),
      money(l.own),
    ]),
    {
      foot: [
        'المجموع',
        '',
        '',
        money(ladder.collected),
        money(ladder.labCost),
        '',
        money(ladder.own),
        '',
      ],
    },
  );
}

const CAUSE = {
  refund: 'استرداد',
  late_receipt: 'إيصال متأخر',
  reduction: 'تخفيض فاتورة',
  lab_cost: 'تكلفة مخبر',
} as const;

/** What stands between the lines' share and what is due. */
function adjustmentsHtml({ adjustments, ladder }: Statement): string {
  const carried = isZero(ladder.carriedIn)
    ? []
    : [['سالب منقول من شهر سابق', '', '', '', money(ladder.carriedIn)]];
  if (adjustments.length === 0 && carried.length === 0) return '';
  return table(
    ['السبب', 'المريض', 'العمل', 'لشهر', 'المبلغ'],
    [
      ...adjustments.map((a) => [
        `${CAUSE[a.causeKey]} ${ltr(dayText(a.on))}`,
        a.patientName === null ? EMPTY : bdi(a.patientName),
        bdi(a.service),
        monthText(a.month),
        money(a.amount),
      ]),
      ...carried,
    ],
    { title: 'تسويات من أشهر سابقة', foot: ['المستحق', '', '', '', money(ladder.total)] },
  );
}

function payoutsHtml({ payouts, remaining }: Statement): string {
  if (payouts === null || payouts.length === 0) return '';
  const line = (p: Payout) => {
    const amount = money(p.amount);
    const reversed = p.reversedBy !== null;
    const said = [
      ...(p.reverses === null ? [] : ['عكس دفعة']),
      ...(p.note === null ? [] : [bdi(p.note)]),
      // What the last payment leaves or adds: without it the payments do not come to what was due.
      ...(isZero(p.fraction) ? [] : [`الكسر ${money(p.fraction)}`]),
    ].join(' · ');
    return [
      dayOf(p.at),
      `${reversed ? `<span class="off">${amount}</span>` : amount}${
        said === '' ? '' : `<span class="note">${said}</span>`
      }`,
      p.amount.currency === p.baseEquivalent.currency ? EMPTY : ltr(p.rate),
      money(p.baseEquivalent),
    ];
  };
  return table(['التاريخ', 'المبلغ', 'السعر', 'ما يعادله'], payouts.map(line), {
    title: 'الدفعات',
    ...(remaining === null ? {} : { foot: ['الباقي', '', '', money(remaining)] }),
  });
}

/** The whole page. */
export function statementHtml(
  { statement: s, clinicName, maker, madeAt }: StatementPaper,
  { fontCss }: PageOptions,
): string {
  const { ladder } = s;
  const clinic = {
    name: clinicName,
    secondLine: null,
    footer: null,
    address: null,
    phones: [],
    logo: null,
  };
  const figures: [string, ReportCell][] = [
    ['المقبوض', { money: ladder.collected }],
    ['تكلفة المخبر', { money: minus(ladder.labCost) }],
    [
      ladder.total.minor.startsWith('-') ? 'يُنقل إلى الشهر التالي' : 'المستحق',
      { money: ladder.total },
    ],
    // Before the approval the server says zero: nothing is owed yet, which is not «nothing left».
    ...(s.remaining === null || s.approval === null
      ? []
      : ([['الباقي', { money: s.remaining }]] as [string, ReportCell][])),
  ];
  const approved =
    s.approval === null
      ? s.state === 'open'
        ? 'غير نهائي: الشهر لم ينتهِ'
        : 'لم يوافق عليه المالك بعد'
      : `الموافقة: ${s.approval.byName === null ? 'المالك' : bdi(s.approval.byName)} · ${dayOf(s.approval.at)}`;
  const meta = [monthText(s.month), ruleHtml(s.rules), approved]
    .map((m) => `<span>${m}</span>`)
    .join('');
  return documentShell(
    NAME,
    `${fontCss}\n${marginsCss(NAME)}${ROWS_STYLE}${STYLE}`,
    `${letterheadHtml({ clinic, madeAt, timeZone: ZONE, maker }, null)}<h1>كشف ${bdi(s.name)}</h1><div class="meta">${meta}</div><div class="figs" style="grid-template-columns:repeat(${String(figures.length)},1fr)">${figures
      .map(([label, value]) => `<div><span>${esc(label)}</span><b>${cellHtml(value)}</b></div>`)
      .join('')}</div>${linesHtml(s)}${adjustmentsHtml(s)}${payoutsHtml(s)}${
      s.approval === null
        ? ''
        : '<div class="sign"><span>توقيع الطبيب بالاستلام</span><span>توقيع المالك</span></div>'
    }`,
  );
}
