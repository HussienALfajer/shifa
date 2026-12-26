// The booking form's patient (slice A-04-07 part 2; `A04Book` `blank`, `search`, `quick`, `slot`):
// the chosen chart with its file number and its next appointment (improvement 1); the A-03 search
// (`POST /patients/search`, the term in the body only) with «اختيار»; the short quick registration
// (father's name optional, improvement 12) that answers the chart, or the similar charts to choose
// from or acknowledge (`possible_duplicate`, A-03-04).
import type { Schemas } from '@shifa/api-client-ts';
import {
  Avatar,
  Badge,
  Button,
  Callout,
  Checkbox,
  Input,
  NumberInput,
  Radio,
  RadioGroup,
  RecordList,
} from '@shifa/ui';
import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import {
  type QuickErrors,
  type QuickFields,
  quickErrors,
  quickErrorsOf,
  quickMissing,
  quickPatient,
} from '../../patients/quick.ts';
import { usePatientText } from '../../patients/text.ts';
import { useSearch } from '../../patients/use-search.ts';
import { useShell } from '../../providers.tsx';
import { newAppointmentId } from '../data.ts';
import { type AppointmentText, useAppointmentText } from '../text.ts';
import type { BookPatient } from './book-appointment.tsx';

type Candidate = Schemas['DuplicateCandidate'];

export function ChosenPatient({
  patient,
  next,
  onChange,
}: {
  patient: BookPatient;
  /** «له موعد في 09/12», or null. */
  next: string | null;
  onChange: (() => void) | null;
}) {
  const text = useAppointmentText();
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Avatar name={patient.displayName} size="md" />
      <span className="flex min-w-0 flex-1 flex-col">
        <strong className="text-body font-semibold">{patient.displayName}</strong>
        <span className="text-data text-text-muted">
          {text('fileNumber', { number: patient.fileNumber })}
        </span>
      </span>
      {next !== null && <Badge tone="info">{next}</Badge>}
      {patient.noShowCount !== undefined && patient.noShowCount > 0 && (
        <Badge tone="warning">{text('noShowTimes', { count: patient.noShowCount })}</Badge>
      )}
      {onChange && (
        <Button variant="ghost" size="sm" onClick={onChange}>
          {text('change')}
        </Button>
      )}
    </div>
  );
}

function searchLine(text: AppointmentText, kind: string) {
  if (kind === 'short') return text('searchShort');
  if (kind === 'error' || kind === 'rate') return text('searchError');
  return null;
}

export function PatientSearch({
  onChoose,
  onQuick,
}: {
  onChoose: (patient: BookPatient) => void;
  /** «تسجيل سريع», or null without the right to register charts. */
  onQuick: (() => void) | null;
}) {
  const text = useAppointmentText();
  const [term, setTerm] = useState('');
  const { state } = useSearch(term, false);
  const results = state.kind === 'done' ? state.answer.results : [];
  const line = searchLine(text, state.kind);
  return (
    <div className="flex flex-col gap-3">
      <Input
        type="search"
        label={text('searchPatient')}
        hint={text('searchHint')}
        startIcon="magnifying-glass"
        dir="auto"
        value={term}
        onValueChange={setTerm}
      />
      {line !== null && <p className="m-0 text-data text-text-muted">{line}</p>}
      {state.kind === 'done' && results.length === 0 && (
        <p className="m-0 text-data text-text-muted">{text('searchNone')}</p>
      )}
      {results.length > 0 && (
        <RecordList
          aria-label={text('results')}
          layout="stack"
          size="sm"
          items={results.map((r) => ({
            id: r.id,
            title: r.displayName,
            matches: r.matchedParts,
            details: [{ text: text('fileNumber', { number: r.fileNumber }) }],
            action: {
              label: text('choose'),
              variant: 'secondary',
              onClick: () => {
                onChoose({
                  id: r.id,
                  displayName: r.displayName,
                  fileNumber: r.fileNumber,
                  noShowCount: r.noShowCount,
                });
              },
            },
          }))}
        />
      )}
      {onQuick && (
        <div className="flex items-center gap-2">
          <span className="text-caption text-text-muted">{text('notFoundAsk')}</span>
          <Button variant="secondary" size="sm" startIcon="plus" onClick={onQuick}>
            {text('quickRegister')}
          </Button>
        </div>
      )}
    </div>
  );
}

const EMPTY: QuickFields = { given: '', father: '', family: '', phone: '', sex: null, age: null };

