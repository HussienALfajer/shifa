// «احجز من الخطة» (slice B-02-05; spec B-02a criterion 23; design/screens/dental-plans/desk-book): which accepted
// treatments are done in the appointment and how long they take together, then the usual booking with the
// plan's dentist. The appointment itself says nothing of the treatments, so no reminder can.
import { Callout, Checkbox } from '@shifa/ui';
import { useState } from 'react';
import { useActiveClinic, useSignedIn } from '../../account/data.ts';
import {
  BookAppointment,
  type BookPatient,
  type BookPlan,
} from '../../appointments/book/book-appointment.tsx';
import { useWorkingBranch } from '../../appointments/branch.ts';
import { isSupport } from '../../guard.ts';
import { holds } from '../../patients/data.ts';
import type { SessionView } from '../../session.ts';
import { listed } from '../teeth/text.ts';
import { Ask, Line, Pairs } from './ask.tsx';
import type { AnyItem } from './draft.ts';
import type { PlanWords } from './place.ts';

/** The contract's limits of one appointment. */
const MINUTES = { min: 5, max: 480 } as const;

/** Accepted, and without a standing appointment. */
export const bookable = <T extends AnyItem>(items: readonly T[]): T[] =>
  items.filter((i) => i.state === 'accepted' && i.appointment === null);

type Role = SessionView['roles'][number]['role'];
/** Who takes the patients' answers, and who reads what was offered (the server's `access/roles.ts`). */
const TAKES: readonly Role[] = ['owner', 'doctor', 'receptionist'];
const READS: readonly Role[] = [...TAKES, 'accountant'];
/** The patient's plans are of every branch, and the server asks for a role in the plan's own. */
const isIn = (session: SessionView | undefined, branchId: string, roles: readonly Role[]) =>
  session?.roles.some(
    (r) => roles.includes(r.role) && (r.branchId === null || r.branchId === branchId),
  ) === true;

/** A plan of this branch: the member takes the patient's answer to it. */
export const answersPlansOf = (session: SessionView | undefined, branchId: string): boolean =>
  holds(session, 'dental.plans.accept') && !isSupport(session) && isIn(session, branchId, TAKES);

/** A plan of this branch: the member books what was accepted of it, there or where they work. */
export const booksPlansOf = (session: SessionView | undefined, branchId: string): boolean =>
  holds(session, 'appointments.manage') &&
  holds(session, 'dental.plans.accept') &&
  !isSupport(session) &&
  isIn(session, branchId, READS);

export function BookFromPlan({
  of,
  patient,
  words,
  online,
  onRead,
  onClose,
}: {
  of: {
    readonly branchId: string;
    readonly items: readonly AnyItem[];
    /** `id` null: no longer a dentist here. */
    readonly dentist: { readonly id: string | null; readonly name: string };
  };
  patient: BookPatient;
  words: PlanWords;
  online: boolean;
  /** Booked, or found booked: the plan is not what was read any more. */
  onRead: () => unknown;
  onClose: () => void;
}) {
  const { text, at } = words;
  const branches = useActiveClinic(useSignedIn())?.branches ?? [];
  const working = useWorkingBranch();
  // As they were when it was opened: the plan is read again while the booking still stands over it.
  const [{ items, dentist, branchId }] = useState(() => ({ ...of, items: bookable(of.items) }));
  // What the patient did not come to is what is booked again; else the next of the plan.
  const [chosen, setChosen] = useState<readonly string[]>(() => {
    const missed = items.filter((i) => 'missedAt' in i && i.missedAt !== null);
    return (missed.length > 0 ? missed : items.slice(0, 1)).map((i) => i.id);
  });
  const [booking, setBooking] = useState<BookPlan | null>(null);
  // Where the plan is; one of an archived branch is booked where the member works.
  const branch = branches.find((b) => b.id === branchId) ?? branches.find((b) => b.id === working);
  const picked = items.filter((i) => chosen.includes(i.id));
  const minutes = picked.reduce((sum, i) => sum + i.minutes, 0);
  const isTooLong = minutes > MINUTES.max;

  if (booking !== null)
    return (
      <BookAppointment
        branchId={branch?.id ?? working ?? branchId}
        patient={patient}
        defaults={dentist.id === null ? undefined : { doctorId: dentist.id }}
        plan={booking}
        onBooked={onRead}
        onClose={onClose}
      />
    );
  return (
    <Ask
      title={text('bookTitle')}
      about={text('bookText')}
      ok={text('bookNext')}
      off={!online || picked.length === 0 || isTooLong}
      onOk={() => {
        setBooking({
          itemIds: picked.map((i) => i.id),
          minutes: minutes < MINUTES.min ? null : minutes,
          what: listed(picked.map((i) => `${i.name} ${at(i)}`)),
          dentist: dentist.name,
          onRefused: onRead,
        });
      }}
      onClose={onClose}
      text={text}
    >
      <div className="flex flex-col">
        {items.map((i) => (
          <Checkbox
            key={i.id}
            checked={chosen.includes(i.id)}
            description={text('bookMinutes', { count: i.minutes })}
            onCheckedChange={(on) => {
              setChosen(on ? [...chosen, i.id] : chosen.filter((id) => id !== i.id));
            }}
          >
            {`${i.name}، ${at(i)}`}
          </Checkbox>
        ))}
      </div>
      {dentist.id === null && (
        <Callout tone="warning">{text('bookNoDentist', { name: dentist.name })}</Callout>
      )}
      <Pairs
        rows={[
          ...(dentist.id === null ? [] : [[text('bookDoctor'), dentist.name] as const]),
          ...(branches.length > 1 && branch ? [[text('bookBranch'), branch.name] as const] : []),
          [
            text('bookLength'),
            minutes < MINUTES.min
              ? text('bookLengthOfType')
              : text('bookMinutes', { count: minutes }),
          ],
        ]}
      />
      {isTooLong && <Callout tone="warning">{text('bookTooLong', { max: MINUTES.max })}</Callout>}
      <Line icon="bell">{text('bookReminder')}</Line>
    </Ask>
  );
}
