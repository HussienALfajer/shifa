// Arrival outside the board (slice A-05-14; drawing `A05Arrival`; contract section arrival): A-04's
// list and detail send «حضر», «لم يحضر», its undo, «تراجع: أعِده إلى الغرفة» and the reprint
// through the queue's writes (a fresh command id each), show the ticket after «حضر» with
// «طباعة», print the copy, and say a refusal in a toast. `onDone` reads what the screen shows again.
// A-05-13: a press refused for want of a device binds the device kept here and is sent again.
import { useToast } from '@shifa/ui';
import { type ReactNode, useRef, useState } from 'react';
import { useSignedIn } from '../account/data.ts';
import { bindKept } from '../offline/device.ts';
import { useShell } from '../providers.tsx';
import { type QueueResult, type QueueTicket, queueWrites } from './data.ts';
import { TicketDialog } from './dialogs.tsx';
import { type Printing, PrintSheet } from './print-sheet.tsx';
import { type QueueText, useQueueText } from './text.ts';
import { visitWrittenWords } from './use-board.ts';

function refusalWords(text: QueueText, result: QueueResult<unknown>): string {
  if (result.kind === 'noAnswer') return text('noAnswer');
  if (result.kind === 'ok') return '';
  switch (result.code) {
    case 'not_today':
      return text('notToday');
    case 'outside_arrival_window':
      return text('outsideWindow');
    case 'invalid_transition':
      return text('changed', { status: result.entryStatus ?? 'other' });
    // OD-180: the device is registered from «الدور اليوم».
    case 'device_required':
    case 'device_mismatch':
      return text('deviceRequired');
    default:
      return text('refused');
  }
}

export interface Arrival {
  arrive: (appointmentId: string, name: string) => void;
  noShow: (appointmentId: string, name: string) => Promise<boolean>;
  reopen: (appointmentId: string) => void;
  reprint: (appointmentId: string) => void;
  busy: string | null;
  /** The ticket dialog and the print sheet, drawn by the screen. */
  view: ReactNode;
}

export function useArrival(timeZone: string, onDone: () => void): Arrival {
  const text = useQueueText();
  const toast = useToast();
  const { shell } = useShell();
  const writes = queueWrites(shell.api);
  const session = useSignedIn();
  const [busy, setBusy] = useState<string | null>(null);
  const [ticket, setTicket] = useState<{ name: string; ticket: QueueTicket } | null>(null);
  const [printing, setPrinting] = useState<Printing | null>(null);

  // A second press while the first is out sends nothing (a double click is one arrival).
  const pending = useRef(new Set<string>());

  async function send<T>(
    id: string,
    write: () => Promise<QueueResult<T>>,
    name = '',
  ): Promise<T | null> {
    if (pending.current.has(id)) return null;
    pending.current.add(id);
    setBusy(id);
    let result = await write();
    // A new session that has not opened «الدور اليوم» yet: the device kept on this browser is
    // bound to it, then the press is sent once more (a fresh command; review B3).
    if (result.kind === 'refused' && result.code === 'device_required' && session?.tenantId) {
      const owner = { tenantId: session.tenantId, userId: session.userId };
      if ((await bindKept(shell.api, owner)).kind === 'bound') result = await write();
    }
    pending.current.delete(id);
    setBusy(null);
    if (result.kind !== 'noAnswer') onDone();
    if (result.kind === 'ok') return result.value;
    const words =
      result.kind === 'refused' && result.code === 'visit_written'
        ? visitWrittenWords(text, name)
        : { title: refusalWords(text, result) };
    toast.show({ ...words, type: 'error' });
    return null;
  }

  return {
    busy,
    arrive: (id, name) => {
      void send(id, () => writes.arrive(id)).then((answer) => {
        if (answer) setTicket({ name, ticket: answer.ticket });
      });
    },
    noShow: async (id, name) => (await send(id, () => writes.noShow(id), name)) !== null,
    reopen: (id) => {
      void send(id, () => writes.reopen(id));
    },
    reprint: (id) => {
      void writes.ticket(id).then((result) => {
        if (result.kind === 'ok') setPrinting({ kind: 'ticket', ticket: result.value, timeZone });
        else toast.show({ title: refusalWords(text, result), type: 'error' });
      });
    },
    view: (
      <>
        {ticket && (
          <TicketDialog
            name={ticket.name}
            ticket={ticket.ticket}
            timeZone={timeZone}
            onPrint={() => {
              setPrinting({ kind: 'ticket', ticket: ticket.ticket, timeZone });
              setTicket(null);
            }}
            onClose={() => {
              setTicket(null);
            }}
          />
        )}
        {printing && <PrintSheet printing={printing} />}
      </>
    ),
  };
}
