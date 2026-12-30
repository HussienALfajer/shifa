// The top of the visit (slice A-07-11; `A07Visit`): whose it is, what must be seen first (the alert
// chips), and whether what was typed is saved. The save state is told aloud only when something is
// wrong: «يُحفظ…» and «محفوظ» follow every pause in typing.
import { Badge, cn, Icon, type IconName, RecordHeader } from '@shifa/ui';
import { useActiveClinic, useSignedIn } from '../../account/data.ts';
import { wallClock } from '../../appointments/time.ts';
import { useBelowDesktop, useIsPhone } from '../../auth/media.ts';
import { AlertChips } from '../alerts.tsx';
import { useOverdue } from '../charging/overdue.ts';
import type { Visit } from '../data.ts';
import { ageOfHead, dateOn, momentOn, useClinicalText } from '../text.ts';
import type { SaveState } from './note-saver.ts';

/** A line breaks between the parts of a fact, never inside one («رقم الدور 12»). */
const whole = (part: string) => part.replaceAll(' ', '\u00a0');

function useAppointmentFact(visit: Visit): string {
  const text = useClinicalText();
  const { appointment } = visit;
  if (appointment === null) return text('apptNone');
  return [
    wallClock(appointment.startsAt, visit.timeZone),
    ...(appointment.queueNumber === null
      ? []
      : [text('apptNumber', { number: String(appointment.queueNumber) })]),
    ...(appointment.inRoomSince === null
      ? []
      : [text('apptInRoom', { time: wallClock(appointment.inRoomSince, visit.timeZone) })]),
  ]
    .map(whole)
    .join(' · ');
}

export function VisitHeader({ visit }: { visit: Visit }) {
  const text = useClinicalText();
  const compact = useBelowDesktop();
  const clinic = useActiveClinic(useSignedIn());
  const appointment = useAppointmentFact(visit);
  const { patient, doctor, signed } = visit;
  const state = visit.appointment?.state;
  const queueNumber = visit.appointment?.queueNumber ?? null;
  // Only where there is more than one to tell apart.
  const branch =
    clinic !== undefined && clinic.branches.length > 1
      ? clinic.branches.find((b) => b.id === visit.branchId)
      : undefined;
  const at = (instant: string) => ({
    date: dateOn(instant, visit.timeZone),
    time: wallClock(instant, visit.timeZone),
  });
  const age = ageOfHead(text, patient);
  const overdue = useOverdue(patient);
  return (
    <>
      {/* A compact header is a panel's (h2): the page still has its title. */}
      {compact && <h1 className="sr-only">{text('visitOf', at(visit.createdAt))}</h1>}
      <RecordHeader
        title={patient.displayName}
        idLabel={text('fileLabel')}
        idValue={String(patient.fileNumber)}
        compact={compact}
        badges={[
          { label: text(patient.sex === 'female' ? 'sexFemale' : 'sexMale') },
          patient.age.estimated
            ? { label: age, tip: text('ageAboutTip') }
            : { label: age, icon: 'calendar' as const },
          signed === null
            ? { label: text('stateDraft'), tone: 'warning' as const, icon: 'pencil' as const }
            : { label: text('stateSigned'), tone: 'success' as const },
          ...overdue.map((label) => ({ label, tone: 'danger' as const })),
          ...(state === 'cancelled'
            ? [{ label: text('apptCancelled'), tone: 'queue-cancelled' as const }]
            : []),
          ...(state === 'no_show'
            ? [{ label: text('apptNoShow'), tone: 'queue-no-show' as const }]
            : []),
          ...(visit.appointment === null
            ? [{ label: text('walkIn'), tone: 'outline' as const }]
            : []),
        ]}
        facts={[
          {
            label: text('doctor'),
            value: doctor.active ? doctor.name : text('doctorLeft', { name: doctor.name }),
          },
          { label: text('visitType'), value: visit.visitType.name },
          { label: text('appointment'), value: appointment },
          ...(branch ? [{ label: text('branch'), value: branch.name }] : []),
        ]}
        meta={[
          // A compact header draws no facts: what the doctor looks for first goes here.
          ...(compact ? [visit.visitType.name] : []),
          ...(compact && queueNumber !== null
            ? [whole(text('apptNumber', { number: String(queueNumber) }))]
            : []),
          signed === null
            ? text('openedAt', at(visit.createdAt))
            : text('signedMeta', { ...at(signed.at), name: signed.byName }),
        ].join(' · ')}
        readOnlyNote={
          visit.allowed.includes('edit_note')
            ? undefined
            : text(signed === null ? 'readOnly' : 'readOnlySigned')
        }
      />
    </>
  );
}

