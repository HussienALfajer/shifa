// «لطاقم العيادة» (slice B-02-10; design/screens/dental-plans/page-back; spec B-02c criterion 6): the only
// way back into Shifa is the password of the member whose session it is, or signing out. The password lives
// in this dialog's state alone, and the browser is asked not to fill it in: a patient holds the device.
import { Button, PasswordInput } from '@shifa/ui';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { clockTime } from '../../../auth/lock.ts';
import { useShell } from '../../../providers.tsx';
import { useSignOut } from '../../../use-sign-out.ts';
import { clinicalResult } from '../../data.ts';
import { Ask, Line } from '../../plans/ask.tsx';
import { askWhoHolds, unlockHere } from '../lock.ts';
import type { ConsentsText } from '../text.ts';

/** The contract's limit. */
const MAX = 128;
const ABOUT = {
  signed: 'staffSigned',
  unsigned: 'staffUnsigned',
  unsure: 'staffUnsure',
  unknown: 'staffForgot',
} as const;

export function StaffDialog({
  member,
  kept,
  isReading,
  onClose,
  text,
}: {
  /** Whose password it takes; null: this tab was not told. */
  member: string | null;
  /** What this tab knows of the signature. */
  kept: keyof typeof ABOUT;
  isReading: boolean;
  onClose: () => void;
  text: ConsentsText;
}) {
  const { shell } = useShell();
  const queryClient = useQueryClient();
  const signOut = useSignOut();
  const [password, setPassword] = useState('');
  const [wrong, setWrong] = useState<string | null>(null);
  const [busy, setBusy] = useState<'return' | 'signOut' | null>(null);
  const off = password === '' || password.length > MAX;

  const takeBack = async () => {
    if (off || busy !== null) return;
    setWrong(null);
    setBusy('return');
    const result = await clinicalResult(() =>
      shell.api.POST('/consent-page/return', { body: { password } }),
    );
    if (result.kind === 'ok') {
      await unlockHere(shell, queryClient, result.value);
      return;
    }
    // Every answer but «wrong» may mean that the device is back already: the session is asked.
    const isWrong = result.kind === 'refused' && result.code === 'wrong_password';
    if (result.kind === 'noAnswer' || result.code === 'not_with_patient')
      void askWhoHolds(shell, queryClient);
    setBusy(null);
    setPassword('');
    if (isWrong) setWrong(text('staffWrong'));
    else if (result.kind === 'refused' && result.status === 429) {
      const until = Date.parse(result.error.until ?? '');
      setWrong(
        Number.isNaN(until) ? text('staffBusy') : text('staffLocked', { time: clockTime(until) }),
      );
    } else setWrong(text('staffLost'));
  };
  return (
    <Ask
      title={text('staff')}
      about={member === null ? text('staffTextBare') : text('staffText', { member })}
      ok={text('staffOk')}
      off={off || busy === 'signOut'}
      busy={busy === 'return'}
      onOk={() => void takeBack()}
      no={text(isReading ? 'staffKeepReading' : 'cancel')}
      onClose={onClose}
      text={text}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void takeBack();
        }}
      >
        <PasswordInput
          label={text('staffPassword')}
          autoComplete="new-password"
          value={password}
          onValueChange={(next) => {
            setWrong(null);
            setPassword(next);
          }}
          error={wrong ?? undefined}
        />
      </form>
      <Line icon="info">{text(ABOUT[kept])}</Line>
      <Button
        size="sm"
        variant="ghost"
        startIcon="sign-out"
        className="self-start"
        disabled={busy === 'return'}
        loading={busy === 'signOut'}
        onClick={() => {
          setBusy('signOut');
          void signOut().finally(() => {
            setBusy(null);
          });
        }}
      >
        {text('staffSignOut')}
      </Button>
    </Ask>
  );
}
