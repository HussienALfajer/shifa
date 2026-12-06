// «إضافة شاشة» in three steps (slice A-05-15; drawing `A05Screens` states `add`, `code`, `wrong`,
// `expired`, `locked`, `paired`; spec A-05 criteria 19, 45; G19, I19): 1. the name and what it
// shows (POST /queue/screens, the screen unpaired); 2. the 6-digit code the TV shows (Arabic-Indic
// digits accepted), a wrong code naming the attempts left, an expired one asking for a new code,
// locked after 5; 3. paired, with «اختبار الشاشة». Opened from the TV's QR, the code is filled
// (I19). An unpaired screen of the list starts at step 2. The code is never logged or stored.
import {
  Button,
  Callout,
  Dialog,
  DialogActions,
  DialogContent,
  OtpInput,
  useToast,
} from '@shifa/ui';
import { useState } from 'react';
import { allOf, choiceProblem, type Pickable, ScreenForm } from './screen-form.tsx';
import type { QueueScreen, ScreenChoice, SetupWrites } from './setup-data.ts';
import { type SetupText, testToast, useSetupText } from './text.ts';

type Step = 'name' | 'code' | 'done';
type CodeTrouble =
  | { kind: 'wrong'; attemptsLeft: number | null }
  | { kind: 'expired'; code: string }
  | { kind: 'locked' }
  | null;

/** What a refused step says, in plain words. */
function troubleOf(text: SetupText, code: string | undefined): string {
  return code === 'noAnswer' ? text('noAnswer') : text('refused');
}

