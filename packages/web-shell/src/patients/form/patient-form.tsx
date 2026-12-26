// The registration and edit form (slice A-03-09; `A03Register`, contract rows "Save new" and
// "Edit"): the sections, the duplicate box (criterion 7: open one, or tick and register anyway,
// archived and hidden candidates included, criteria 11, 27), and the save — `POST /patients` with
// the id chosen once per form (a retry after a lost answer reuses it, criterion 3) or `PATCH
// /patients/:id` with the changes and `expectedUpdatedAt` (criterion 28). Each refusal shows where
// its row says; offline never saves (spec, "Offline").

import { Button, Callout, Checkbox } from '@shifa/ui';
import { type ReactNode, useEffect, useState } from 'react';
import { useUnsaved } from '../../branch-change/unsaved.ts';
import { errorFacts } from '../../client.ts';
import { useShell } from '../../providers.tsx';
import type { Candidate, FormField, PatientChart, TreatingDoctor } from '../data.ts';
import { clock } from '../format.ts';
import { type PatientText, usePatientText } from '../text.ts';
import { CandidatesBox } from './candidates.tsx';
import { CustomFields } from './custom-fields.tsx';
import {
  check,
  createBody,
  type Draft,
  identityChanged,
  type Problems,
  problemCount,
  problemsOf,
  updateBody,
} from './draft.ts';
import { useDuplicates, useFamily } from './lookups.ts';
import { BirthSection, ClinicSection, ContactSection, NameSection } from './sections.tsx';

export interface Saved {
  kind: 'created' | 'updated';
  chart: PatientChart;
}

const LABELS: Record<string, Parameters<PatientText>[0]> = {
  given: 'given',
  father: 'father',
  family: 'family',
  mother: 'mother',
  phone: 'phone',
  phone2: 'phone2',
  sex: 'sex',
  birth: 'birthOrAge',
  previous: 'previous',
  relation: 'relation',
  doctors: 'doctors',
};

type Notice =
  | { kind: 'invalid' }
  | { kind: 'failed' }
  | { kind: 'idTaken' }
  | { kind: 'stale'; name: string | null; at: string };

