// Writing the summary (slice A-11b-06; `A11bRelease`, states `edit`, `long`, `noAccount`; spec A-11b
// criteria 21, 54): prepared from the diagnoses, the plan and the follow-up, read as the patient
// will read it, and sent only by the doctor's press. The note's own text never enters it.
import { RELEASE_RULES } from '@shifa/contracts';
import { Button, Callout, Input, Textarea } from '@shifa/ui';
import { useState } from 'react';
import type { Visit } from '../../clinical/data.ts';
import { Leave } from '../../clinical/leave.tsx';
import { latin, useClinicAppText } from '../text.ts';
import type { SummaryWords, VisitRelease } from './data.ts';
import { PhonePreview } from './preview.tsx';

const trimmed = (words: SummaryWords): SummaryWords => ({
  found: words.found.trim(),
  todo: words.todo.trim(),
  followUp: words.followUp.trim(),
});
const lengthOf = ({ found, todo, followUp }: SummaryWords) =>
  found.length + todo.length + followUp.length;
const count = (n: number) => latin(n.toLocaleString('en-US'));

export function SummaryEditor({
  visit,
  start,
  prepared,
  account,
  about,
  edited,
  online,
  busy,
  problem,
  onSend,
  onClose,
}: {
  visit: Visit;
  start: SummaryWords;
  /** Just prepared from the visit, not what was sent before. */
  prepared: boolean;
  account: VisitRelease['account'];
  about: string;
  edited: string | null;
  online: boolean;
  busy: boolean;
  problem: string | null;
  onSend: (words: SummaryWords) => void;
  onClose: () => void;
}) {
  const text = useClinicAppText();
  const { sex } = visit.patient;
  const [typed, setTyped] = useState(start);
  const words = trimmed(typed);
  const length = lengthOf(words);
  const over = length - RELEASE_RULES.summaryMax;
  const [tried, setTried] = useState(false);
  const empty = length === 0;
  const change = (part: Partial<SummaryWords>) => {
    setTyped((now) => ({ ...now, ...part }));
  };
  const values = { count: count(length), max: count(RELEASE_RULES.summaryMax) };
  // The longest of the three is where there is most to shorten.
  const longest = words.found.length > words.todo.length ? 'found' : 'todo';
  const tooLong = (part: 'found' | 'todo') =>
    over > 0 && longest === part ? text('summaryTooLong', { count: over }) : undefined;
  return (
    <div className="flex flex-col gap-4" data-testid="summary-editor">
      <Leave dirty={!busy && JSON.stringify(typed) !== JSON.stringify(start)} />
      {account === 'none' && (
        <Callout tone="info" title={text('summaryNoAccountTitle', { sex })}>
          {text('summaryNoAccountText', { sex })}
        </Callout>
      )}
      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-3">
          <Textarea
            label={text('summaryFound')}
            value={typed.found}
            disabled={busy}
            error={tried && empty ? text('summaryEmpty') : tooLong('found')}
            onValueChange={(found) => {
              change({ found });
            }}
          />
          <Textarea
            label={text('summaryTodo')}
            value={typed.todo}
            disabled={busy}
            error={tooLong('todo')}
            onValueChange={(todo) => {
              change({ todo });
            }}
          />
          <Input
            label={text('summaryFollowUp')}
            value={typed.followUp}
            disabled={busy}
            onValueChange={(followUp) => {
              change({ followUp });
            }}
          />
          <p className="m-0 text-caption leading-body text-text-muted">
            {text(prepared ? 'summaryCount' : 'summaryCountEdit', values)}
          </p>
        </div>
        <div className="flex min-w-0 flex-col gap-2">
          <span className="text-caption leading-body text-text-muted">
            {text('summaryPreview', { sex })}
          </span>
          <PhonePreview words={typed} about={about} edited={edited} />
        </div>
      </div>
      {problem !== null && (
        <Callout tone="danger" data-testid="summary-problem">
          {problem}
        </Callout>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="primary"
          loading={busy}
          disabled={over > 0 || !online}
          onClick={() => {
            setTried(true);
            if (!empty) onSend(words);
          }}
        >
          {text(account === 'none' ? 'summaryKeep' : 'summarySend', { sex })}
        </Button>
        <Button variant="ghost" disabled={busy} onClick={onClose}>
          {text('summaryNotNow')}
        </Button>
        {!online && (
          <span className="text-caption leading-body text-text-muted">{text('offlineAction')}</span>
        )}
      </div>
    </div>
  );
}
