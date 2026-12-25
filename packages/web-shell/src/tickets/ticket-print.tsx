// The queue ticket as printed (spec A-05 criteria 14, 15, 40; SCH-28; OD-166, OD-168; contract
// `Ticket`; sheet A05SheetTicket, approved 2026-12-01). `ticketView()` turns the API's ticket into
// what the Ticket component draws: times in the branch's zone, Western digits (OD-20), «نسخة» with
// the reprint's time, «مؤقت» offline. `printTicket()` prints it from a page of its own: a hidden
// iframe holding the app's stylesheets, Vazirmatn (ADR-0034; the print family's first font, loaded
// here only) and the roll's `@page` (80 or 58 mm wide, as long as the ticket: `ticketPrintCss`),
// so the app's own print rules never meet it. With Chrome started with `--kiosk-printing` the
// ticket prints at once to the default printer (docs/process/ticket-printing.md); otherwise the
// print dialog opens, sized to the roll. The page is removed once printing returns. The page
// itself is `../print/print-page.tsx`, shared with the billing prints (A-06-12).

import type { Ticket as ApiTicket } from '@shifa/contracts';
import { Ticket, type TicketProps, ticketPrintCss } from '@shifa/ui';
import { paperInvite } from '../messaging/paper-invite.ts';
import { type PrintOptions, printPage } from '../print/print-page.tsx';

export type { PrintOptions };

export type TicketView = Omit<TicketProps, 'className'>;

/** The shortest page printed, in millimetres: a ticket measured before layout is never cut. */
const MIN_LENGTH_MM = 60;

const pad = (n: number) => String(n).padStart(2, '0');

function partsIn(instant: string, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(instant));
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((p) => p.type === type)?.value ?? 0);
  return {
    date: `${pad(get('day'))}/${pad(get('month'))}/${String(get('year'))}`,
    time: `${pad(get('hour'))}:${pad(get('minute'))}`,
  };
}

/** What the Ticket component draws for an API ticket, in the branch's time zone. */
export function ticketView(ticket: ApiTicket, timeZone: string): TicketView {
  const printed = partsIn(ticket.printedAt, timeZone);
  return {
    // The API sends the branch's width as a key ('58' or '80').
    width: ticket.width === '58' ? 58 : 80,
    variant: ticket.provisional ? 'provisional' : ticket.copy ? 'copy' : 'normal',
    clinic: ticket.clinicName,
    branch: ticket.branchName,
    number: ticket.ticketNumber,
    label: ticket.label,
    ahead: ticket.ahead ?? 0,
    eta: ticket.expectedAt === null ? '—' : partsIn(ticket.expectedAt, timeZone).time,
    url: ticket.url,
    printedAt: `${printed.date} · ${printed.time}`,
    copyAt: ticket.copy ? printed.time : undefined,
    optIn: paperInvite(ticket.optIn),
  };
}

/** Prints one ticket on the roll from its own page; resolves when printing returned. */
export function printTicket(
  ticket: ApiTicket,
  timeZone: string,
  options: PrintOptions = {},
): Promise<void> {
  const view = ticketView(ticket, timeZone);
  return printPage(
    {
      title: String(view.number),
      node: <Ticket {...view} />,
      slot: 'ticket',
      minMm: MIN_LENGTH_MM,
      css: (length) => ticketPrintCss(view.width ?? 80, length),
    },
    options,
  );
}
