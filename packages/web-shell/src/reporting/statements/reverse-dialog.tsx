// «عكس الدفعة» (slice A-12-06; drawing `A12Statements`, state `undo`; spec A-12 criterion 21): the
// payment stays in the record and an opposite one is written, with its reason, through the open
// drawer or outside it as the first one was.
import { STATEMENT_LIMITS } from '@shifa/contracts';
import { Textarea, useToast } from '@shifa/ui';
import { useState } from 'react';
import type { BillingFailure } from '../../billing/errors.ts';
import { useSameMember } from '../../clinical/same-member.ts';
import { useShell } from '../../providers.tsx';
import { moneyText } from '../format.ts';
import { useWords } from '../frame.tsx';
import { type Payout, type Statement, statementWrites } from './data.ts';
import { Refused, StatementDialog, useCommandId, useOnce } from './dialog.tsx';
import { useStatementsText } from './words.ts';

export function ReverseDialog({
  payout,
  day,
  onSettled,
  onStale,
  onClose,
}: {
  payout: Payout;
  /** The payment's day, as the page shows it. */
  day: string;
  onSettled: (now: Statement) => void;
  /** Another reversed it meanwhile: the page behind is out of date. */
  onStale: () => void;
  onClose: () => void;
}) {
  const words = useWords();
  const text = useStatementsText();
  const toast = useToast();
  const { shell } = useShell();
  const sameMember = useSameMember();
  const command = useCommandId();
  const { busy, once } = useOnce();
  const [reason, setReason] = useState('');
  const [failure, setFailure] = useState<BillingFailure | null>(null);
  const said = reason.trim();
  const send = () =>
    once(async () => {
      setFailure(null);
      const here = sameMember();
      const answer = await statementWrites(shell.api).reverse(payout.id, {
        commandId: command(said),
        reason: said,
      });
      if (!here()) return;
      if (!answer.ok) {
        const { failure: why } = answer;
        setFailure(why);
        if (why.kind === 'refused' && why.code === 'already_reversed') onStale();
        return;
      }
      onSettled(answer.data);
      toast.show({ type: 'success', title: text('reverseDone') });
      onClose();
    });
  return (
    <StatementDialog
      title={text('reverseTitle')}
      description={`${moneyText(words, payout.amount)} · ${day}`}
      busy={busy}
      go={text('reverse')}
      ready={said !== ''}
      onGo={send}
      onClose={onClose}
    >
      {failure !== null && (
        <Refused
          failure={failure}
          words={{
            already_reversed: 'reverseAlready',
            no_open_session: 'reverseNoSession',
            own_statement: 'selfText',
          }}
        />
      )}
      <p className="m-0 text-data leading-body">
        {text(payout.source === 'drawer' ? 'reverseDrawer' : 'reverseOutside')}
      </p>
      <Textarea
        label={text('reverseReason')}
        hint={text('reverseReasonHint')}
        dir="auto"
        required
        maxLength={STATEMENT_LIMITS.noteMax}
        value={reason}
        onValueChange={setReason}
      />
    </StatementDialog>
  );
}
