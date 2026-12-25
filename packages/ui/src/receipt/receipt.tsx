// Receipt «الإيصال» (A-06-01), as the owner approved the sheet on 2026-12-11 ("Shifa Screens ·
// Clinic web", page "Proposals", A06SheetReceipt): the printed receipt, part payment, refund,
// deposit, invoice and Z report, drawn at true scale. Printable 72 mm on an 80 mm roll, 48 mm on
// 58 mm; A5 (148 mm) for the full invoice with its plan, A4 (210 mm) for the Z report. Top to
// bottom: the clinic's logo when it has one (A-08 criterion 32, sheet A08Receipts), clinic and branch, «نسخة · طُبعت 11:20» reverse-boxed on a reprint, «دون اتصال · سعر
// آخر مزامنة 09:05» when made offline, the title with the number, then the lines the screen
// builds from the print route (criterion 31: every tender and change line in its currency and
// rate, rounding, what remains; the rates and their time at the foot; criterion 25 for the Z
// report's table), and the tear-off block on a roll.
//
// Always Arabic and right to left, ink on white in both themes (as the printer prints), in the
// print family; sent to the printer as an image so the Arabic letters stay joined (gap 34, A-05's
// ticket frame). Paper sizes are millimetres: they are the paper's, not design values.
import type { CSSProperties } from 'react';
import { cn } from '../lib/cn.ts';
import { PaperInvite, type PaperInviteData } from '../paper-invite/paper-invite.tsx';

export type ReceiptWidth = 80 | 58 | 'a5' | 'a4';

/** One line of the document, top to bottom. */
export type ReceiptLine =
  /** A label and its value on one line; `strong` for totals. */
  | { kind: 'row'; label: string; value: string; strong?: boolean | undefined }
  /** A detail under the row above («بسعر 145.25، يعادل 1,452.50 ل.س»). */
  | { kind: 'detail'; text: string }
  /** A section heading («المقبوض»). */
  | { kind: 'section'; text: string }
  /** A dashed rule. */
  | { kind: 'rule' }
  /** A centred note (the rates line, «شكرًا لزيارتكم.»). */
  | { kind: 'note'; text: string }
  /** A table: the invoice's services, the Z report's figures per currency. */
  | {
      kind: 'table';
      /** The column heads; the first is the row labels' column (may be empty). */
      head: readonly string[];
      rows: readonly { cells: readonly string[]; strong?: boolean | undefined }[];
      /** What the table is, for screen readers («لكل عملة»). */
      caption: string;
    };

export interface ReceiptProps {
  /** The paper: an 80 mm roll (default, from the branch's ticket width), 58 mm, A5 or A4. */
  width?: ReceiptWidth | undefined;
  /** The clinic's logo as a picture the page holds already (a `data:` URL); none by default. */
  logo?: string | undefined;
  clinic: string;
  /** «فرع الشهباء · حلب». */
  branch: string;
  /** «إيصال», «إيصال مؤقت», «إيصال استرداد», «فاتورة», «تقرير Z · صندوق …». */
  title: string;
  /** The number after the title («2026-000185», «7»), kept left to right inside the Arabic line. */
  number?: string | undefined;
  /** A reprint: the time it was printed again («11:20»). */
  copyAt?: string | undefined;
  /** Made offline: the time of the rates used («09:05»). */
  offlineRatesAt?: string | undefined;
  lines: readonly ReceiptLine[];
  /** For who never wrote to the clinic on WhatsApp (A-09-06): last on the receipt. */
  optIn?: PaperInviteData | undefined;
  className?: string | undefined;
}

/** The printable width per paper, and whether it is a roll (tear-off block, tight type). */
const PAPER = {
  80: { width: '72mm', roll: true },
  58: { width: '48mm', roll: true },
  a5: { width: '148mm', roll: false },
  a4: { width: '210mm', roll: false },
} as const satisfies Record<ReceiptWidth, { width: string; roll: boolean }>;

/** The 10 mm tear-off block of a roll. */
const TEAR: CSSProperties = { height: '10mm' };
/** A thermal head prints black alone: the logo is shown as it comes out, on every paper. */
const LOGO: CSSProperties = { filter: 'grayscale(1) contrast(1.15)' };

/**
 * The print page's stylesheet: a roll as wide as the paper and as long as the receipt
 * (`ticketHeightMm`); A5 and A4 by name. No margin; the screen frame dropped on paper.
 */
export function receiptPrintCss(width: 80 | 58, heightMm: number): string;
export function receiptPrintCss(width: 'a5' | 'a4'): string;
export function receiptPrintCss(width: ReceiptWidth, heightMm?: number): string {
  // A roll needs both lengths: `80mm auto` or `80mm 0mm` is dropped and prints on Letter.
  const size =
    typeof width === 'number'
      ? `${String(width)}mm ${String(Math.max(1, Math.ceil(heightMm ?? 1)))}mm`
      : width.toUpperCase();
  return [
    `@page { size: ${size}; margin: 0; }`,
    '@media print {',
    '  html, body { margin: 0; padding: 0; background: #fff; }',
    '  [data-slot="receipt"] { border: 0 !important; box-shadow: none !important; }',
    '}',
  ].join('\n');
}

