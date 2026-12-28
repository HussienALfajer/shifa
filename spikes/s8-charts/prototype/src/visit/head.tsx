// Whose mouth it is and what must be seen first. Beside the note it is the visit's head as it is
// today; over the mouth it takes one line, so that the teeth stand in sight without scrolling.
import { AlertChipList, Badge, cn, Icon, type IconName, RecordHeader } from '@shifa/ui';
import { DOCTOR } from './examples.ts';

export const PATIENT = {
  adult: { name: 'مريض تجريبي', sex: 'ذكر', age: '42 سنة', file: '1042' },
  new: { name: 'مريض جديد تجريبي', sex: 'ذكر', age: '30 سنة', file: '1187' },
  child: { name: 'طفلة تجريبية', sex: 'أنثى', age: '8 سنوات', file: '1105' },
  toddler: { name: 'طفل صغير تجريبي', sex: 'ذكر', age: '4 سنوات', file: '1160' },
} as const;
export type Patient = keyof typeof PATIENT;
export const patientName = (p: Patient) => PATIENT[p].name;

export function Mark({ icon, words, tone }: { icon: IconName; words: string; tone: string }) {
  return (
    <span
      className={cn('inline-flex items-center gap-2 text-data leading-body', tone)}
      role="status"
    >
      <Icon name={icon} />
      {words}
    </span>
  );
}

function Alerts({ patient, compact }: { patient: Patient; compact: boolean }) {
  return (
    <AlertChipList
      compact={compact}
      aria-label="تنبيهات المريض"
      alerts={
        patient === 'adult'
          ? [
              { id: 'a', kind: 'allergy', severity: 'critical', label: 'بنسلين' },
              { id: 'b', kind: 'anticoagulant', severity: 'critical', label: 'وارفارين' },
            ]
          : [{ id: 'n', kind: 'no_known_allergy', severity: 'none' }]
      }
    />
  );
}

export function Head({
  patient,
  inFile,
  signed,
  slim,
  compact,
}: {
  patient: Patient;
  /** The patient's file, not a visit. */
  inFile: boolean;
  signed: boolean;
  slim: boolean;
  compact: boolean;
}) {
  const p = PATIENT[patient];
  const state = signed
    ? { label: 'موقّعة', tone: 'success' as const }
    : { label: 'مسودة', tone: 'warning' as const };
  if (slim)
    return (
      <section
        className="v-slim border-border-default bg-bg-surface"
        data-line={compact}
        aria-label="هوية المريض"
      >
        <h1>{p.name}</h1>
        {compact ? null : (
          <span className="text-caption text-text-muted">
            {`ملف ${p.file} · ${p.sex} · ${p.age}`}
          </span>
        )}
        {inFile || compact ? null : <Badge tone={state.tone}>{state.label}</Badge>}
        <Alerts patient={patient} compact={compact} />
      </section>
    );
  return (
    <>
      <RecordHeader
        title={p.name}
        idLabel="ملف"
        idValue={p.file}
        compact
        badges={[{ label: p.sex }, { label: p.age, icon: 'calendar' }, ...(inFile ? [] : [state])]}
        meta={
          inFile
            ? `آخر تعديل على الأسنان 12/11/2026 بيد ${DOCTOR}`
            : `${DOCTOR} · كشف أسنان · رقم الدور 7`
        }
      />
      <Alerts patient={patient} compact={false} />
    </>
  );
}
