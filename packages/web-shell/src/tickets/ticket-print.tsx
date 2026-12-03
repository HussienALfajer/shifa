// The queue ticket as printed (spec A-05 criteria 14, 15, 40; SCH-28; OD-166, OD-168; contract
// `Ticket`; sheet A05SheetTicket, approved 2026-12-01). `ticketView()` turns the API's ticket into
// what the Ticket component draws: times in the branch's zone, Western digits (OD-20), «نسخة» with
// the reprint's time, «مؤقت» offline. `printTicket()` prints it from a page of its own: a hidden
// iframe holding the app's stylesheets, Vazirmatn (ADR-0034; the print family's first font, loaded
// here only) and the roll's `@page` (80 or 58 mm wide, as long as the ticket: `ticketPrintCss`),
// so the app's own print rules never meet it. With Chrome started with `--kiosk-printing` the
// ticket prints at once to the default printer (docs/process/ticket-printing.md); otherwise the
// print dialog opens, sized to the roll. The page is removed once printing returns.

import arabic400 from '@fontsource/vazirmatn/files/vazirmatn-arabic-400-normal.woff2?url';
import arabic600 from '@fontsource/vazirmatn/files/vazirmatn-arabic-600-normal.woff2?url';
import arabic700 from '@fontsource/vazirmatn/files/vazirmatn-arabic-700-normal.woff2?url';
import latin400 from '@fontsource/vazirmatn/files/vazirmatn-latin-400-normal.woff2?url';
import latin600 from '@fontsource/vazirmatn/files/vazirmatn-latin-600-normal.woff2?url';
import latin700 from '@fontsource/vazirmatn/files/vazirmatn-latin-700-normal.woff2?url';
import type { Ticket as ApiTicket } from '@shifa/contracts';
import { Ticket, type TicketProps, ticketHeightMm, ticketPrintCss } from '@shifa/ui';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';

export type TicketView = Omit<TicketProps, 'className'>;

/** The shortest page printed, in millimetres: a ticket measured before layout is never cut. */
const MIN_LENGTH_MM = 60;
/** How long the page waits for its stylesheets and fonts before printing anyway. */
const LOAD_WAIT_MS = 1500;

const LATIN =
  'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD';
const ARABIC =
  'U+0600-06FF, U+0750-077F, U+0870-088E, U+0890-0891, U+0897-08E1, U+08E3-08FF, U+200C-200E, U+2010-2011, U+204F, U+2E41, U+FB50-FDFF, U+FE70-FE74, U+FE76-FEFC';

/** Vazirmatn's faces (OFL-1.1, `@fontsource/vazirmatn`), Arabic and Latin, 400/600/700. */
function vazirmatnCss(): string {
  const faces: [string, number, string][] = [
    [arabic400, 400, ARABIC],
    [arabic600, 600, ARABIC],
    [arabic700, 700, ARABIC],
    [latin400, 400, LATIN],
    [latin600, 600, LATIN],
    [latin700, 700, LATIN],
  ];
  return faces
    .map(
      ([url, weight, range]) =>
        `@font-face { font-family: 'Vazirmatn'; font-style: normal; font-weight: ${String(weight)}; font-display: block; src: url(${url}) format('woff2'); unicode-range: ${range}; }`,
    )
    .join('\n');
}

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
  };
}

const wait = (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });

/** Resolves once every stylesheet link of `doc` has loaded (or failed), or after `ms`. */
function stylesLoaded(doc: Document, ms: number): Promise<unknown> {
  const links = [...doc.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')];
  const each = links.map(
    (link) =>
      new Promise<void>((resolve) => {
        if (link.sheet) {
          resolve();
          return;
        }
        link.addEventListener('load', () => {
          resolve();
        });
        link.addEventListener('error', () => {
          resolve();
        });
      }),
  );
  return Promise.race([Promise.all(each), wait(ms)]);
}

export interface PrintOptions {
  /** Prints the page's window; `win.print()` by default (tests pass their own). */
  print?: (win: Window) => void;
}

/** Prints one ticket on the roll from its own page; resolves when printing returned. */
export async function printTicket(
  ticket: ApiTicket,
  timeZone: string,
  {
    print = (win) => {
      win.print();
    },
  }: PrintOptions = {},
): Promise<void> {
  const view = ticketView(ticket, timeZone);
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.tabIndex = -1;
  // Off screen but laid out, so the ticket has a height to measure.
  frame.style.position = 'fixed';
  frame.style.insetInlineStart = '-10000px';
  frame.style.top = '0';
  frame.style.width = '120mm';
  frame.style.height = '400mm';
  frame.style.border = '0';
  document.body.append(frame);
  try {
    const win = frame.contentWindow;
    const doc = frame.contentDocument;
    if (!win || !doc) throw new Error('the print page did not open');
    doc.documentElement.lang = 'ar';
    doc.documentElement.dir = 'rtl';
    doc.title = String(view.number);
    for (const sheet of document.querySelectorAll('link[rel="stylesheet"], style')) {
      doc.head.append(doc.importNode(sheet, true));
    }
    const fonts = doc.createElement('style');
    fonts.textContent = vazirmatnCss();
    doc.head.append(fonts);
    const host = doc.createElement('div');
    doc.body.append(host);
    const root = createRoot(host);
    flushSync(() => {
      root.render(<Ticket {...view} />);
    });
    try {
      await stylesLoaded(doc, LOAD_WAIT_MS);
      if ('fonts' in doc) {
        // Ask for the faces outright: `fonts.ready` can settle before layout has requested them,
        // and the ticket would then be measured and printed in the fallback font.
        const faces = Promise.all(
          ['400', '600', '700'].map((weight) => doc.fonts.load(`${weight} 1em Vazirmatn`, 'رقم 0')),
        ).then(() => doc.fonts.ready);
        await Promise.race([faces.catch(() => undefined), wait(LOAD_WAIT_MS)]);
      }
      const drawn = doc.querySelector('[data-slot="ticket"]');
      const length = Math.max(MIN_LENGTH_MM, drawn ? ticketHeightMm(drawn) : 0);
      const page = doc.createElement('style');
      page.textContent = ticketPrintCss(view.width ?? 80, length);
      doc.head.append(page);
      win.focus();
      print(win);
    } finally {
      root.unmount();
    }
  } finally {
    frame.remove();
  }
}
