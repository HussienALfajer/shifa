// «مخطط أسناني» as the patient's phone shows it (slice B-01-07; spec B-01b criterion 12;
// design/screens/dental-chart/send-preview): the copy's two arches, and under them all of it in words.
import type { Schemas } from '@shifa/api-client-ts';
import { PatientArches, type PatientKind, PatientMark } from '@shifa/mouth';
import { Button, cn } from '@shifa/ui';
import { type ReactNode, useId, useState } from 'react';
import { fullDate } from '../../appointments/time.ts';
import { type DentalText, listed } from '../../clinical/teeth/text.ts';
import type { MouthCopy } from './data.ts';

type Tooth = Schemas['MouthCopyTooth'];
const KINDS: readonly PatientKind[] = ['found', 'watch', 'has', 'gone', 'plan', 'out'];
const keyOf = (t: Pick<Tooth, 'tooth' | 'beside'>) => `${String(t.tooth)}${t.beside ? '+' : ''}`;
const isNeeding = (t: Tooth) => t.found.length + t.plan.length > 0;
const isHeld = (t: Tooth) => isNeeding(t) || t.has.length > 0;

function Section({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="flex flex-col gap-2">
      <h4 id={id} className="m-0 text-body leading-heading font-bold">
        {title}
      </h4>
      <ul className="m-0 flex list-none flex-col overflow-hidden rounded-overlay border border-border-default bg-bg-surface p-0 *:border-t *:border-border-default *:first:border-t-0">
        {children}
      </ul>
    </section>
  );
}

const Said = ({ kind, children }: { kind: PatientKind; children: ReactNode }) => (
  <span>
    <PatientMark kind={kind} />
    {children}
  </span>
);

function Rows({
  title,
  teeth,
  chosen,
  text,
  onTooth,
}: {
  title: string;
  teeth: readonly Tooth[];
  chosen: string | null;
  text: DentalText;
  onTooth: (key: string) => void;
}) {
  if (teeth.length === 0) return null;
  return (
    <Section title={title}>
      {teeth.map((t) => {
        const key = keyOf(t);
        const { found, has, plan } = t.kinds;
        return (
          <li key={key}>
            <Button
              variant="ghost"
              aria-expanded={chosen === key}
              className="h-auto w-full justify-start rounded-none px-4 py-3 text-start font-normal text-text-default"
              onClick={() => {
                onTooth(key);
              }}
            >
              <span className="flex min-w-0 flex-col gap-0.5 leading-body">
                <b className="font-semibold">
                  {t.place}{' '}
                  <small className="font-normal text-text-muted">
                    {text('toothShort', { number: String(t.tooth) })}
                  </small>
                </b>
                {t.has.map((w) => (
                  <Said key={w} kind={has}>
                    {w}
                  </Said>
                ))}
                {t.found.map((w) => (
                  <Said key={w} kind={found}>
                    {w}
                  </Said>
                ))}
                {t.plan.length > 0 && (
                  <Said kind={plan}>{text('patientPlan', { what: listed(t.plan) })}</Said>
                )}
              </span>
            </Button>
          </li>
        );
      })}
    </Section>
  );
}

export function PatientMouth({
  copy,
  name,
  text,
}: {
  copy: MouthCopy;
  /** The patient's, for whoever follows a child. */
  name: string;
  text: DentalText;
}) {
  const [chosen, setChosen] = useState<string | null>(null);
  const { to, whole } = copy;
  const teeth = copy.teeth.filter(isHeld);
  const needs = teeth.filter(isNeeding);
  const rest = teeth.filter((t) => !isNeeding(t));
  const there = new Set<PatientKind>([
    ...teeth.flatMap((t) => [
      ...(t.found.length > 0 ? [t.kinds.found] : []),
      ...(t.has.length > 0 ? [t.kinds.has] : []),
      ...(t.plan.length > 0 ? [t.kinds.plan] : []),
    ]),
    ...whole.map((w) => w.kind),
  ]);
  const pick = (key: string) => {
    setChosen(chosen === key ? null : key);
  };
  const told = teeth.find((t) => keyOf(t) === chosen);
  const pressed = chosen === null || chosen.endsWith('+') ? null : Number(chosen);
  return (
    <section
      aria-label={text('previewAs')}
      data-testid="patient-mouth"
      className="mx-auto flex w-full max-w-(--shifa-width-90) flex-col gap-3 rounded-overlay border border-border-default bg-bg-app p-4 text-body leading-body"
    >
      <h3 className="m-0 text-heading leading-heading font-bold">
        {text('patientTitle', { to, name })}
      </h3>
      <p className="m-0 text-caption leading-body text-text-muted">
        {text('patientBy', { date: fullDate(copy.takenOn), doctor: copy.doctorName })}
      </p>
      <div
        aria-live="polite"
        className={cn(
          'rounded-overlay border border-brand-primary bg-bg-surface p-4',
          'min-h-(--shifa-width-24)',
        )}
      >
        {told !== undefined && (
          <h4 className="m-0 text-body leading-heading font-bold">
            {told.place}{' '}
            <small className="font-normal text-text-muted">
              {text('toothShort', { number: String(told.tooth) })}
            </small>
          </h4>
        )}
        <p className="m-0">
          {told?.words ?? text(chosen === null ? 'patientHint' : 'patientNothingOn')}
        </p>
      </div>
      <div
        data-theme="light"
        className="rounded-overlay border border-border-default bg-clinical-sheet-bg-light p-3 text-text-default"
      >
        <PatientArches
          teeth={copy.teeth}
          chosen={pressed}
          right={text('patientRight', { to })}
          left={text('patientLeft', { to })}
          onTooth={(n) => {
            pick(String(n));
          }}
        />
        <ul
          aria-label={text('patientKey')}
          className="m-0 mt-2 flex list-none flex-wrap justify-center gap-x-4 gap-y-1 p-0 text-caption"
        >
          {KINDS.filter((k) => there.has(k)).map((k) => (
            <li key={k}>
              <PatientMark kind={k} />
              {text(`kindOf_${k}`)}
            </li>
          ))}
        </ul>
      </div>
      {teeth.length + whole.length === 0 && (
        <p className="m-0 text-caption text-text-muted">{text('patientNothing')}</p>
      )}
      <Rows title={text('patientNeeds')} teeth={needs} chosen={chosen} text={text} onTooth={pick} />
      {whole.length > 0 && (
        <Section title={text('patientWhole')}>
          {whole.map((w) => (
            <li key={w.text} className="px-4 py-3">
              <Said kind={w.kind}>{w.text}</Said>
            </li>
          ))}
        </Section>
      )}
      {needs.length === 0 && teeth.length > 0 && !whole.some((w) => w.kind === 'plan') && (
        <p className="m-0 text-caption text-text-muted">{text('patientNoPlan')}</p>
      )}
      <Rows title={text('patientHas')} teeth={rest} chosen={chosen} text={text} onTooth={pick} />
    </section>
  );
}