export function Receipt({
  width = 80,
  logo,
  clinic,
  branch,
  title,
  number,
  copyAt,
  offlineRatesAt,
  lines,
  optIn,
  className,
}: ReceiptProps) {
  const paper = PAPER[width];
  const text = paper.roll ? 'text-caption' : 'text-data';
  const banner = 'self-stretch bg-scan-fg p-1 text-center text-data font-bold text-scan-bg';
  return (
    <div
      data-slot="receipt"
      data-width={String(width)}
      dir="rtl"
      lang="ar"
      role="document"
      aria-label={number === undefined ? title : `${title} ${number}`}
      style={{ width: paper.width }}
      className={cn(
        'flex flex-col items-stretch border border-dashed border-border-strong bg-scan-bg text-start font-print text-scan-fg shadow-card',
        paper.roll ? 'gap-1 px-2 pt-3 pb-4' : 'gap-2 p-8',
        'print:border-0 print:shadow-none',
        className,
      )}
    >
      <div className="flex flex-col items-center gap-1 text-center">
        {logo !== undefined && (
          // The name under it says whose it is.
          <img
            data-slot="receipt-logo"
            src={logo}
            alt=""
            style={LOGO}
            className="h-12 max-w-full object-contain"
          />
        )}
        <span className="text-data leading-snug font-bold">{clinic}</span>
        <span className="text-caption">{branch}</span>
      </div>
      {copyAt !== undefined && (
        <div data-slot="receipt-copy" className={banner}>
          نسخة · طُبعت {copyAt}
        </div>
      )}
      {offlineRatesAt !== undefined && (
        <div data-slot="receipt-offline" className={banner}>
          دون اتصال · سعر آخر مزامنة {offlineRatesAt}
        </div>
      )}
      <div className="text-center text-data font-bold">
        {title}
        {number !== undefined && (
          <>
            {' '}
            <bdi dir="ltr" className="tabular-nums">
              {number}
            </bdi>
          </>
        )}
      </div>
      {lines.map((line, i) => (
        // The lines are a fixed document: their order is their identity.
        <Line key={i} line={line} text={text} narrow={width === 58} />
      ))}
      {optIn !== undefined && <PaperInvite invite={optIn} size={width === 58 ? 21 : 24} />}
      {paper.roll && (
        <div
          data-slot="receipt-tear"
          aria-hidden="true"
          style={TEAR}
          className="mt-2 border-t border-dashed border-scan-fg"
        />
      )}
    </div>
  );
}

/** `narrow`: a long value goes under its label, not over it. */
function Line({ line, text, narrow }: { line: ReceiptLine; text: string; narrow: boolean }) {
  switch (line.kind) {
    case 'row':
      return (
        <div
          className={cn(
            'flex items-baseline justify-between gap-2 leading-normal',
            narrow && 'flex-wrap gap-y-0',
            line.strong === true ? 'text-data' : text,
          )}
        >
          <span className={narrow ? 'max-w-full' : 'shrink-0'}>{line.label}</span>
          <b
            className={cn(
              'min-w-0 text-end tabular-nums',
              narrow && 'ms-auto max-w-full',
              line.strong === true ? 'font-bold' : 'font-semibold',
            )}
          >
            {line.value}
          </b>
        </div>
      );
    case 'detail':
      return <div className={cn('ps-3 leading-snug', text)}>{line.text}</div>;
    case 'section':
      return <div className="mt-1 text-caption font-bold">{line.text}</div>;
    case 'rule':
      return <div className="my-1 border-t border-dashed border-scan-fg" />;
    case 'note':
      return <div className={cn('text-center leading-normal', text)}>{line.text}</div>;
    case 'table':
      return (
        <table className={cn('w-full border-collapse border-t border-scan-fg', text)}>
          <caption className="sr-only">{line.caption}</caption>
          <thead>
            <tr>
              {line.head.map((h, i) =>
                // An empty corner above the row headers is a plain cell, not a header.
                h === '' ? (
                  <td key={i} className="border-b border-scan-fg p-1" />
                ) : (
                  <th
                    key={i}
                    scope="col"
                    className={cn(
                      'border-b border-scan-fg p-1 font-bold',
                      i === 0 ? 'text-start' : 'text-end',
                    )}
                  >
                    {h}
                  </th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {line.rows.map((row, r) => (
              <tr key={r} className={cn(row.strong === true && 'font-bold')}>
                {row.cells.map((cell, i) =>
                  i === 0 ? (
                    <th
                      key={i}
                      scope="row"
                      className={cn(
                        'border-b border-scan-fg p-1 text-start',
                        row.strong === true ? 'font-bold' : 'font-normal',
                      )}
                    >
                      {cell}
                    </th>
                  ) : (
                    <td key={i} className="border-b border-scan-fg p-1 text-end tabular-nums">
                      {cell}
                    </td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      );
  }
}
