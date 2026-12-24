// The cards of one statement (slice A-12-06; drawings `A12Statements`, `A12MyStatement`): how the
// share is reached, what earlier months brought, what to look at before approving, the payments, and
// whether the doctor sees the open month. The figures and the order are the server's.
import { DEFAULT_TIME_ZONE } from '@shifa/contracts';
import { Badge, Button, Icon, type IconName, Switch } from '@shifa/ui';
import { Link } from '@tanstack/react-router';
import { type ReactNode, useState } from 'react';
import { formatRate } from '../../billing/format.ts';
import { Nothing, Panel } from '../../clinical/panel.tsx';
import { holds } from '../../patients/data.ts';
import { useShell } from '../../providers.tsx';
import { countText, dayIn, dayText, moneyText, monthText, shortDay } from '../format.ts';
import { type ReportsPlace, useWords } from '../frame.tsx';
import { lacksRule } from './approve-dialog.tsx';
import { type Payout, type Statement, statementWrites } from './data.ts';
import { TEXT_LINK } from './parts.tsx';
import { causeText, isZero, ruleText, stepsOf, useStatementsText } from './words.ts';

export function LadderCard({ statement: s, own }: { statement: Statement; own: boolean }) {
  const words = useWords();
  const text = useStatementsText();
  return (
    <Panel title={text('ladderTitle')} data-testid="ladder">
      <dl className="m-0 flex flex-col gap-2 text-data leading-body tabular-nums">
        {stepsOf(text, s, own).map(({ key, label, amount, main }) => {
          const look = main
            ? 'border-t border-border-strong pt-2 text-body font-semibold'
            : key === 'left'
              ? 'font-semibold'
              : '';
          return (
            <div key={key} className={`flex justify-between gap-4 ${look}`}>
              <dt>{label}</dt>
              <dd className="m-0 text-end">{moneyText(words, amount)}</dd>
            </div>
          );
        })}
      </dl>
      <p className="m-0 text-caption leading-body text-text-muted tabular-nums">
        {ruleText(text, s.rules)}
      </p>
    </Panel>
  );
}

