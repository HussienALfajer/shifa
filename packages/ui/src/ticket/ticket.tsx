// Ticket «تذكرة الدور» (A-05-01; spec criterion 14, OD-166, OD-168, spike S3), as the owner
// approved the sheet on 2026-12-01 ("Shifa Screens · Clinic web", page "Proposals",
// A05SheetTicket): the queue ticket printed on the thermal roll through the browser, drawn at true
// scale. Printable width 72 mm on an 80 mm roll and 48 mm on 58 mm. Top to bottom: clinic and
// branch, «مؤقت» reverse-boxed when made offline, «نسخة» on a reprint, the number (about 48 pt on
// 80 mm, 40 pt on 58 mm), the doctor's name or the room label (a branch setting), «قبلك» and the
// expected time (never a promise: «~»), the QR of the public page (30 mm, 26 mm; quiet zone of
// four modules), the scan line, the print date and time, and the 10 mm tear-off block S3 found
// necessary. No name, phone or file number.
//
// Always Arabic and right to left, ink on white in both themes (as the printer prints), in the
// print family (Vazirmatn where the print page loads it, ADR-0034). Paper sizes are millimetres:
// they are the roll's, not design values. `ticketPrintCss` sizes the print page to the roll and the ticket.
import type { CSSProperties } from 'react';
import { cn } from '../lib/cn.ts';
import { toWesternDigits } from '../lib/digits.ts';
import { PaperInvite, type PaperInviteData } from '../paper-invite/paper-invite.tsx';
import { QrCode } from '../qr-code/qr-code.tsx';

export type TicketWidth = 80 | 58;
/** normal; provisional («مؤقت», made offline); copy («نسخة», a reprint). */
export type TicketVariant = 'normal' | 'provisional' | 'copy';

export interface TicketProps {
  /** The roll in millimetres (the branch's setting, default 80). */
  width?: TicketWidth | undefined;
  variant?: TicketVariant | undefined;
  clinic: string;
  branch: string;
  /** The queue number («14», or «م17» offline). */
  number: string | number;
  /** The doctor's name with the room, or the room label alone (a branch setting). */
  label: string;
  /** How many are before this number. */
  ahead: number;
  /** "HH:mm", printed as «~10:40». */
  eta: string;
  /** The public status page; without it no QR and no scan line. */
  url?: string | undefined;
  /** «02/12/2026 · 10:22». */
  printedAt: string;
  /** The reprint's time, after «نسخة». */
  copyAt?: string | undefined;
  /** For who never wrote to the clinic on WhatsApp (A-09-06); absent, the ticket is as it was. */
  optIn?: PaperInviteData | undefined;
  className?: string | undefined;
}

/** Per roll: the printable width, the QR, and the number's size from the type scale. */
const ROLL = {
  80: {
    width: '72mm',
    qr: 30,
    invite: 24,
    number: 'calc(var(--shifa-text-size-heading-md) * 2.56)',
  },
  58: {
    width: '48mm',
    qr: 26,
    invite: 21,
    number: 'calc(var(--shifa-text-size-heading-md) * 2.12)',
  },
} as const satisfies Record<
  TicketWidth,
  { width: string; qr: number; invite: number; number: string }
>;

/** The 10 mm tear-off block. */
const TEAR: CSSProperties = { height: '10mm' };

/** CSS pixels in a millimetre (96 dpi). */
const PX_PER_MM = 96 / 25.4;

/** The ticket's printed length in whole millimetres, from its drawn height (the print page). */
export function ticketHeightMm(ticket: Element): number {
  return Math.ceil(ticket.getBoundingClientRect().height / PX_PER_MM);
}

/**
 * The print page's stylesheet: the page as wide as the roll and as long as the ticket
 * (`ticketHeightMm`), no margin, and the screen frame (dashed edge, shadow) dropped on paper.
 * `size` takes two lengths: `80mm auto` is invalid and Chrome drops it. Chrome prints silently
 * with `--kiosk-printing` when the driver's paper size matches [RN-17 §11].
 */
export function ticketPrintCss(width: TicketWidth, heightMm: number): string {
  return [
    `@page { size: ${String(width)}mm ${String(Math.ceil(heightMm))}mm; margin: 0; }`,
    '@media print {',
    '  html, body { margin: 0; padding: 0; background: #fff; }',
    '  [data-slot="ticket"] { border: 0 !important; box-shadow: none !important; }',
    '}',
  ].join('\n');
}

export function Ticket({
  width = 80,
  variant = 'normal',
  clinic,
  branch,
  number,
  label,
  ahead,
  eta,
  url,
  printedAt,
  copyAt,
  optIn,
  className,
}: TicketProps) {
  const roll = ROLL[width];
  const n = toWesternDigits(String(number));
  const provisional = variant === 'provisional';
  const mark = provisional ? ' · مؤقت' : variant === 'copy' ? ' · نسخة' : '';
  const name = `تذكرة الدور ${n} · ${label} · قبلك ${String(ahead)} · الوقت المتوقع ${eta}${mark}`;
  const fact = 'flex flex-col items-center rounded-mark border border-scan-fg p-1';
  return (
    <div
      data-slot="ticket"
      dir="rtl"
      lang="ar"
      role="img"
      aria-label={name}
      style={{ width: roll.width }}
      className={cn(
        'flex flex-col items-center gap-1 border border-dashed border-border-strong bg-scan-bg px-2 pt-3 pb-4 text-center font-print text-scan-fg shadow-card',
        'print:border-0 print:shadow-none',
        className,
      )}
    >
      <div className="text-data font-bold">{clinic}</div>
      <div className="text-caption">{branch}</div>
      <div className="my-1 self-stretch border-t border-dashed border-scan-fg" />
      {provisional && (
        <div
          data-slot="ticket-provisional"
          className="self-stretch bg-scan-fg p-1 text-data font-bold text-scan-bg"
        >
          مؤقت
        </div>
      )}
      {variant === 'copy' && (
        <div className="text-caption font-semibold">
          {copyAt === undefined ? 'نسخة' : `نسخة · ${copyAt}`}
        </div>
      )}
      <div className="text-caption">رقمك</div>
      <div
        data-slot="ticket-number"
        style={{ fontSize: roll.number }}
        className="leading-none font-bold tabular-nums"
      >
        {n}
      </div>
      <div className="text-data font-semibold">{label}</div>
      <div className="grid grid-cols-2 gap-1 self-stretch">
        <div className={fact}>
          <span className="text-caption">قبلك</span>
          <b className="text-body tabular-nums">{ahead}</b>
        </div>
        <div className={fact}>
          <span className="text-caption">الوقت المتوقع</span>
          <b dir="ltr" className="text-body tabular-nums">
            ~{eta}
          </b>
        </div>
      </div>
      {url !== undefined && (
        <>
          <div className="flex justify-center py-1">
            <QrCode value={url} label="رمز QR لمتابعة الدور" printSize={roll.qr} />
          </div>
          <div className="text-caption">امسح الرمز لمتابعة دورك من هاتفك</div>
        </>
      )}
      {provisional && <div className="text-caption">قد يتغيّر الرقم بعد عودة الاتصال</div>}
      {optIn !== undefined && <PaperInvite invite={optIn} size={roll.invite} />}
      <div dir="ltr" className="text-caption tabular-nums">
        {printedAt}
      </div>
      <div
        data-slot="ticket-tear"
        aria-hidden="true"
        style={TEAR}
        className="mt-2 self-stretch border-t border-dashed border-scan-fg"
      />
    </div>
  );
}