/** Over the mouth: one line that never scrolls away, so that the teeth stand in sight. */
export function SlimHead({ visit, identity }: { visit: Visit; identity: string }) {
  const text = useClinicalText();
  const phone = useIsPhone();
  const { patient, signed } = visit;
  const overdue = useOverdue(patient);
  return (
    <section
      aria-label={identity}
      data-testid="slim-head"
      // Not wholly opaque: Chromium cuts the wrong end of a canvas that scrolls under it.
      className="sticky top-0 z-3 flex min-h-(--shifa-size-control-lg) min-w-0 items-center gap-x-3 gap-y-1 rounded-surface border border-border-default bg-bg-surface px-3 py-1 opacity-99 md:flex-wrap"
    >
      <h1 className="m-0 min-w-0 text-body-lg leading-heading font-semibold max-md:line-clamp-2 max-md:flex-1 md:truncate">
        {patient.displayName}
      </h1>
      {!phone && (
        <>
          <span className="text-caption text-text-muted">
            {[
              `${text('fileLabel')} ${String(patient.fileNumber)}`,
              text(patient.sex === 'female' ? 'sexFemale' : 'sexMale'),
              ageOfHead(text, patient),
            ].join(' · ')}
          </span>
          <Badge tone={signed === null ? 'warning' : 'success'}>
            {text(signed === null ? 'stateDraft' : 'stateSigned')}
          </Badge>
          {overdue.map((words) => (
            <Badge key={words} tone="danger">
              {words}
            </Badge>
          ))}
        </>
      )}
      <div className="ms-auto shrink-0">
        <AlertChips alerts={visit.alerts} compact={phone} />
      </div>
    </section>
  );
}

interface Mark {
  icon: IconName;
  words: string;
  look: string;
  /** Said aloud when it appears. */
  aloud: boolean;
}

function useMark({ visit, state, writing, online, keeps }: SaveFacts): Mark {
  const text = useClinicalText();
  const time = (at: string) => ({ time: momentOn(at, visit) });
  const good = 'text-status-success-fg';
  const plain = 'text-text-muted';
  const bad = 'text-status-danger-fg';
  if (state.kind === 'refused')
    return { icon: 'warning', words: text('saveRefused'), look: bad, aloud: true };
  if (visit.signed !== null)
    return {
      icon: 'check-circle',
      words: text('saveSigned', time(visit.signed.at)),
      look: good,
      aloud: false,
    };
  if (!writing) return { icon: 'eye', words: text('saveReading'), look: plain, aloud: false };
  if (state.kind === 'conflict')
    return { icon: 'warning', words: text('saveConflict'), look: bad, aloud: true };
  if (state.kind === 'saved') {
    // Nothing waits; the green word alone would read as «connected».
    if (!online)
      return {
        icon: 'wifi-slash',
        words: text('saveSavedOffline', time(state.at)),
        look: 'text-status-warning-fg',
        aloud: true,
      };
    const opened = state.at === visit.createdAt;
    return {
      icon: 'cloud-check',
      words: opened ? text('saveOpened', time(state.at)) : text('saveSaved', time(state.at)),
      look: good,
      aloud: false,
    };
  }
  if (!online)
    return {
      icon: 'wifi-slash',
      words: text(keeps ? 'keptState' : 'saveOffline'),
      look: 'text-status-warning-fg',
      aloud: true,
    };
  if (state.kind === 'waiting')
    return {
      icon: 'warning',
      words: text(keeps ? 'keptStateWaiting' : 'saveWaiting'),
      look: 'text-status-warning-fg',
      aloud: true,
    };
  return { icon: 'clock', words: text('saveSaving'), look: plain, aloud: false };
}

/** The chips of what must be seen first, also in the quick review. */
export function VisitAlerts({ visit }: { visit: Visit }) {
  return <AlertChips alerts={visit.alerts} />;
}

interface SaveFacts {
  visit: Visit;
  state: SaveState;
  writing: boolean;
  online: boolean;
  /** What is typed is on the device until it is sent. */
  keeps: boolean;
}

export function AlertsAndSave(facts: SaveFacts) {
  const { visit, state } = facts;
  const text = useClinicalText();
  const mark = useMark(facts);
  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="flex min-w-0 flex-1 basis-(--shifa-width-60) flex-wrap items-center gap-2">
        <span aria-hidden="true" className="text-caption font-medium text-text-muted">
          {text('alertsLabel')}
        </span>
        <VisitAlerts visit={visit} />
      </div>
      <span
        data-testid="save-state"
        data-state={state.kind}
        className={cn('inline-flex items-center gap-2 text-data leading-body', mark.look)}
      >
        <Icon name={mark.icon} />
        {mark.words}
      </span>
      <span role="status" className="sr-only">
        {mark.aloud ? mark.words : ''}
      </span>
    </div>
  );
}
