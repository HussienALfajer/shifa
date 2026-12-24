// A report as an Excel file (spec A-12 criterion 28; ADR-0062; slice A-12-03), written only: no
// spreadsheet is ever read. Every sheet goes right to left; the first says what the file is.
// * Text is stored as text, whatever it begins with: `=1+1` is a name, never a formula.
// * An amount is a number with its currency in the column after it; a date is a date.
import { setImmediate } from 'node:timers/promises';
import type { ReportCell } from '@shifa/contracts';
import { type Currency, minorToMajor } from '@shifa/money';
import { codeText, type PaperTable, type ReportPaper } from '@shifa/print-templates';
import writeExcel, { type CellObject, type Row } from 'write-excel-file/node';

export const REPORT_WRITER = Symbol('REPORT_WRITER');
/** Behind an interface, so that another library may take its place (ADR-0062). */
export interface ReportWriter {
  write(paper: ReportPaper): Promise<Buffer>;
}

const AMOUNT = '#,##0.00';
const DAY = 'yyyy-mm-dd';
const MOMENT = 'yyyy-mm-dd hh:mm';
/** What Excel takes in a name of a sheet. */
const SHEET_NAME = 31;
/** The longest text of a cell. */
const CELL_TEXT = 32_767;

/** Text without what XML cannot hold: control characters and halves of a pair. */
const clean = (value: string): string =>
  value
    .toWellFormed()
    .replace(/[\p{Cc}\ufffe\uffff]/gu, (c) => (c === '\n' || c === '\t' ? c : ''))
    .slice(0, CELL_TEXT);

const text = (value: string): CellObject => ({ type: String, value: clean(value) });
const head = (value: string): CellObject => ({ ...text(value), fontWeight: 'bold' });
const amountOf = (currency: Currency, minor: string): CellObject => ({
  type: Number,
  // Two digits after the point: exact in a spreadsheet's number far past any clinic's money.
  value: Number(minorToMajor(currency, BigInt(minor))),
  format: AMOUNT,
});
const day = (value: string): CellObject => ({
  type: Date,
  value: new Date(`${value}T00:00:00Z`),
  format: DAY,
});

/** The moment as the clinic's clock shows it: a spreadsheet knows no zone. */
function moment(at: string, timeZone: string): CellObject {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(at));
  const of = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? '';
  const shown = `${of('year')}-${of('month')}-${of('day')}T${of('hour')}:${of('minute')}:00Z`;
  return { type: Date, value: new Date(shown), format: MOMENT };
}

/** One cell, or two for an amount. */
function cellsOf(cell: ReportCell, type: string): Row {
  if (type === 'money') {
    const { money } = cell;
    return money ? [amountOf(money.currency, money.minor), text(money.currency)] : [null, null];
  }
  if (cell.count !== undefined) return [{ type: Number, value: cell.count }];
  if (cell.percent !== undefined) return [{ type: Number, value: Number(cell.percent) }];
  if (cell.date !== undefined) return [day(cell.date)];
  if (cell.code !== undefined) return [text(codeText(cell.code))];
  return [cell.text === undefined ? null : text(cell.text)];
}

/** The heading beside an amount: «العملة», or «عملة الأصل» where there are several. */
const currencyHead = (table: PaperTable, label: string): string =>
  table.columns.filter((c) => c.type === 'money').length > 1 ? `عملة ${label}` : 'العملة';

function sheetOf(table: PaperTable) {
  const { columns } = table;
  const heading = columns.flatMap((c) =>
    c.type === 'money'
      ? [head(c.label), head(currencyHead(table, c.label))]
      : [head(c.type === 'percent' ? `${c.label} (%)` : c.label)],
  );
  const line = (cells: readonly ReportCell[]) =>
    columns.flatMap((c, i) => cellsOf(cells[i] ?? {}, c.type));
  return {
    data: [
      heading,
      ...table.rows.map(line),
      // «المجموع» stands in the first column, whatever the column holds.
      ...(table.total ? [[head('المجموع'), ...line(table.total).slice(1)]] : []),
    ],
    columns: columns.flatMap((c) =>
      c.type === 'money' ? [{ width: 16 }, { width: 12 }] : [{ width: 22 }],
    ),
    stickyRowsCount: 1,
  };
}

function about(paper: ReportPaper): Row[] {
  const { from, to } = paper;
  return [
    [head('التقرير'), text(paper.title)],
    [head('العيادة'), text(paper.clinic.name)],
    ...(from === null || to === null
      ? []
      : [
          [head('من'), day(from)],
          [head('إلى'), day(to)],
        ]),
    [head('الفروع'), text(paper.branches)],
    [head('الأطباء'), text(paper.members)],
    [head('العملة'), text(paper.currency)],
    [head('أعدّه'), text(paper.maker)],
    [head('الوقت'), moment(paper.madeAt, paper.timeZone)],
    [head('الصفوف'), { type: Number, value: paper.count }],
  ];
}

/** The figures, one line each: an amount with its currency beside it, a count or a rate alone. */
const figuresSheet = (paper: ReportPaper) => ({
  data: [
    [head('البيان'), head('القيمة'), head('العملة')],
    ...paper.figures.map(({ label, value }) => [
      text(value.percent === undefined ? label : `${label} (%)`),
      ...cellsOf(value, value.money ? 'money' : 'count'),
    ]),
  ],
  columns: [{ width: 28 }, { width: 16 }, { width: 12 }],
  stickyRowsCount: 1,
});

/** Names of sheets are unlike, short and without the signs Excel keeps for itself. */
function namesOf(tables: readonly { sheet: string }[]): string[] {
  const used = new Set<string>();
  return tables.map(({ sheet }) => {
    const plain = sheet.replace(/[[\]:*?/\\]/g, ' ').slice(0, SHEET_NAME);
    let name = plain;
    for (let n = 2; used.has(name); n += 1) {
      const end = ` ${String(n)}`;
      name = `${plain.slice(0, SHEET_NAME - end.length)}${end}`;
    }
    used.add(name);
    return name;
  });
}

/**
 * One file at a time in the process, whichever clinic asked: a sheet is built in one go on the main
 * thread (some 2 s at 50,000 rows), so several together would hold up every clinic's requests.
 */
export class ExcelReportWriter implements ReportWriter {
  #last: Promise<unknown> = Promise.resolve();

  write(paper: ReportPaper): Promise<Buffer> {
    // Requests that waited get their turn between two files.
    const made = this.#last.then(() => setImmediate()).then(() => this.#file(paper));
    this.#last = made.catch(() => undefined);
    return made;
  }

  #file(paper: ReportPaper): Promise<Buffer> {
    const [groups, ...others] = paper.tables;
    const sheets = [
      { sheet: 'عن الملف', data: about(paper), columns: [{ width: 14 }, { width: 48 }] },
      ...(groups ? [{ sheet: groups.sheet, ...sheetOf(groups) }] : []),
      ...(paper.figures.length > 0 ? [{ sheet: 'الأرقام', ...figuresSheet(paper) }] : []),
      ...others.map((t) => ({ sheet: t.sheet, ...sheetOf(t) })),
    ];
    const names = namesOf(sheets);
    const file = writeExcel(
      sheets.map((s, i) => ({ ...s, sheet: names[i] ?? s.sheet, rightToLeft: true })),
    );
    return file.toBuffer();
  }
}
