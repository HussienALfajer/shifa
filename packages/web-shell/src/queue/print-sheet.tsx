// What the board prints (slice A-05-11), on paper only as A-04's day print: the doctor's list of
// the occurrence (card menu «طباعة قائمة الطبيب»; `GET /queue/:queueId/list`) as a light A4
// sheet, or a ticket after «حضر» on its roll (`ticketPrintCss`; A-05-12 adds the kiosk print
// page). The sheet is shown only by `print:`; the app around it is left out while printing.
import { Ticket, ticketPrintCss } from '@shifa/ui';
import { useEffect, useId } from 'react';
import { createPortal } from 'react-dom';
import { wallClock } from '../appointments/time.ts';
import type { QueueList, QueueTicket } from './data.ts';
import { STATUS_WORD, useQueueText } from './text.ts';

export type Printing =
  | { kind: 'list'; list: QueueList }
  | { kind: 'ticket'; ticket: QueueTicket; timeZone: string };

/** A ticket's printed length with its QR and tear-off block (A-05-10's ticket at 80 mm). */
const TICKET_LENGTH_MM = 150;

const PRINT_ONLY = '@media print { body > :not([data-print-root]) { display: none !important; } }';

function ListSheet({ list }: { list: QueueList }) {
  const text = useQueueText();
  const zone = list.timeZone;
  const cell = 'border border-border-default px-2 py-1 text-start';
  return (
    <div data-testid="queue-print-list" className="flex flex-col gap-2">
      <h1 className="m-0 text-heading-sm">{text('printTitle', { doctor: list.doctor.name })}</h1>
      <p className="m-0 text-data">
        {text('printShift', {
          start: wallClock(list.occurrence.start, zone),
          end: wallClock(list.occurrence.end, zone),
        })}
      </p>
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
              <td className={cell}>{e.ticketNumber ?? '—'}</td>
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
  const ticket = printing.kind === 'ticket' ? printing.ticket : null;
  const width = ticket && Number(ticket.width) === 58 ? 58 : 80;
  const notMine = `@media print { body:not([data-printing="${id}"]) > [data-print-root="${id}"] { display: none !important; } }`;
  return createPortal(
    <div
      data-print-root={id}
      data-theme="light"
      className="hidden bg-bg-surface text-text-default print:block"
    >
      <style>{notMine}</style>
      <style>{PRINT_ONLY}</style>
      {ticket && printing.kind === 'ticket' ? (
        <>
          {/* The roll's length: the sheet is hidden on screen, so it cannot be measured here
              (A-05-12's print page measures it with `ticketHeightMm`). */}
          <style>{ticketPrintCss(width, TICKET_LENGTH_MM)}</style>
          <Ticket
            width={width}
            variant={ticket.provisional ? 'provisional' : ticket.copy ? 'copy' : 'normal'}
            clinic={ticket.clinicName}
            branch={ticket.branchName}
            number={ticket.ticketNumber}
            label={ticket.label}
            ahead={ticket.ahead ?? 0}
            eta={ticket.expectedAt ? wallClock(ticket.expectedAt, printing.timeZone) : '—'}
            url={ticket.url}
            printedAt={wallClock(ticket.printedAt, printing.timeZone)}
          />
        </>
      ) : (
        printing.kind === 'list' && <ListSheet list={printing.list} />
      )}
    </div>,
    document.body,
  );
}
