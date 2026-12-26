// Starting a full export (slice A-12-06; drawing `A12Export`, states `pass`, `weak`, `code`, `bad`;
// spec A-12 criteria 33–35): the archive's password with a suggested one, then the owner's own
// password and a fresh code. All of it lives in this dialog's state and goes in one request, at the
// end. A lost answer keeps the command: the same words sent again start nothing twice.
import { CLINIC_EXPORT_RULES } from '@shifa/contracts';
import type { ClinicExportKey } from '@shifa/i18n';
import {
  Button,
  Callout,
  CopyField,
  Dialog,
  DialogActions,
  DialogContent,
  OtpInput,
  PasswordInput,
} from '@shifa/ui';
import { useCallback, useEffect, useRef, useState } from 'react';
import { type Lock, lockOf, useLock } from '../auth/lock.ts';
import { LockCallout } from '../auth/lock-callout.tsx';
import { useShell } from '../providers.tsx';
import { useCommandId, useOnce } from '../reporting/statements/dialog.tsx';
import { useText } from '../text.ts';
import { type ExportJob, type StartProblem, startExport } from './data.ts';
import { type PasswordProblem, passwordProblem, saidAtOnce, suggestPassword } from './password.ts';
import { type ExportText, useExportText } from './text.ts';

const DIGITS = 6;
const LIMITS = { min: CLINIC_EXPORT_RULES.passwordMin, max: CLINIC_EXPORT_RULES.passwordMax };
const PROBLEM: Record<PasswordProblem, ClinicExportKey> = {
  short: 'passwordShort',
  long: 'passwordLong',
  letters: 'passwordLetters',
  easy: 'passwordEasy',
};
export const passwordWords = (text: ExportText, problem: PasswordProblem) =>
  text(PROBLEM[problem], LIMITS);

/** `easy` goes back to the archive's password, which it is about. */
type Said = Exclude<StartProblem['kind'], 'password' | 'code' | 'lock' | 'easy'>;
const SAID: Record<Said, ClinicExportKey> = {
  running: 'failRunning',
  today: 'failOther',
  mfa: 'failMfa',
  busy: 'failBusy',
  storage: 'startStorage',
  offline: 'failOffline',
  archive: 'failOther',
  refused: 'failOther',
};
const LOCKS = {
  phone_locked: ['lockPhoneTitle', 'lockPhoneText'],
  ip_blocked: ['lockIpTitle', 'lockIpText'],
  mfa_locked: ['lockMfaTitle', 'lockMfaText'],
} as const;

const locked = (code: string | undefined) =>
  code === 'phone_locked' || code === 'ip_blocked' ? LOCKS[code] : LOCKS.mfa_locked;

/** «كلمة المرور غير صحيحة. بقيت 4 محاولات.» */
function wrongText(text: ExportText, kind: 'password' | 'code', left: number | null): string {
  const wrong = text(kind === 'password' ? 'wrongPassword' : 'wrongCode');
  return left === null
    ? wrong
    : `${wrong} ${text('attemptsLeft', { count: left, n: String(left) })}`;
}

