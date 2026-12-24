// The request a doctor sends (slice A-11a-03; `A11Verify`: `form`, `upload`, `missing`, `returned`,
// `renew`, `edit`; spec A-11a criteria 1, 3, 4): the fields, the papers it needs and one button, which
// says what is missing instead of waiting for it. A paper is on the server as soon as it is chosen, so
// only the typed fields are lost by leaving.
import { DEFAULT_TIME_ZONE, VERIFICATION_RULES } from '@shifa/contracts';
import { Button, Callout, DatePicker, Input, Select } from '@shifa/ui';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { useSignedIn } from '../account/data.ts';
import { useOnline } from '../appointments/book/use-booking.ts';
import type { ClinicalResult } from '../clinical/data.ts';
import { Leave } from '../clinical/leave.tsx';
import { Panel } from '../clinical/panel.tsx';
import { useShell } from '../providers.tsx';
import { RefusedNote } from '../public-page/frame.tsx';
import { joined, specialtyWord, usePublicPageText } from '../public-page/text.ts';
import { todayIn } from '../scheduling/format.ts';
import { type Details, useOwnWrite, type Verification, verificationKey } from './data.ts';
import { PAPER, PapersCard } from './papers-card.tsx';
import {
  changedFields,
  type Draft,
  draftOf,
  type Field,
  fieldProblems,
  lacking,
  type Mode,
  papersFor,
} from './request-draft.ts';
import { useVerificationText, type VerificationText } from './text.ts';
import { usePapers } from './use-papers.ts';

const SPECIALTIES: readonly Details['specialty'][] = ['general', 'dental', 'orthopedics'];

const FIELD_LABEL = {
  name: 'name',
  specialty: 'specialty',
  licenceNumber: 'licence',
  licenceEndsOn: 'factLicence',
} as const satisfies Record<Field, string>;

function Fields({
  draft,
  wrong,
  locked,
  set,
}: {
  draft: Draft;
  wrong: readonly Field[];
  locked: boolean;
  set: (change: Partial<Draft>) => void;
}) {
  const text = useVerificationText();
  const page = usePublicPageText();
  return (
    <Panel title={text('formTitle')}>
      <Input
        label={text('name')}
        value={draft.name}
        maxLength={VERIFICATION_RULES.nameMax}
        disabled={locked}
        error={wrong.includes('name') ? text('nameError') : undefined}
        onValueChange={(name) => {
          set({ name });
        }}
      />
      <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2">
        <Select
          label={text('specialty')}
          items={SPECIALTIES.map((value) => ({ value, label: specialtyWord(page, value) }))}
          value={draft.specialty}
          hint={text('specialtyHint')}
          disabled={locked}
          error={wrong.includes('specialty') ? text('specialtyError') : undefined}
          onValueChange={(value) => {
            set({ specialty: SPECIALTIES.find((s) => s === value) ?? null });
          }}
        />
        <Input
          label={text('licence')}
          dir="ltr"
          value={draft.licenceNumber}
          maxLength={VERIFICATION_RULES.licenceMax}
          disabled={locked}
          error={wrong.includes('licenceNumber') ? text('licenceError') : undefined}
          onValueChange={(licenceNumber) => {
            set({ licenceNumber });
          }}
        />
        <DatePicker
          label={text('ends')}
          value={draft.licenceEndsOn}
          disabled={locked}
          error={wrong.includes('licenceEndsOn') ? text('endsError') : undefined}
          onValueChange={(licenceEndsOn) => {
            set({ licenceEndsOn });
          }}
        />
      </div>
    </Panel>
  );
}

function TipsCard() {
  const text = useVerificationText();
  return (
    <Panel title={text('tipsTitle')}>
      <ul className="m-0 flex list-disc flex-col gap-3 ps-5 text-data leading-body">
        <li>{text('tipWhole')}</li>
        <li>{text('tipLight')}</li>
        <li>{text('tipRead')}</li>
      </ul>
    </Panel>
  );
}

type Problem = 'missing' | 'nothing' | null;

/** What a 400 names: fields to mark, or that nothing changed. */
function refusedFields(result: ClinicalResult<Verification>): {
  wrong: Field[];
  problem: Problem;
} | null {
  if (result.kind !== 'refused' || result.status !== 400) return null;
  const details = result.error.details ?? [];
  if (details.some((d) => d.reason === 'nothing_changed')) return { wrong: [], problem: 'nothing' };
  const named = (['name', 'specialty', 'licenceNumber', 'licenceEndsOn'] as const).filter((field) =>
    details.some((d) => d.path === `body.${field}`),
  );
  const papers = details.some((d) => d.reason === 'paper_missing');
  return named.length > 0 || papers ? { wrong: named, problem: 'missing' } : null;
}

function beside(
  text: VerificationText,
  mode: Mode,
  left: number,
  changed: boolean,
): string | undefined {
  if (mode === 'returned') return left > 0 ? text('leftReturned') : undefined;
  if (mode === 'edit') return left > 0 || !changed ? text('leftChange') : undefined;
  return left > 0 ? text('leftPapers', { count: left }) : undefined;
}