/** The short registration of a new chart inside the booking. */
export function QuickRegister({ onChoose }: { onChoose: (patient: BookPatient) => void }) {
  const text = useAppointmentText();
  const patientText = usePatientText();
  const { shell } = useShell();
  const navigate = useNavigate();
  const [draft, setDraft] = useState<QuickFields>(EMPTY);
  const [id] = useState(newAppointmentId);
  const [tried, setTried] = useState(false);
  /** The server's 400: the fields it named, or none this form shows. */
  const [refused, setRefused] = useState<QuickErrors | null>(null);
  const [failed, setFailed] = useState<'quickNoAnswer' | 'quickFailed' | 'quickTaken' | null>(null);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [ack, setAck] = useState(false);
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<QuickFields>) => {
    setRefused(null);
    setDraft((d) => ({ ...d, ...patch }));
  };
  const missing = (v: unknown) =>
    tried && (v === '' || v === null) ? text('required') : undefined;
  const errors = { ...(tried ? quickErrors(draft) : {}), ...refused };
  const errorOf = (name: keyof QuickErrors) => {
    const key = errors[name];
    return key ? patientText(key) : undefined;
  };

  async function register() {
    setTried(true);
    if (quickMissing(draft) || Object.keys(quickErrors(draft)).length > 0) return;
    setBusy(true);
    setRefused(null);
    setFailed(null);
    try {
      const { data, error, response } = await shell.api.POST('/patients', {
        body: quickPatient(
          id,
          draft,
          ack ? candidates.flatMap((c) => (c.visible && c.card !== null ? [c.card.id] : [])) : [],
        ),
      });
      if (data) {
        onChoose({ id: data.id, displayName: data.displayName, fileNumber: data.fileNumber });
        return;
      }
      const body = (error as { error?: Schemas['ErrorBody'] } | undefined)?.error;
      if (body?.code === 'possible_duplicate') setCandidates(body.candidates ?? []);
      else if (response.status === 400) setRefused(quickErrorsOf(body?.details ?? []));
      // A lost answer had saved it, and what was typed since is another chart to the server.
      else setFailed(body?.code === 'patient_id_taken' ? 'quickTaken' : 'quickFailed');
    } catch {
      // The button stays to send again with the same id.
      setFailed('quickNoAnswer');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <Callout tone="info">{text('quickNote')}</Callout>
      </div>
      <Input
        label={text('givenName')}
        required
        value={draft.given}
        error={errorOf('given') ?? missing(draft.given.trim())}
        onValueChange={(v) => {
          set({ given: v });
        }}
      />
      <Input
        label={text('fatherName')}
        hint={text('optional')}
        value={draft.father}
        error={errorOf('father')}
        onValueChange={(v) => {
          set({ father: v });
        }}
      />
      <Input
        label={text('familyName')}
        required
        value={draft.family}
        error={errorOf('family') ?? missing(draft.family.trim())}
        onValueChange={(v) => {
          set({ family: v });
        }}
      />
      <Input
        label={text('contactPhone')}
        type="tel"
        dir="ltr"
        required
        value={draft.phone}
        error={errorOf('phone') ?? missing(draft.phone.trim())}
        onValueChange={(v) => {
          set({ phone: v });
        }}
      />
      <RadioGroup
        label={text('sex')}
        orientation="horizontal"
        required
        value={draft.sex}
        error={missing(draft.sex)}
        onValueChange={(v) => {
          set({ sex: v === 'male' ? 'male' : 'female' });
        }}
      >
        <Radio value="female">{text('female')}</Radio>
        <Radio value="male">{text('male')}</Radio>
      </RadioGroup>
      <NumberInput
        label={text('ageYears')}
        hint={text('ageHint')}
        unit={text('yearUnit')}
        min={0}
        max={120}
        required
        value={draft.age}
        error={errorOf('age') ?? missing(draft.age)}
        onValueChange={(v) => {
          set({ age: v });
        }}
      />
      {candidates.length > 0 && (
        <div className="flex flex-col gap-3 sm:col-span-2">
          <Callout tone="warning" title={text('similarTitle')}>
            {text('similarText')}
          </Callout>
          <RecordList
            aria-label={text('similarTitle')}
            layout="stack"
            size="sm"
            items={candidates.flatMap(({ card, fileNumber }) =>
              card === null
                ? []
                : [
                    {
                      id: card.id,
                      title: card.displayName,
                      details: [{ text: text('fileNumber', { number: fileNumber }) }],
                      action: {
                        label: text('choose'),
                        variant: 'secondary' as const,
                        onClick: () => {
                          onChoose({ id: card.id, displayName: card.displayName, fileNumber });
                        },
                      },
                    },
                  ],
            )}
          />
          <Checkbox checked={ack} onCheckedChange={setAck}>
            {text('ackSimilar')}
          </Checkbox>
        </div>
      )}
      {refused !== null && Object.keys(refused).length === 0 && (
        <div className="sm:col-span-2">
          <Callout
            tone="danger"
            action={
              <Button
                size="sm"
                variant="secondary"
                onClick={() => void navigate({ to: '/patients' })}
              >
                {text('quickOpenPatients')}
              </Button>
            }
          >
            {text('quickRefused')}
          </Callout>
        </div>
      )}
      {failed !== null && (
        <div className="sm:col-span-2">
          <Callout tone={failed === 'quickFailed' ? 'danger' : 'warning'} data-kind={failed}>
            {text(failed)}
          </Callout>
        </div>
      )}
      <div className="flex justify-end sm:col-span-2">
        {/* Refused as it is: the same again is refused again, until a field changes. */}
        <Button
          variant="primary"
          loading={busy}
          disabled={refused !== null}
          onClick={() => void register()}
        >
          {text('quickSave')}
        </Button>
      </div>
    </div>
  );
}