export function AddScreenDialog({
  branchId,
  branchName,
  pick,
  writes,
  code: filled,
  resume,
  onSaved,
  onClose,
}: {
  branchId: string;
  /** Named in the dialog: a clinic-wide owner adds to the branch the page shows. */
  branchName: string;
  pick: Pickable;
  writes: SetupWrites;
  /** Six digits from the TV's QR (I19). */
  code: string;
  /** An unpaired screen of the list: straight to the code. */
  resume: QueueScreen | null;
  /** The list changed (a screen added or paired). */
  onSaved: () => void;
  onClose: () => void;
}) {
  const text = useSetupText();
  const toast = useToast();
  const [step, setStep] = useState<Step>(resume ? 'code' : 'name');
  const [choice, setChoice] = useState<ScreenChoice>({
    name: '',
    showBy: 'doctor',
    ids: allOf(pick, 'doctor'),
  });
  const [screen, setScreen] = useState<QueueScreen | null>(resume);
  const [problem, setProblem] = useState<'name' | 'items' | 'tooMany' | 'taken' | null>(null);
  const [code, setCode] = useState(filled);
  const [trouble, setTrouble] = useState<CodeTrouble>(null);
  const [busy, setBusy] = useState(false);

  const create = async () => {
    const found = choiceProblem(choice);
    setProblem(found);
    if (found) return;
    setBusy(true);
    const result = await writes.createScreen(branchId, { ...choice, name: choice.name.trim() });
    setBusy(false);
    if (result.kind === 'ok') {
      setScreen(result.value.screen);
      setStep('code');
      onSaved();
    } else if (result.kind === 'refused' && result.code === 'name_taken') setProblem('taken');
    else toast.show({ title: troubleOf(text, result.kind), type: 'error' });
  };

  const pair = async () => {
    if (!screen) return;
    setBusy(true);
    const result = await writes.pair(screen.id, code);
    setBusy(false);
    if (result.kind === 'ok') {
      // Pairing never renames: the screen keeps the name the owner gave it here.
      setScreen({ ...result.value.screen, name: screen.name });
      setTrouble(null);
      setStep('done');
      onSaved();
      return;
    }
    if (result.kind === 'refused') {
      if (result.code === 'code_invalid') {
        setTrouble({ kind: 'wrong', attemptsLeft: result.attemptsLeft });
        return;
      }
      if (result.code === 'code_expired') {
        setTrouble({ kind: 'expired', code });
        return;
      }
      if (result.code === 'code_locked') {
        setTrouble({ kind: 'locked' });
        return;
      }
    }
    toast.show({ title: troubleOf(text, result.kind), type: 'error' });
  };

  const test = async () => {
    if (!screen) return;
    const result = await writes.test(screen.id);
    toast.show(testToast(text, screen.name, result));
  };

  const steps: { step: Step; label: string }[] = [
    { step: 'name', label: text('stepName') },
    { step: 'code', label: text('stepCode') },
    { step: 'done', label: text('stepDone') },
  ];
  const codeOff =
    code.length !== 6 ||
    trouble?.kind === 'locked' ||
    (trouble?.kind === 'expired' && trouble.code === code);

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent title={text('addTitle')} description={text('addIn', { branch: branchName })}>
        <ol className="m-0 flex list-none flex-wrap gap-3 p-0 text-caption text-text-muted">
          {steps.map((s, index) => (
            <li
              key={s.step}
              aria-current={s.step === step ? 'step' : undefined}
              className={s.step === step ? 'font-semibold text-text-default' : undefined}
            >
              {text('stepOf', { number: index + 1, label: s.label })}
            </li>
          ))}
        </ol>
        {step === 'name' && (
          <>
            <ScreenForm
              choice={choice}
              pick={pick}
              onChange={(next) => {
                setChoice(next);
                setProblem(null);
              }}
              nameError={
                problem === 'name'
                  ? text('nameNeeded')
                  : problem === 'taken'
                    ? text('nameTaken')
                    : undefined
              }
              itemsError={
                problem === 'items'
                  ? text('itemsNeeded')
                  : problem === 'tooMany'
                    ? text('itemsTooMany', { max: 8 })
                    : undefined
              }
            />
            <DialogActions>
              <Button variant="secondary" onClick={onClose}>
                {text('cancel')}
              </Button>
              <Button variant="primary" loading={busy} onClick={() => void create()}>
                {text('toCode')}
              </Button>
            </DialogActions>
          </>
        )}
        {step === 'code' && (
          <>
            <p className="m-0 text-data">{text('codeBody')}</p>
            <OtpInput
              label={text('codeLabel')}
              value={code}
              error={
                trouble?.kind === 'wrong'
                  ? trouble.attemptsLeft === null
                    ? text('codeWrong')
                    : text('codeWrongLeft', { count: trouble.attemptsLeft })
                  : undefined
              }
              onValueChange={(value) => {
                setCode(value);
                if (trouble?.kind === 'wrong') setTrouble(null);
              }}
            />
            {trouble?.kind === 'expired' && (
              <Callout tone="warning" icon="clock" title={text('codeExpiredTitle')}>
                {text('codeExpiredBody')}
              </Callout>
            )}
            {trouble?.kind === 'locked' && (
              <Callout tone="danger" title={text('codeLockedTitle', { attempts: 5 })}>
                {text('codeLockedBody')}
              </Callout>
            )}
            <DialogActions>
              {resume ? (
                <Button variant="secondary" onClick={onClose}>
                  {text('cancel')}
                </Button>
              ) : (
                <Button
                  variant="secondary"
                  onClick={() => {
                    // The screen stays in the list, unpaired; its name can change from there.
                    onClose();
                  }}
                >
                  {text('later')}
                </Button>
              )}
              <Button
                variant="primary"
                loading={busy}
                disabled={codeOff}
                onClick={() => void pair()}
              >
                {text('pair')}
              </Button>
            </DialogActions>
          </>
        )}
        {step === 'done' && screen && (
          <>
            <Callout
              tone="success"
              icon="check-circle"
              title={text('pairedTitle', { name: screen.name })}
            >
              {text('pairedBody')}
            </Callout>
            <DialogActions>
              <Button variant="secondary" startIcon="bell" onClick={() => void test()}>
                {text('test')}
              </Button>
              <Button variant="primary" onClick={onClose}>
                {text('done')}
              </Button>
            </DialogActions>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
