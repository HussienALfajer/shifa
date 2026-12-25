// «الموافقة على الكشف» (slice A-12-06; drawing `A12Statements`, states `approve`, `changed`; spec A-12
// criteria 17, 46, 58): the total the owner read is sent back, and another one now is shown beside
// it before anything is frozen. Work without a rule needs its tick; a missing lab cost only warns.
import { Callout, Checkbox, useToast } from '@shifa/ui';
import { useState } from 'react';
import type { BillingFailure } from '../../billing/errors.ts';
import { useSameMember } from '../../clinical/same-member.ts';
import { useShell } from '../../providers.tsx';
import { countText, type Money, moneyText, monthText } from '../format.ts';
import { useWords } from '../frame.tsx';
import { freshOf, type Statement, statementWrites } from './data.ts';
import { MainFigure, Refused, StatementDialog, useCommandId, useOnce } from './dialog.tsx';
import { useStatementsText } from './words.ts';

/** Some of what was collected falls on days no rule covers: its share is nothing. */
export const lacksRule = ({ rule, lines }: Statement): boolean =>
  rule === null || lines.some((l) => l.pct === null);

export function ApproveDialog({
  statement: s,
  onSettled,
  onClose,
}: {
  statement: Statement;
  /** The statement as it is now: approved, or with another total. */
  onSettled: (now: Statement) => void;
  onClose: () => void;
}) {
  const words = useWords();
  const text = useStatementsText();
  const toast = useToast();
  const { shell } = useShell();
  const sameMember = useSameMember();
  const command = useCommandId();
  const { busy, once } = useOnce();
  const [was, setWas] = useState<Money | null>(null);
  const [failure, setFailure] = useState<BillingFailure | null>(null);
  const [accepted, setAccepted] = useState(false);
  // Lines past the first page may be the ones without a rule: the server says so.
  const [told, setTold] = useState(false);
  const noRule = lacksRule(s) || told;
  const missing = s.checks?.missingLabCost.length ?? 0;
  const total = s.ladder.total;
  const send = () =>
    once(async () => {
      setFailure(null);
      const body = { expectTotal: total, ...(noRule ? { acceptNoRule: true } : {}) };
      const here = sameMember();
      const answer = await statementWrites(shell.api).approve(s, {
        commandId: command(body),
        ...body,
      });
      // Signed out meanwhile: it is written, and the next person here reads nothing of it.
      if (!here()) return;
      if (answer.ok) {
        onSettled(answer.data);
        toast.show({
          type: 'success',
          title: text('approveDone'),
          description: `${s.name} · ${monthText(s.month)}`,
        });
        onClose();
        return;
      }
      const { failure: why } = answer;
      const fresh = why.kind === 'refused' ? freshOf(why) : null;
      if (why.kind === 'refused' && why.code === 'total_changed' && fresh !== null) {
        setWas(total);
        setAccepted(false);
        onSettled(fresh);
        return;
      }
      if (why.kind === 'refused' && why.code === 'already_approved' && fresh !== null) {
        onSettled(fresh);
        toast.show({ type: 'info', title: text('approveAlready') });
        onClose();
        return;
      }
      if (why.kind === 'refused' && why.code === 'no_rule') {
        setTold(true);
        setAccepted(false);
        return;
      }
      setFailure(why);
    });
  const earlier =
    failure?.kind === 'refused' && failure.code === 'earlier_month_open'
      ? failure.figures['month']
      : undefined;
  return (
    <StatementDialog
      title={text('approveTitle')}
      description={`${s.name} · ${monthText(s.month)}`}
      busy={busy}
      go={text('approveGo')}
      ready={!noRule || accepted}
      onGo={send}
      onClose={onClose}
    >
      {typeof earlier === 'string' ? (
        <Callout tone="warning" icon="clock">
          {text('failEarlier', { month: monthText(earlier) })}
        </Callout>
      ) : (
        failure !== null && <Refused failure={failure} words={{ month_open: 'failMonthOpen' }} />
      )}
      {was !== null && (
        <Callout tone="warning" title={text('approveChangedTitle')} data-testid="changed">
          {text('approveChangedText', { was: moneyText(words, was), now: moneyText(words, total) })}
        </Callout>
      )}
      <MainFigure label={text('share')} value={moneyText(words, total)} />
      {missing > 0 && (
        <Callout
          tone="warning"
          title={text('approveLabTitle', { count: missing, n: countText(missing) })}
        >
          {text('approveLabText')}
        </Callout>
      )}
      <p className="m-0 text-data leading-body">{text('approveText')}</p>
      {noRule && (
        <Checkbox checked={accepted} onCheckedChange={setAccepted}>
          {text(s.rule === null ? 'approveNoRule' : 'approveNoRulePart')}
        </Checkbox>
      )}
    </StatementDialog>
  );
}