const SEND = { first: 'send', renew: 'send', edit: 'sendChange' } as const;

export function RequestForm({
  state,
  mode,
  name,
  head,
  onSent,
  onBack,
}: {
  state: Verification;
  mode: Mode;
  /** The person's name, for a first request. */
  name: string;
  /** The card above, with what must be mended inside it. */
  head: (note: ReactNode) => ReactNode;
  onSent: () => void;
  /** Back to what is verified; not for a request that must be sent. */
  onBack?: () => void;
}) {
  const text = useVerificationText();
  const page = usePublicPageText();
  const { shell } = useShell();
  const online = useOnline();
  const userId = useSignedIn()?.userId ?? '';
  const write = useOwnWrite<Verification>(verificationKey(userId));
  const papers = usePapers();
  const [start] = useState(() => draftOf(state, mode, name));
  const [draft, setDraft] = useState(start);
  const [wrong, setWrong] = useState<readonly Field[]>([]);
  const [problem, setProblem] = useState<Problem>(null);
  const [fixing, setFixing] = useState(false);
  const top = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (problem !== null) top.current?.scrollIntoView({ block: 'nearest' });
  }, [problem]);

  const changed = changedFields(draftOf(state, 'edit', name), draft);
  const typed = changedFields(start, draft).length > 0;
  const kinds = papersFor(mode, state, changed, papers.steps);
  const left = lacking(mode, state, kinds);
  const sending = write.busy !== null;
  const locked = sending || !online;
  // A returned request shows its papers; its data when asked for, or when some of it must change.
  const withFields = mode !== 'returned' || fixing || wrong.length > 0 || typed;
  const waits =
    (mode === 'returned' && left.length > 0) ||
    (mode === 'edit' && (left.length > 0 || changed.length === 0));

  const set = (change: Partial<Draft>) => {
    setDraft((now) => ({ ...now, ...change }));
    const mended = Object.keys(change);
    setWrong((now) => now.filter((field) => !mended.includes(field)));
    setProblem(null);
    write.clear();
  };

  const send = async () => {
    const bad = fieldProblems(draft, todayIn(DEFAULT_TIME_ZONE));
    setWrong(bad);
    const { specialty } = draft;
    if (bad.length > 0 || left.length > 0 || specialty === null) {
      setProblem('missing');
      return;
    }
    setProblem(null);
    const body = {
      name: draft.name.trim(),
      specialty,
      licenceNumber: draft.licenceNumber.trim(),
      licenceEndsOn: draft.licenceEndsOn,
    };
    const result = await write.send('send', [state.version, body], (commandId) =>
      shell.api.POST('/me/verification/submit', {
        body: { ...body, commandId, expectVersion: state.version },
      }),
    );
    if (result.kind === 'ok') {
      onSent();
      return;
    }
    const named = refusedFields(result);
    if (named) {
      write.clear();
      setWrong(named.wrong);
      setProblem(named.problem);
    }
  };

  const lacks = [
    ...wrong.map((field) => text(FIELD_LABEL[field])),
    ...left.map((kind) => text(PAPER[kind])),
  ];
  const note =
    problem === 'missing' ? (
      <Callout tone="danger" icon="warning" title={text('missingTitle')}>
        {`${joined(page, lacks)}.`}
      </Callout>
    ) : problem === 'nothing' ? (
      <Callout tone="info" title={text('nothingTitle')}>
        {text('nothingText')}
      </Callout>
    ) : null;
  const words = beside(text, mode, left.length, changed.length > 0);
  return (
    <>
      <Leave dirty={typed && !sending} />
      <div ref={top}>{head(note)}</div>
      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-3">
        <div className="flex min-w-0 flex-col gap-5 xl:col-span-2">
          {withFields && <Fields draft={draft} wrong={wrong} locked={locked} set={set} />}
          {kinds.length > 0 && (
            <PapersCard
              state={state}
              mode={mode}
              kinds={kinds}
              steps={papers.steps}
              locked={locked}
              onFile={(kind, file) => {
                setProblem(null);
                void papers.pick(kind, file);
              }}
            />
          )}
          <RefusedNote why={write.refused} />
          <div className="flex flex-wrap items-center gap-3">
            <Button
              variant="primary"
              loading={sending}
              disabled={!online || papers.busy || waits}
              onClick={() => void send()}
            >
              {mode === 'returned'
                ? text('sendPaper', {
                    count: state.papers.filter((p) => p.state === 'returned' || p.state === 'ready')
                      .length,
                  })
                : text(SEND[mode])}
            </Button>
            {onBack !== undefined && (
              <Button variant="secondary" disabled={sending} onClick={onBack}>
                {text('back')}
              </Button>
            )}
            {!withFields && (
              <Button
                variant="ghost"
                disabled={locked}
                onClick={() => {
                  setFixing(true);
                }}
              >
                {text('fixData')}
              </Button>
            )}
            {words !== undefined && (
              <span className="min-w-0 text-caption leading-body text-text-muted">{words}</span>
            )}
          </div>
        </div>
        <TipsCard />
      </div>
    </>
  );
}
