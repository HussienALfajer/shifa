// «سجّل اتصالًا» (slice A-12-05; drawing `A12Report`, state `call`; spec A-12 criterion 56): what came
// of a call about an installment. Asked again after no answer, the same words keep their command id,
// so a call is written once; other words are another call.
import {
  Button,
  Callout,
  DatePicker,
  Dialog,
  DialogActions,
  DialogContent,
  Radio,
  RadioGroup,
} from '@shifa/ui';
import { useRef, useState } from 'react';
import { useShell } from '../../providers.tsx';
import { type CallProblem, type Installment, sendCall } from '../data.ts';
import { useReportingText } from '../text.ts';

type Outcome = 'promised' | 'no_answer' | 'wrong_number';
const OUTCOMES = [
  ['promised', 'promised'],
  ['no_answer', 'noAnswer'],
  ['wrong_number', 'wrongNumber'],
] as const;

const PROBLEM = {
  paid: 'callPaid',
  past: 'callPast',
  offline: 'callOffline',
  failed: 'callFailed',
} as const satisfies Record<CallProblem, string>;

export function CallDialog({
  installment,
  name,
  today,
  onSaved,
  onPaid,
  onClose,
}: {
  installment: Installment;
  /** Whose installment it is. */
  name: string;
  /** The branch's day: a promise is of it or after it. */
  today: string;
  onSaved: (call: NonNullable<Installment['lastCall']>) => void;
  /** Somebody paid it meanwhile: the list is out of date. */
  onPaid: () => void;
  onClose: () => void;
}) {
  const text = useReportingText();
  const { shell } = useShell();
  const [result, setResult] = useState<Outcome>('no_answer');
  const [day, setDay] = useState<string | null>(null);
  const [problem, setProblem] = useState<CallProblem | null>(null);
  const sent = useRef<{ words: string; id: string } | null>(null);
  const promised = result === 'promised';
  const early = promised && day !== null && day < today;
  const send = async () => {
    const words = `${result}:${promised ? (day ?? '') : ''}`;
    if (sent.current?.words !== words) sent.current = { words, id: crypto.randomUUID() };
    setProblem(null);
    const answer = await sendCall(shell.api, installment.id, {
      commandId: sent.current.id,
      result,
      ...(promised && day !== null ? { promisedOn: day } : {}),
    });
    if (!answer.ok) {
      setProblem(answer.problem);
      if (answer.problem === 'paid') onPaid();
    } else if (answer.call) onSaved(answer.call);
  };
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        title={text('callTitle')}
        description={name}
        closeLabel={text('close')}
        className="w-(--shifa-size-command)"
      >
        <div className="flex flex-col gap-4">
          {problem !== null && problem !== 'past' && (
            <Callout tone={problem === 'paid' ? 'warning' : 'danger'}>
              {text(PROBLEM[problem])}
            </Callout>
          )}
          <RadioGroup
            label={text('callResult')}
            value={result}
            onValueChange={(value) => {
              const next = OUTCOMES.find(([o]) => o === value)?.[0];
              if (next !== undefined) setResult(next);
            }}
          >
            {OUTCOMES.map(([value, word]) => (
              <Radio key={value} value={value}>
                {text(word)}
              </Radio>
            ))}
          </RadioGroup>
          {promised && (
            <DatePicker
              label={text('callPromiseDay')}
              required
              value={day}
              min={today}
              error={early || problem === 'past' ? text('callPast') : undefined}
              onValueChange={(next) => {
                setDay(next);
                setProblem(null);
              }}
            />
          )}
          <DialogActions>
            <Button variant="ghost" onClick={onClose}>
              {text('cancel')}
            </Button>
            <Button
              variant="primary"
              disabled={(promised && (day === null || early)) || problem === 'paid'}
              onClick={send}
            >
              {text('callSave')}
            </Button>
          </DialogActions>
        </div>
      </DialogContent>
    </Dialog>
  );
}