export function StartDialog({
  withFiles,
  onStarted,
  onStale,
  onClose,
}: {
  withFiles: boolean;
  onStarted: (job: ExportJob) => Promise<void>;
  /** One is running, or the day's is used: the page behind says which. */
  onStale: () => void;
  onClose: () => void;
}) {
  const text = useExportText();
  const [step, setStep] = useState<1 | 2>(1);
  const [archive, setArchive] = useState('');
  const [again, setAgain] = useState('');
  const [suggested, setSuggested] = useState(false);
  const [left, setLeft] = useState(false);
  const [sending, setSending] = useState(false);
  /** The password the server found on its list of common ones. */
  const [refused, setRefused] = useState<string | null>(null);
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (refused !== null) field.current?.focus();
  }, [refused]);
  const known = refused !== null && refused === archive;
  const problem = passwordProblem(archive);
  const said = archive !== '' && problem !== null && (left || saidAtOnce(problem)) ? problem : null;
  const differs = again !== '' && again !== archive && (left || again.length >= archive.length);
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !sending) onClose();
      }}
    >
      <DialogContent
        title={text(step === 1 ? 'dialogPassword' : 'dialogConfirm')}
        description={text('dialogStep', { n: String(step), all: '2' })}
        closeLabel={text('close')}
        className="w-(--shifa-size-command)"
      >
        {step === 1 ? (
          <div className="flex flex-col gap-4">
            <PasswordInput
              ref={field}
              label={text('password')}
              autoComplete="new-password"
              hint={text('passwordHint', LIMITS)}
              error={
                known
                  ? text('passwordEasyServer')
                  : said === null
                    ? undefined
                    : passwordWords(text, said)
              }
              value={archive}
              onValueChange={(value) => {
                setArchive(value);
                setSuggested(false);
              }}
              onBlur={() => {
                setLeft(true);
              }}
            />
            <div>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  setArchive(suggestPassword());
                  setAgain('');
                  setSuggested(true);
                }}
              >
                {text(suggested ? 'suggestAnother' : 'suggest')}
              </Button>
            </div>
            {suggested && (
              <CopyField
                label={text('suggested')}
                value={archive}
                refusedText={text('copyRefused')}
                multiline
              />
            )}
            <PasswordInput
              label={text('repeat')}
              autoComplete="new-password"
              error={differs ? text('repeatOther') : undefined}
              value={again}
              onValueChange={setAgain}
            />
            <DialogActions>
              <Button variant="ghost" onClick={onClose}>
                {text('cancel')}
              </Button>
              <Button
                variant="primary"
                disabled={problem !== null || known || again !== archive}
                onClick={() => {
                  setStep(2);
                }}
              >
                {text('next')}
              </Button>
            </DialogActions>
          </div>
        ) : (
          <Confirm
            withFiles={withFiles}
            archivePassword={archive}
            onSending={setSending}
            onStarted={onStarted}
            onStale={onStale}
            onEasy={() => {
              setRefused(archive);
              setStep(1);
            }}
            onBack={() => {
              setStep(1);
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function Confirm({
  withFiles,
  archivePassword,
  onSending,
  onStarted,
  onStale,
  onEasy,
  onBack,
}: {
  withFiles: boolean;
  archivePassword: string;
  onSending: (sending: boolean) => void;
  onStarted: (job: ExportJob) => Promise<void>;
  onStale: () => void;
  /** The server knows the archive's password from its list. */
  onEasy: () => void;
  onBack: () => void;
}) {
  const text = useExportText();
  const say = useText();
  const { shell } = useShell();
  const commandId = useCommandId();
  const { busy, once } = useOnce();
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [problem, setProblem] = useState<StartProblem | null>(null);
  const [lockState, setLock] = useState<Lock | null>(null);
  const clear = useCallback(() => {
    setLock(null);
  }, []);
  const { lock, now } = useLock(lockState, clear);
  const ready = password !== '' && code.length === DIGITS && lock === null;

  const start = () =>
    once(async () => {
      if (!ready) return;
      setProblem(null);
      onSending(true);
      const answer = await startExport(shell.api, {
        // Another code proves the same wish: a lost answer must not become a second export.
        commandId: commandId([withFiles, archivePassword]),
        withFiles,
        archivePassword,
        password,
        code,
      });
      onSending(false);
      if (answer.ok) {
        await onStarted(answer.job);
        return;
      }
      const { problem: why } = answer;
      if (why.kind === 'easy') {
        onEasy();
        return;
      }
      if (why.kind === 'lock') setLock(lockOf(why.code, why.until, why.response));
      else setProblem(why);
      // A code is good once; the password stays unless it was the wrong one.
      setCode('');
      if (why.kind === 'password') setPassword('');
      if (why.kind === 'running' || why.kind === 'today') onStale();
    });

  const wrong = (kind: 'password' | 'code') =>
    problem?.kind === kind ? wrongText(text, kind, problem.attemptsLeft) : undefined;
  const [lockTitle, lockText] = locked(lock?.code);
  return (
    <div className="flex flex-col gap-4">
      {lock && <LockCallout lock={lock} now={now} title={say(lockTitle)} text={say(lockText)} />}
      {problem !== null &&
        problem.kind !== 'password' &&
        problem.kind !== 'code' &&
        problem.kind !== 'lock' &&
        problem.kind !== 'easy' && (
          <Callout
            tone={problem.kind === 'offline' ? 'danger' : 'warning'}
            {...(problem.kind === 'offline' ? { icon: 'wifi-slash' as const } : {})}
            data-kind={problem.kind}
          >
            {text(SAID[problem.kind])}
          </Callout>
        )}
      <PasswordInput
        label={text('accountPassword')}
        error={wrong('password')}
        value={password}
        disabled={busy || lock !== null}
        onValueChange={(value) => {
          setPassword(value);
          if (problem?.kind === 'password') setProblem(null);
        }}
      />
      <OtpInput
        label={text('code')}
        error={wrong('code')}
        value={code}
        disabled={busy || lock !== null}
        onValueChange={(value) => {
          setCode(value);
          if (value !== '' && problem?.kind === 'code') setProblem(null);
        }}
      />
      <DialogActions>
        <Button variant="ghost" disabled={busy} onClick={onBack}>
          {text('previous')}
        </Button>
        <Button variant="primary" loading={busy} disabled={!ready} onClick={start}>
          {text('start')}
        </Button>
      </DialogActions>
    </div>
  );
}
