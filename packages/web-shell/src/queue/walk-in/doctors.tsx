// The walk-in's doctor (slice A-05-14; `A05WalkIn` `doctor`, `over` and `noShift`): each doctor of
// the branch with a shift today, with the place a walk-in added now would take (ahead, expected
// time, the doctor's delay, the next number of the shift's own counter); a doctor without a shift
// now is shown disabled with why (before its shift, or ended). Under the choice, where the walk-in
// goes by the clinic's rule (I13) and, past the capacity, the warning that does not block.
import { Callout, EmptyState, Radio, RadioGroup } from '@shifa/ui';
import { Link } from '@tanstack/react-router';
import { wallClock } from '../../appointments/time.ts';
import { useQueueText } from '../text.ts';
import type { WalkInDoctor } from './data.ts';

const eta = (doctor: WalkInDoctor, timeZone: string) =>
  doctor.expectedAt ? `~${wallClock(doctor.expectedAt, timeZone)}` : null;

function placeOf(
  doctor: WalkInDoctor,
  timeZone: string,
  text: ReturnType<typeof useQueueText>,
): string {
  if (!doctor.available) {
    const why =
      doctor.reason === 'before_shift' && doctor.startsAt
        ? text('walkInBeforeShift', { time: wallClock(doctor.startsAt, timeZone) })
        : text('badgeEnded');
    return `${text('walkInNoShiftNow')} · ${why}`;
  }
  const parts = [text('walkInAhead', { ahead: doctor.ahead }), eta(doctor, timeZone)];
  if (doctor.delayMinutes !== null && doctor.delayMinutes > 0) {
    parts.push(text('delayMinutes', { minutes: doctor.delayMinutes }));
  }
  parts.push(text('walkInNumber', { number: doctor.nextNumber }));
  if (doctor.overCapacity) parts.push(text('walkInOver'));
  return parts.filter((p) => p !== null).join(' · ');
}

export function DoctorChoice({
  doctors,
  chosen,
  timeZone,
  onChoose,
}: {
  doctors: readonly WalkInDoctor[];
  chosen: string | null;
  timeZone: string;
  onChoose: (memberId: string) => void;
}) {
  const text = useQueueText();
  return (
    <RadioGroup
      label={text('walkInDoctor')}
      hint={text('walkInDoctorHint')}
      value={chosen}
      onValueChange={onChoose}
    >
      {doctors.map((d) => (
        <Radio key={d.memberId} value={d.memberId} disabled={!d.available}>
          <span className="flex flex-wrap items-baseline gap-x-2">
            <span className="font-semibold">{d.name}</span>
            <span className="text-data text-text-muted">{placeOf(d, timeZone, text)}</span>
          </span>
        </Radio>
      ))}
    </RadioGroup>
  );
}

/** Where the chosen doctor's walk-in goes (I13), and the warning past the capacity. */
export function PlaceLine({ doctor }: { doctor: WalkInDoctor }) {
  const text = useQueueText();
  const place =
    doctor.placeAfter.length > 0
      ? text('walkInPlaceAfter', { names: doctor.placeAfter.join(' و') })
      : text('walkInPlaceFirst');
  const rule =
    doctor.rule.rule === 'every_n'
      ? text('walkInRuleEveryN', { n: doctor.rule.n })
      : text('walkInRuleArrival');
  return (
    <div className="flex flex-col gap-3">
      <p data-testid="walk-in-place" className="m-0 text-data text-text-muted">
        {`${place} ${rule} ${text('walkInCounter', { number: doctor.nextNumber })}`}
      </p>
      {doctor.overCapacity && (
        <Callout tone="warning" title={text('walkInOverTitle')}>
          {text('walkInOverBody', { number: doctor.nextNumber })}
        </Callout>
      )}
    </div>
  );
}

/** No doctor in a shift now: the next shift today, and the way to add one. */
export function NoShiftNow({
  doctors,
  timeZone,
}: {
  doctors: readonly WalkInDoctor[];
  timeZone: string;
}) {
  const text = useQueueText();
  const next = doctors
    .filter((d) => d.reason === 'before_shift' && d.startsAt !== null)
    .sort((a, b) => (a.startsAt ?? '').localeCompare(b.startsAt ?? ''))[0];
  return (
    <EmptyState
      icon="clock"
      size="panel"
      headingLevel={3}
      title={text('walkInNoShiftTitle')}
      description={
        <>
          {next?.startsAt
            ? `${text('walkInNextShift', { time: wallClock(next.startsAt, timeZone), doctor: next.name })} `
            : ''}
          {text('walkInNoShiftBody')}
        </>
      }
      actions={<Link to="/settings/scheduling/exceptions">{text('toExceptions')}</Link>}
    />
  );
}
