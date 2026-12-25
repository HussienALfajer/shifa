// A report on paper (spec A-12 criterion 29; drawing `A12Sheets`; slice A-12-03): A4 on the clinic's
// letterhead, its figures, then its tables. Unlike a document, it runs to dozens of pages of plain
// rows, so the browser breaks the pages: it repeats every table's heading and counts them.
import type { ReportCell } from '@shifa/contracts';
import { cssText, documentShell, type PageOptions, picture } from './parts.ts';
import type { PaperTable, ReportPaper } from './report-tables.ts';
import { amountText, CURRENCY_SHORT, codeText } from './report-words.ts';
import { bdi, dayText, esc, ltr, momentText } from './text.ts';

/** The look of a paper of rows: a report, a doctor's statement (statement-page.ts). */
export const ROWS_STYLE = `
*{box-sizing:border-box}
html,body{margin:0;padding:0;background:#fff}
body{-webkit-print-color-adjust:exact;print-color-adjust:exact;color:#1d2a26;font-family:'Vazirmatn';font-size:9pt;line-height:1.5;font-variant-numeric:tabular-nums;overflow-wrap:anywhere;text-rendering:geometricPrecision}
.ltr{direction:ltr;unicode-bidi:isolate;white-space:nowrap}
.nb{white-space:nowrap}
.head{display:flex;align-items:center;gap:4mm;padding-bottom:3mm;border-bottom:.6mm solid #1f6f5c}
.head .clinic{flex:1;min-width:0}
.head img{display:block;height:14mm;max-width:34mm;object-fit:contain}
.head b{display:block;font-size:13pt;line-height:1.3}
.head span{display:block;font-size:8.5pt}
.head .made{text-align:end}
h1{margin:4mm 0 1mm;font-size:15pt;line-height:1.4}
h2{margin:6mm 0 2mm;font-size:11pt;line-height:1.4;break-after:avoid}
.meta{display:flex;flex-wrap:wrap;gap:0 5mm;color:#5b6a63}
.figs{display:grid;gap:2mm;margin-top:4mm}
.figs div{padding:2mm 3mm;border:.25mm solid #76857e;break-inside:avoid}
.figs span{display:block;color:#5b6a63;font-size:8.5pt}
.figs b{font-size:11pt}
table{width:100%;border-collapse:collapse}
.first{margin-top:5mm}
thead{display:table-header-group}
tfoot{display:table-row-group}
tr{break-inside:avoid}
th,td{padding:1.2mm 1.5mm;text-align:start;vertical-align:top;border-bottom:.2mm solid #e6dfcf}
th{border-bottom:.4mm solid #1d2a26;font-weight:700;background:#fff}
tfoot td{border-top:.4mm solid #1d2a26;border-bottom:0;font-weight:700}
.none{color:#5b6a63}
`;

/** A cell with nothing in it. */
export const EMPTY = '<span class="none">—</span>';

export function cellHtml(cell: ReportCell): string {
  if (cell.money !== undefined) {
    return `<span class="nb">${ltr(amountText(cell.money))} ${CURRENCY_SHORT[cell.money.currency]}</span>`;
  }
  if (cell.count !== undefined) return ltr(String(cell.count));
  if (cell.percent !== undefined) return ltr(`${cell.percent}%`);
  if (cell.date !== undefined) return ltr(dayText(cell.date));
  if (cell.code !== undefined) return esc(codeText(cell.code));
  if (cell.text === undefined) return EMPTY;
  // A document's number or a phone stays on one line; words may break.
  return /^[\d +-]+$/.test(cell.text) ? ltr(cell.text) : bdi(cell.text);
}

