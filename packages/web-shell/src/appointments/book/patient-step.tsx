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
import { useState } from 'react';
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

interface QuickDraft {
  given: string;
  father: string;
  family: string;
  phone: string;
  sex: 'female' | 'male' | null;
  age: number | null;
}

const EMPTY: QuickDraft = { given: '', father: '', family: '', phone: '', sex: null, age: null };

/** The short registration of a new chart inside the booking. */
export function QuickRegister({ onChoose }: { onChoose: (patient: BookPatient) => void }) {
  const text = useAppointmentText();
  const { shell } = useShell();
  const [draft, setDraft] = useState<QuickDraft>(EMPTY);
  const [id] = useState(newAppointmentId);
  const [tried, setTried] = useState(false);
  const [phoneBad, setPhoneBad] = useState(false);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [ack, setAck] = useState(false);
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<QuickDraft>) => {
    setDraft((d) => ({ ...d, ...patch }));
  };
  const missing = (v: unknown) =>
    tried && (v === '' || v === null) ? text('required') : undefined;

  async function register() {
    setTried(true);
    const { given, father, family, phone, sex, age } = draft;
    if (!given.trim() || !family.trim() || !phone.trim() || sex === null || age === null) return;
    setBusy(true);
    try {
      const { data, error, response } = await shell.api.POST('/patients', {
        body: {
          id,
          givenName: given.trim(),
          fatherName: father.trim() === '' ? null : father.trim(),
          familyName: family.trim(),
          contactPhone: phone.trim(),
          sex,
          age: { value: age, unit: 'years' },
          // The charts the member can see: their ids are what "register anyway" acknowledges.
          acknowledgedCandidateIds: ack
            ? candidates.flatMap((c) => (c.visible && c.card !== null ? [c.card.id] : []))
            : [],
        },
      });
      if (data) {
        onChoose({ id: data.id, displayName: data.displayName, fileNumber: data.fileNumber });
        return;
      }
      const body = (error as { error?: Schemas['ErrorBody'] } | undefined)?.error;
      if (body?.code === 'possible_duplicate') setCandidates(body.candidates ?? []);
      else if (response.status === 400) setPhoneBad(true);
    } catch {
      // No answer: the button stays to send again with the same id.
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
        error={missing(draft.given.trim())}
        onValueChange={(v) => {
          set({ given: v });
        }}
      />
      <Input
        label={text('fatherName')}
        hint={text('optional')}
        value={draft.father}
        onValueChange={(v) => {
          set({ father: v });
        }}
      />
      <Input
        label={text('familyName')}
        required
        value={draft.family}
        error={missing(draft.family.trim())}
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
        error={phoneBad ? text('phoneInvalid') : missing(draft.phone.trim())}
        onValueChange={(v) => {
          setPhoneBad(false);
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
        error={missing(draft.age)}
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
      <div className="flex justify-end sm:col-span-2">
        <Button variant="primary" loading={busy} onClick={() => void register()}>
          {text('quickSave')}
        </Button>
      </div>
    </div>
  );
}