export function AdjustmentsCard({ statement: { adjustments } }: { statement: Statement }) {
  const words = useWords();
  const text = useStatementsText();
  if (adjustments.length === 0) return null;
  return (
    <Panel
      title={text('ladderAdjustments')}
      caption={text('adjustmentsText')}
      data-testid="adjustments"
    >
      <ul className="m-0 flex list-none flex-col gap-3 p-0 text-data leading-body tabular-nums">
        {adjustments.map((a) => (
          <li
            key={`${a.invoiceId}${a.causeKey}${a.on}${a.service}${a.amount.minor}`}
            className="flex items-start justify-between gap-4"
          >
            <span className="flex min-w-0 flex-col gap-0.5">
              <span>{[a.patientName ?? text('noPatient'), a.service].join(' · ')}</span>
              <span className="text-caption text-text-muted">
                {[causeText(text, a), text('adjustmentOf', { month: monthText(a.month) })].join(
                  ' · ',
                )}
              </span>
            </span>
            <strong className="shrink-0 font-semibold">{moneyText(words, a.amount)}</strong>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

/** More of a kind than this are counted, not listed. */
const LISTED = 5;

function Check({ ok, children }: { ok: boolean; children: ReactNode }) {
  const icon: IconName = ok ? 'check-circle' : 'warning';
  return (
    <li className="flex items-start gap-2">
      <span
        className={`mt-0.5 shrink-0 ${ok ? 'text-status-success-fg' : 'text-status-warning-fg'}`}
      >
        <Icon name={icon} size="sm" />
      </span>
      <div className="flex min-w-0 flex-col items-start gap-1">{children}</div>
    </li>
  );
}

export function ChecksCard({
  statement: s,
  place,
  onInvoice,
}: {
  statement: Statement;
  place: ReportsPlace;
  onInvoice: (id: string) => void;
}) {
  const { money } = useWords();
  const text = useStatementsText();
  const { checks } = s;
  if (checks === null || s.state !== 'ready') return null;
  const { openSessions, missingLabCost, matchesReport } = checks;
  const mayOpen = holds(place.session, 'billing.view');
  const more = (word: 'checkLabMore' | 'checkSessionMore', count: number) =>
    count > LISTED && (
      <span>{text(word, { count: count - LISTED, n: countText(count - LISTED) })}</span>
    );
  return (
    <Panel title={text('checksTitle')} data-testid="checks">
      <ul className="m-0 flex list-none flex-col gap-3 p-0 text-data leading-body tabular-nums">
        <Check ok={openSessions.length === 0}>
          {openSessions.length === 0 ? (
            text('checkSessions', { month: monthText(s.month) })
          ) : (
            <>
              {text('checkSessionsOpen', { month: monthText(s.month) })}
              {openSessions.slice(0, LISTED).map(({ sessionId, memberName, branchDay }) => (
                <span key={sessionId}>
                  {text('checkSession', { name: memberName ?? '', day: dayText(branchDay) })}
                </span>
              ))}
              {more('checkSessionMore', openSessions.length)}
            </>
          )}
        </Check>
        {lacksRule(s) && (
          <Check ok={false}>
            {text(s.rule === null ? 'checkRule' : 'checkRulePart')}
            {holds(place.session, 'billing.setup.manage') && (
              <Link to="/billing/commission" className={TEXT_LINK}>
                {money('commissionTitle')}
              </Link>
            )}
          </Check>
        )}
        {missingLabCost.length > 0 ? (
          <Check ok={false}>
            {text('checkLabMissing')}
            {missingLabCost.slice(0, LISTED).map(({ invoiceId, service, on }) => {
              const said = `${service} · ${dayText(on)}`;
              return mayOpen ? (
                <Button
                  key={`${invoiceId}${service}${on}`}
                  size="sm"
                  variant="ghost"
                  className="-ms-3 max-w-full justify-start text-start whitespace-normal"
                  onClick={() => {
                    onInvoice(invoiceId);
                  }}
                >
                  {said}
                </Button>
              ) : (
                <span key={`${invoiceId}${service}${on}`}>{said}</span>
              );
            })}
            {more('checkLabMore', missingLabCost.length)}
          </Check>
        ) : (
          <Check ok>{text('checkLab')}</Check>
        )}
        <Check ok={matchesReport}>{text(matchesReport ? 'checkMatches' : 'checkDiffers')}</Check>
      </ul>
    </Panel>
  );
}

const dayOf = (p: Payout): string => dayIn(p.at, DEFAULT_TIME_ZONE);

export function PayoutsCard({
  statement: s,
  online,
  onReverse,
}: {
  statement: Statement;
  online: boolean;
  onReverse: (payout: Payout, day: string) => void;
}) {
  const words = useWords();
  const text = useStatementsText();
  if (s.state === 'open' || s.state === 'ready' || s.state === 'carried') return null;
  const { payouts } = s;
  // A reversed payment says when and why: its opposite is not a line of its own.
  const undone = new Map((payouts ?? []).flatMap((p) => (p.reverses ? [[p.reverses, p]] : [])));
  const made = (payouts ?? []).filter((p) => p.reverses === null);
  return (
    <Panel title={text('payoutsTitle')} data-testid="payouts">
      {payouts === null ? (
        <Nothing>{text('payoutsHidden')}</Nothing>
      ) : made.length === 0 ? (
        <Nothing>{text('payoutsNone')}</Nothing>
      ) : (
        <ul className="m-0 flex list-none flex-col p-0">
          {made.map((p) => {
            const day = dayText(dayOf(p));
            const back = undone.get(p.id);
            const amount = moneyText(words, p.amount);
            return (
              <li
                key={p.id}
                className="flex flex-wrap items-start justify-between gap-3 border-b border-border-default py-3 last:border-b-0"
              >
                <span className="flex min-w-0 flex-1 basis-(--shifa-width-60) flex-col items-start gap-1 tabular-nums">
                  <span className="text-data leading-body">
                    <strong className={back ? 'font-semibold line-through' : 'font-semibold'}>
                      {amount}
                    </strong>
                    {p.amount.currency !== p.baseEquivalent.currency &&
                      ` · ${text('payoutEquals', {
                        amount: moneyText(words, p.baseEquivalent),
                        rate: formatRate(p.rate),
                      })}`}
                  </span>
                  {back && (
                    <Badge tone="neutral">
                      {text('payoutReversed', {
                        day: shortDay(dayOf(back)),
                        reason: back.note ?? '',
                      })}
                    </Badge>
                  )}
                  <span className="text-caption leading-body text-text-muted">
                    {[
                      day,
                      p.byName,
                      text(p.source === 'drawer' ? 'payoutDrawer' : 'payoutOutside'),
                      p.note,
                      isZero(p.fraction)
                        ? null
                        : text('payoutFraction', { amount: moneyText(words, p.fraction) }),
                    ]
                      .filter((part) => part !== null && part !== '')
                      .join(' · ')}
                  </span>
                </span>
                {s.allowed.includes('reverse') && !back && p.reversedBy === null && (
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={!online}
                    aria-label={text('reverseOf', { amount, day })}
                    onClick={() => {
                      onReverse(p, day);
                    }}
                  >
                    {text('reverse')}
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}

/** «يرى أرقام الشهر المفتوح» (criterion 50): the owner's switch, the same as the team page's. */
export function LiveCard({
  statement: s,
  online,
  onChanged,
}: {
  statement: Statement;
  online: boolean;
  onChanged: (on: boolean) => void;
}) {
  const text = useStatementsText();
  const { shell } = useShell();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  if (!s.allowed.includes('show_live')) return null;
  const change = async (on: boolean) => {
    setBusy(true);
    setFailed(false);
    const answer = await statementWrites(shell.api).live(s.memberId, on);
    setBusy(false);
    if (answer.ok) onChanged(answer.data.liveForDoctor);
    else setFailed(true);
  };
  return (
    <Panel title={text('live')} titleHidden data-testid="live">
      <Switch
        checked={s.liveForDoctor}
        disabled={!online || busy}
        description={text('liveText')}
        onCheckedChange={(on) => void change(on)}
      >
        {text('live')}
      </Switch>
      {failed && (
        <p role="alert" className="m-0 text-caption leading-body text-status-danger-fg">
          {text('liveFailed')}
        </p>
      )}
    </Panel>
  );
}
