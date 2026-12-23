// «العلامات الحيوية» on the queue card (slice A-07-12; spec A-07 criterion 2): for a patient who
// waits or is in the room, by who records vitals. The first set opens the visit; the board is read
// again after it, so the card says «قيست العلامات».
import type { QueueVitals } from '@shifa/ui';
import { useQueryClient } from '@tanstack/react-query';
import { type ReactNode, useMemo, useState } from 'react';
import { useSignedIn } from '../../account/data.ts';
import type { QueueCard, QueueEntry } from '../../queue/data.ts';
import type { CardView } from '../../queue/view.ts';
import { useDevice } from '../device/provider.tsx';
import { recordsVitals } from './data.ts';
import { VitalsDialog, type VitalsTarget } from './vitals-dialog.tsx';

/** Null: nothing to record on this entry (its visit is signed, or it is not on the server yet). */
function vitalsOf(
  entry: QueueEntry,
  pending: ReadonlySet<string> | undefined,
  kept: ReadonlySet<string>,
): QueueVitals | null {
  if (pending?.has(entry.appointmentId) === true || entry.visit?.state === 'signed') return null;
  return entry.visit?.hasVitals === true || kept.has(entry.appointmentId) ? 'taken' : 'due';
}

/** The appointments whose first vitals wait on this device: taken, though not sent (A-07-16). */
export function useKeptAppointments(): ReadonlySet<string> {
  const { view } = useDevice();
  return useMemo(
    () =>
      new Set(
        view.writes.flatMap((row) =>
          row.kind === 'vitals' && row.body.appointmentId !== undefined
            ? [row.body.appointmentId]
            : [],
        ),
      ),
    [view],
  );
}

/** The card's view with the button on each patient who is here. */
export function withVitals(
  view: CardView,
  card: QueueCard,
  pending: ReadonlySet<string> | undefined,
  kept: ReadonlySet<string>,
): CardView {
  const at = (id: string) => {
    const entry = card.waiting.find((e) => e.appointmentId === id);
    const vitals = entry ? vitalsOf(entry, pending, kept) : null;
    return vitals === null ? {} : { vitals };
  };
  const inside = card.inRoom ? vitalsOf(card.inRoom, pending, kept) : null;
  return {
    ...view,
    waiting: view.waiting.map((row) => ({ ...row, ...at(row.id) })),
    inRoom:
      view.inRoom && card.inRoom && inside !== null
        ? { ...view.inRoom, id: card.inRoom.appointmentId, vitals: inside }
        : view.inRoom,
  };
}

export interface CardVitals {
  /** Undefined for a member who records no vitals: the cards show no button. */
  take: ((entry: QueueEntry) => void) | undefined;
  dialog: ReactNode;
}

export function useCardVitals({
  tenantId,
  timeZone,
  now,
  queryKey,
}: {
  tenantId: string;
  timeZone: string;
  /** The server's clock, as the board counts it. */
  now: number;
  /** The board's read. */
  queryKey: readonly unknown[];
}): CardVitals {
  const queryClient = useQueryClient();
  const may = recordsVitals(useSignedIn());
  const [target, setTarget] = useState<VitalsTarget | null>(null);
  return {
    take: may
      ? (entry) => {
          setTarget({
            patient: entry.patient,
            visitId: entry.visit?.id ?? null,
            appointmentId: entry.appointmentId,
            correct: null,
            earlier: entry.visit?.hasVitals === true ? { set: null } : null,
            timeZone,
            openedAt: now,
          });
        }
      : undefined,
    dialog: target !== null && (
      <VitalsDialog
        tenantId={tenantId}
        target={target}
        around={async (write) => {
          const done = await write();
          if (done) void queryClient.invalidateQueries({ queryKey });
          return done;
        }}
        onClose={() => {
          setTarget(null);
        }}
      />
    ),
  };
}