/** `named`: the page's own title says it already. */
function tableHtml(table: PaperTable, named: boolean): string {
  const row = (cells: readonly ReportCell[], blank: string) =>
    `<tr>${cells
      .map((c) => {
        const html = cellHtml(c);
        return `<td>${html === EMPTY ? blank : html}</td>`;
      })
      .join('')}</tr>`;
  const body =
    table.rows.length === 0
      ? `<tr><td class="none" colspan="${String(table.columns.length)}">لا شيء في هذه المدة</td></tr>`
      : table.rows.map((r) => row(r, EMPTY)).join('');
  return `${named ? '' : `<h2>${esc(table.title)}</h2>`}<table${named ? ' class="first"' : ''}><thead><tr>${table.columns
    .map((c) => `<th>${esc(c.label)}</th>`)
    .join('')}</tr></thead><tbody>${body}</tbody>${
    table.total ? `<tfoot>${row(table.total, '')}</tfoot>` : ''
  }</table>`;
}

const periodHtml = (paper: ReportPaper): string =>
  paper.from === null || paper.to === null
    ? `حتى ${momentText(paper.madeAt, paper.timeZone)}`
    : paper.from === paper.to
      ? ltr(dayText(paper.from))
      : `${ltr(dayText(paper.from))} – ${ltr(dayText(paper.to))}`;

/** The same in a margin of the page, which holds plain text: a date keeps its own direction. */
function periodText({ from, to }: ReportPaper): string {
  const day = (d: string) => `\u2066${dayText(d)}\u2069`;
  if (from === null || to === null) return '';
  return ` · ${from === to ? day(from) : `${day(from)} – ${day(to)}`}`;
}

/** The margins hold what the paper is and «صفحة 1 من 9», which only the browser can count. */
export const marginsCss = (name: string): string => {
  const box = "font-family:'Vazirmatn';font-size:8pt;direction:rtl;color:#1d2a26";
  const line = 'border-top:.25mm solid #76857e;padding-top:1.5mm;vertical-align:top';
  return `@page{size:210mm 297mm;margin:12mm 14mm 16mm;@bottom-right{content:${cssText(name)};${box};${line};text-align:right;width:70%}@bottom-left{content:"صفحة " counter(page) " من " counter(pages);${box};${line};text-align:left;width:30%}}`;
};

/** The letterhead, with when it was made and by whom. */
export function letterheadHtml(
  paper: Pick<ReportPaper, 'clinic' | 'madeAt' | 'timeZone' | 'maker'>,
  logo: string | null,
): string {
  const { clinic } = paper;
  const url = picture(logo);
  const said = [
    ...[clinic.secondLine, clinic.address].filter((t) => t !== null).map(bdi),
    ...clinic.phones.map(ltr),
  ].join(' · ');
  return `<div class="head">${url === null ? '' : `<img src="${url}" alt="">`}<div class="clinic"><b>${bdi(clinic.name)}</b>${
    said === '' ? '' : `<span>${said}</span>`
  }</div><div class="made"><span>أُعدّ ${momentText(paper.madeAt, paper.timeZone)}</span><span>${bdi(paper.maker)}</span></div></div>`;
}

/** The whole page. Its title names the report only: a PDF keeps it. */
export function reportHtml(
  paper: ReportPaper,
  logo: string | null,
  { fontCss }: PageOptions,
): string {
  const figures = paper.figures
    .map(({ label, value }) => `<div><span>${esc(label)}</span><b>${cellHtml(value)}</b></div>`)
    .join('');
  // One line of them, or two of the same length.
  const count = paper.figures.length;
  const across = count <= 5 ? count : Math.ceil(count / 2);
  const meta = [
    periodHtml(paper),
    bdi(paper.branches),
    bdi(paper.members),
    esc(paper.currency),
  ].map((m) => `<span>${m}</span>`);
  return documentShell(
    paper.title,
    `${fontCss}\n${marginsCss(`${paper.title}${periodText(paper)}`)}${ROWS_STYLE}`,
    `${letterheadHtml(paper, logo)}<h1>${esc(paper.title)}</h1><div class="meta">${meta.join('')}</div>${
      count === 0
        ? ''
        : `<div class="figs" style="grid-template-columns:repeat(${String(across)},1fr)">${figures}</div>`
    }${paper.tables.map((t) => tableHtml(t, t.title === paper.title)).join('')}`,
  );
}