function useOnline(): boolean {
  const [online, setOnline] = useState(() => navigator.onLine);
  useEffect(() => {
    const on = () => {
      setOnline(true);
    };
    const off = () => {
      setOnline(false);
    };
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);
  return online;
}

export function PatientForm({
  start,
  editing,
  fields,
  doctors,
  doctorsFailed,
  onSaved,
  onOpenChart,
  onCancel,
  onReload,
  onGone,
  onFieldsStale,
  footer,
}: {
  start: Draft;
  editing: PatientChart | null;
  fields: readonly FormField[];
  doctors: readonly TreatingDoctor[] | undefined;
  doctorsFailed: boolean;
  onSaved: (saved: Saved) => void;
  onOpenChart: (id: string) => void;
  onCancel: () => void;
  onReload: () => void;
  onGone: () => void;
  onFieldsStale: () => void;
  /** Where the actions go: the drawer's footer or the full page's. */
  footer: (actions: ReactNode) => ReactNode;
}) {
  const text = usePatientText();
  const { shell } = useShell();
  const online = useOnline();
  const [draft, setDraft] = useState(start);
  useUnsaved({ unsaved: () => JSON.stringify(draft) !== JSON.stringify(start) });
  const [id, setId] = useState(() => crypto.randomUUID());
  const [problems, setProblems] = useState<Problems>({});
  const [notice, setNotice] = useState<Notice | null>(null);
  const [busy, setBusy] = useState(false);
  const [ack, setAck] = useState(false);
  const [ackAsked, setAckAsked] = useState(false);
  const excludeId = editing?.id ?? null;
  const family = useFamily(draft.phone, excludeId);
  const identity = editing === null || identityChanged(draft, editing);
  const [candidates, setCandidates] = useDuplicates(draft, excludeId, identity);
  const askRelation = family !== null && family.holder !== null;
  /** The candidates the member can see: their ids are what "register anyway" acknowledges. */
  const visibleIds = candidates.flatMap((c) => (c.visible && c.card !== null ? [c.card.id] : []));
  // A tick answers the list it was given: a new list (another name typed, a late lookup, a 409)
  // must be ticked again (review B1).
  const listKey = candidates.map((c) => `${c.card?.id ?? ''}:${String(c.fileNumber)}`).join('|');
  const [ackedList, setAckedList] = useState(listKey);
  if (ackedList !== listKey) {
    setAckedList(listKey);
    setAck(false);
  }

  const change = (next: Partial<Draft>) => {
    // A control that reports its own value back (a date picker filled from the chart) changes
    // nothing: no new state, so no render loop.
    const same = (Object.keys(next) as (keyof Draft)[]).every(
      (k) => JSON.stringify(next[k]) === JSON.stringify(draft[k]),
    );
    if (same) return;
    setDraft((d) => ({ ...d, ...next }));
    const cleared = Object.keys(next).map((k) =>
      k === 'birthDate' || k === 'age' || k === 'ageMode' || k === 'ageUnit' ? 'birth' : k,
    );
    setProblems((p) => Object.fromEntries(Object.entries(p).filter(([k]) => !cleared.includes(k))));
  };

  const refused = (error: unknown, status: number): void => {
    const facts = errorFacts(error);
    const body = (error as { error?: Record<string, unknown> } | undefined)?.error ?? {};
    switch (facts.code) {
      case 'validation_failed': {
        const next = problemsOf((body['details'] as { path: string }[] | undefined) ?? []);
        setProblems(next);
        // A refusal on no field the form shows still says that nothing was saved (review N2).
        setNotice(problemCount(next) > 0 ? { kind: 'invalid' } : { kind: 'failed' });
        return;
      }
      case 'doctor_not_member':
        setProblems({ doctors: 'errDoctors' });
        return;
      case 'field_not_editable': {
        const keys = (body['fieldKeys'] as string[] | undefined) ?? [];
        setProblems({ fields: Object.fromEntries(keys.map((k) => [k, 'errField'])) });
        onFieldsStale();
        return;
      }
      case 'previous_file_number_taken':
        setProblems({ previous: 'errPreviousTaken' });
        return;
      case 'possible_duplicate':
        setCandidates((body['candidates'] as Candidate[] | undefined) ?? []);
        setAck(false);
        setAckAsked(true);
        return;
      case 'patient_id_taken':
        setId(crypto.randomUUID());
        setNotice({ kind: 'idTaken' });
        return;
      case 'stale': {
        const stale = body['stale'] as
          | { updatedAt: string; updatedByName: string | null }
          | undefined;
        setNotice({
          kind: 'stale',
          name: stale?.updatedByName ?? null,
          at: stale?.updatedAt ?? '',
        });
        return;
      }
      case 'patient_archived':
      case 'patient_merged':
      case 'not_found':
        onGone();
        return;
      default:
        // A 404 on an edit is the chart gone or hidden; anything else is "not saved, try again".
        if (status === 404) onGone();
        else setNotice({ kind: 'failed' });
    }
  };

  async function send() {
    setBusy(true);
    setNotice(null);
    // Only what the member ticked; hidden candidates count once the list is sent (contract).
    const acknowledged = candidates.length > 0 && ack ? visibleIds : null;
    try {
      if (editing === null) {
        const { data, error, response } = await shell.api.POST('/patients', {
          body: createBody(id, draft, fields, askRelation, acknowledged),
        });
        if (data) onSaved({ kind: 'created', chart: data });
        else refused(error, response.status);
      } else {
        const { data, error, response } = await shell.api.PATCH('/patients/{id}', {
          params: { path: { id: editing.id } },
          body: updateBody(draft, editing, fields, acknowledged, askRelation),
        });
        if (data) onSaved({ kind: 'updated', chart: data });
        else refused(error, response.status);
      }
    } catch {
      setNotice({ kind: 'failed' });
    } finally {
      setBusy(false);
    }
  }

  function save() {
    const found = check(draft, fields);
    setProblems(found);
    if (problemCount(found) > 0) {
      setNotice({ kind: 'invalid' });
      return;
    }
    if (candidates.length > 0 && !ack) {
      setAckAsked(true);
      return;
    }
    void send();
  }

  const named = [
    ...Object.keys(problems)
      .filter((k) => k !== 'fields')
      .map((k) => text(LABELS[k] ?? 'given')),
    ...Object.keys(problems.fields ?? {}).map((k) => fields.find((f) => f.key === k)?.label ?? k),
  ];
  const saveLabel =
    editing !== null
      ? text('saveEdit')
      : candidates.length > 0
        ? text('saveAnyway')
        : text('saveNew');

  return (
    <div className="flex flex-col gap-5">
      {!online && (
        <Callout tone="warning" icon="wifi-slash" title={text('offlineTitle')}>
          {text('offlineText')}
        </Callout>
      )}
      {notice?.kind === 'failed' && (
        <Callout
          tone="danger"
          title={text('failedTitle')}
          action={
            // Through save(): the checks and the tick again, the same id (review B1).
            <Button variant="secondary" size="sm" disabled={!online} onClick={save}>
              {text('retry')}
            </Button>
          }
        >
          {text(editing ? 'failedEditText' : 'failedText')}
        </Callout>
      )}
      {notice?.kind === 'idTaken' && (
        <Callout tone="danger" title={text('failedTitle')}>
          {text('idTakenText')}
        </Callout>
      )}
      {notice?.kind === 'invalid' && named.length > 0 && (
        <Callout tone="danger" title={text('invalidTitle', { count: named.length })}>
          {named.join('، ')}
        </Callout>
      )}
      {notice?.kind === 'stale' && (
        <Callout
          tone="warning"
          icon="clock"
          title={text('staleTitle')}
          action={
            <Button variant="secondary" size="sm" onClick={onReload}>
              {text('staleReload')}
            </Button>
          }
        >
          {text(notice.name === null ? 'staleTextNoName' : 'staleText', {
            name: notice.name ?? '',
            time: notice.at === '' ? '' : clock(notice.at),
          })}
        </Callout>
      )}
      {candidates.length > 0 && (
        <CandidatesBox candidates={candidates} onOpenChart={onOpenChart}>
          <Checkbox
            checked={ack}
            onCheckedChange={(next) => {
              setAck(next);
              setAckAsked(false);
            }}
            description={text('ackHint')}
            error={ackAsked && !ack ? text('ackNeeded') : undefined}
          >
            {text('ack')}
          </Checkbox>
        </CandidatesBox>
      )}
      <NameSection draft={draft} change={change} problems={problems} />
      <ContactSection
        draft={draft}
        change={change}
        problems={problems}
        family={family}
        editing={editing !== null}
        onOpenChart={onOpenChart}
      />
      <BirthSection draft={draft} change={change} problems={problems} />
      <ClinicSection
        draft={draft}
        change={change}
        problems={problems}
        doctors={doctors}
        doctorsFailed={doctorsFailed}
      />
      <CustomFields
        fields={fields}
        values={draft.fields}
        problems={problems.fields}
        onChange={(key, value) => {
          setDraft((d) => ({ ...d, fields: { ...d.fields, [key]: value } }));
        }}
      />
      {footer(
        <>
          <span className="text-caption leading-body text-text-muted">
            {online ? text('requiredNote') : text('offlineShort')}
          </span>
          <span className="flex-1" />
          <Button variant="secondary" onClick={onCancel}>
            {text('cancel')}
          </Button>
          <Button variant="primary" loading={busy} disabled={!online} onClick={save}>
            {saveLabel}
          </Button>
        </>,
      )}
    </div>
  );
}
