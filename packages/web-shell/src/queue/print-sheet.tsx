// What the board prints (slice A-05-11), on paper only as A-04's day print: the doctor's list of
// the occurrence (card menu «طباعة قائمة الطبيب»; `GET /queue/:queueId/list`) as a light A4
// sheet, or a ticket after «حضر» on its roll (`ticketPrintCss`; A-05-12 adds the kiosk print
// page). The sheet is shown only by `print:`; the app around it is left out while printing.
// A-05-16: the ticket «مؤقت» built on the device; the A4 day list offline (a doctor's list per
// page, the numbers as the device shows them, «طُبعت دون اتصال · 10:42 · قد تتغيّر الأرقام بعد
// المزامنة»); and every changed ticket after sync in one print job (one roll segment each).
import { Ticket, ticketPrintCss } from '@shifa/ui';
import { Fragment, useEffect, useId } from 'react';
import { createPortal } from 'react-dom';
import { wallClock } from '../appointments/time.ts';
import type { OfflineMark, PrintTicket } from '../offline/ticket.ts';
import type { QueueList } from './data.ts';
import { STATUS_WORD, useQueueText } from './text.ts';
import { endClock } from './view.ts';

export type Printing =
  | { kind: 'list'; list: QueueList; offline?: OfflineMark }
  | { kind: 'ticket'; ticket: PrintTicket; timeZone: string }
  /** Every doctor's list of the branch's day, from the device (criterion 22). */
  | { kind: 'day'; lists: QueueList[]; offline: OfflineMark }
  /** Several tickets in one job (after sync: every changed one). */
  | { kind: 'tickets'; tickets: PrintTicket[]; timeZone: string };

/** A ticket's printed length with its QR and tear-off block (A-05-10's ticket at 80 mm). */
const TICKET_LENGTH_MM = 150;

const PRINT_ONLY = '@media print { body > :not([data-print-root]) { display: none !important; } }';
const PAGE_BREAK = { breakAfter: 'page' } as const;

function ListSheet({ list, offline }: { list: QueueList; offline?: OfflineMark | undefined }) {
  const text = useQueueText();
  const zone = list.timeZone;
  const cell = 'border border-border-default px-2 py-1 text-start';
  return (
    <div data-testid="queue-print-list" className="flex flex-col gap-2">
      <h1 className="m-0 text-heading-sm">{text('printTitle', { doctor: list.doctor.name })}</h1>
      <p className="m-0 text-data">
        {text('printShift', {
          start: wallClock(list.occurrence.start, zone),
          end: endClock(list.occurrence.end, zone),
        })}
      </p>
      {offline && (
        <p data-testid="print-offline-line" className="m-0 text-data">
          {text('printOfflineLine', { time: wallClock(offline.at, zone) })}
        </p>
      )}
      <table className="w-full border-collapse text-data">
        <thead>
          <tr>
            <th className={cell}>{text('printNumber')}</th>
            <th className={cell}>{text('printName')}</th>
            <th className={cell}>{text('printTime')}</th>
            <th className={cell}>{text('printStatus')}</th>
          </tr>
        </thead>
        <tbody>
          {list.entries.map((e) => (
            <tr key={e.appointmentId}>
              <td className={cell}>{(offline ? offline.shown(e) : e.ticketNumber) ?? '—'}</td>
              <td className={cell}>
                {e.patient.displayName} · {text('fileNumber', { number: e.patient.fileNumber })}
              </td>
              <td className={cell}>{e.slotStart ? wallClock(e.slotStart, zone) : '—'}</td>
              <td className={cell}>{text(STATUS_WORD[e.status])}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const widthOf = (ticket: PrintTicket) => (Number(ticket.width) === 58 ? 58 : 80);

function RollTicket({ ticket, timeZone }: { ticket: PrintTicket; timeZone: string }) {
  return (
    <Ticket
      width={widthOf(ticket)}
      variant={ticket.provisional ? 'provisional' : ticket.copy ? 'copy' : 'normal'}
      clinic={ticket.clinicName}
      branch={ticket.branchName}
      number={ticket.ticketNumber}
      label={ticket.label}
      ahead={ticket.ahead ?? 0}
      eta={ticket.expectedAt ? wallClock(ticket.expectedAt, timeZone) : '—'}
      url={ticket.url}
      printedAt={wallClock(ticket.printedAt, timeZone)}
    />
  );
}

function Sheet({ printing }: { printing: Printing }) {
  switch (printing.kind) {
    case 'list':
      return <ListSheet list={printing.list} offline={printing.offline} />;
    case 'day':
      return (
        <div data-testid="queue-print-day">
          {printing.lists.map((list, i) => (
            <div key={list.queueId} style={i < printing.lists.length - 1 ? PAGE_BREAK : undefined}>
              <ListSheet list={list} offline={printing.offline} />
            </div>
          ))}
        </div>
      );
    case 'ticket':
      return <RollTicket ticket={printing.ticket} timeZone={printing.timeZone} />;
    case 'tickets':
      return (
        <div data-testid="queue-print-tickets" className="flex flex-col">
          {printing.tickets.map((ticket, i) => (
            <Fragment key={`${String(ticket.ticketNumber)}:${String(i)}`}>
              <div style={i < printing.tickets.length - 1 ? PAGE_BREAK : undefined}>
                <RollTicket ticket={ticket} timeZone={printing.timeZone} />
              </div>
            </Fragment>
          ))}
        </div>
      );
  }
}

/**
 * Prints once each time a new sheet is given; stays (hidden on screen) until the next one. Several
 * sheets can be mounted at once (the board's and the walk-in's, the list's and the detail's): the
 * body names the one printing now, and every other sheet hides itself on paper (A-05-14 review B1).
 */
export function PrintSheet({ printing }: { printing: Printing }) {
  const id = useId();
  useEffect(() => {
    document.body.setAttribute('data-printing', id);
    window.print();
  }, [printing, id]);
  useEffect(
    () => () => {
      if (document.body.getAttribute('data-printing') === id) {
        document.body.removeAttribute('data-printing');
      }
    },
    [id],
  );
  const first =
    printing.kind === 'ticket'
      ? printing.ticket
      : printing.kind === 'tickets'
        ? printing.tickets[0]
        : undefined;
  const notMine = `@media print { body:not([data-printing="${id}"]) > [data-print-root="${id}"] { display: none !important; } }`;
  return createPortal(
    <div
      data-print-root={id}
      data-theme="light"
      className="hidden bg-bg-surface text-text-default print:block"
    >
      <style>{notMine}</style>
      <style>{PRINT_ONLY}</style>
      {/* The roll's length: the sheet is hidden on screen, so it cannot be measured here (A-05-12's
          print page measures it with `ticketHeightMm`). */}
      {first && <style>{ticketPrintCss(widthOf(first), TICKET_LENGTH_MM)}</style>}
      <Sheet printing={printing} />
    </div>,
    document.body,
  );
}
