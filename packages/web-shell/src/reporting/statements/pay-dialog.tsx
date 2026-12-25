// «تسجيل دفعة» (slice A-12-06; drawing `A12Statements`, states `pay`, `payOut`, `short`, `noRate`; spec
// A-12 criteria 20, 21, 48; gaps 7, 10): from the payer's own open drawer or outside it, in any
// currency at today's give rate, all that is left unless less is typed. Every figure is the server's
// preview; what is paid is that preview, with its rate and the statement's version, so another rate
// or another payment meanwhile is refused and shown before any money moves.
import { STATEMENT_LIMITS } from '@shifa/contracts';
import type { Currency } from '@shifa/money';
import { Button, Callout, Input, NumberInput, Radio, RadioGroup, useToast } from '@shifa/ui';
import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { useProfile } from '../../account/data.ts';
import { useBillingContext } from '../../billing/data.ts';
import { CurrencySelect } from '../../billing/drawer/cash-form.tsx';
import type { BillingFailure } from '../../billing/errors.ts';
import { formatRate } from '../../billing/format.ts';
import { cashUnits, fieldOf, minorOf } from '../../billing/pay/amounts.ts';
import { CURRENCY_NAME, CURRENCY_SYMBOL, CURRENCY_UNIT } from '../../billing/text.ts';
import { useSameMember } from '../../clinical/same-member.ts';
import { holds } from '../../patients/data.ts';
import { useShell } from '../../providers.tsx';
import { type Money, moneyText, monthText } from '../format.ts';
import { type ReportsPlace, useWords } from '../frame.tsx';
import { freshOf, type PayoutPreview, type Statement, statementWrites } from './data.ts';
import { MainFigure, Refused, StatementDialog, useCommandId, useOnce } from './dialog.tsx';
import { TEXT_LINK } from './parts.tsx';
import { usePreview } from './use-preview.ts';
import { isNegative, isZero, taken, useStatementsText } from './words.ts';

type Source = PayoutPreview['source'];

const codeOf = (failure: BillingFailure | null): string | null =>
  failure?.kind === 'refused' ? (failure.reason ?? failure.code) : null;

/** What a drawer that is short holds; null when the payer may not be told. */
function inDrawer(failure: BillingFailure | null): Money | null {
  if (failure?.kind !== 'refused' || failure.code !== 'drawer_short') return null;
  return (failure.figures['holds'] as Money | undefined) ?? null;
}

/** How much of it can be paid: whole notes, and dollars to the cent as the server pays them. */
function payable(held: Money, note: bigint): Money {
  const minor = BigInt(held.minor);
  const unit = held.currency === 'USD' ? 1n : note;
  return { ...held, minor: (minor <= 0n ? 0n : minor - (minor % unit)).toString() };
}

export function PayDialog({
  place,
  statement: s,
  onSettled,
  onClose,
}: {
  place: ReportsPlace;
  statement: Statement;
  onSettled: (now: Statement) => void;
  onClose: () => void;
}) {
  const { session, tenantId, branches } = place;
  const words = useWords();
  const text = useStatementsText();
  const toast = useToast();
  const { shell } = useShell();
  const sameMember = useSameMember();
  const command = useCommandId();
  const { busy, once } = useOnce();
  const branchId = session.branchId ?? branches[0]?.id ?? '';
  const context = useBillingContext(tenantId, branchId, holds(session, 'billing.view')).data;
  const name = useProfile(session.userId).data?.name ?? '';
  const base = s.share.currency;
  const [source, setSource] = useState<Source>(
    holds(session, 'billing.cash.session') ? 'drawer' : 'outside',
  );
  const [currency, setCurrency] = useState<Currency>(base);
  /** Null: all that is left. */
  const [typed, setTyped] = useState<{ value: number | null } | null>(null);
  const [note, setNote] = useState('');
  const [failure, setFailure] = useState<BillingFailure | null>(null);
  const [changed, setChanged] = useState<'payRateChanged' | 'payStale' | null>(null);

  const minor = typed === null ? null : minorOf(currency, typed.value);
  const asked =
    typed === null
      ? ({ source, currency, all: true } as const)
      : minor === null
        ? null
        : { source, currency, amount: minor.toString() };
  const { preview, failure: unpriced, again } = usePreview(s, asked);
  const why = codeOf(unpriced);
  const held = inDrawer(unpriced);
  const short = held && payable(held, context ? cashUnits(context)[currency] : 1n);
  const value =
    typed === null
      ? preview === null
        ? null
        : fieldOf(currency, BigInt(preview.rounded.minor))
      : typed.value;
  // Another amount than typed is never paid: the nearest one is offered.
  const other = preview !== null && minor !== null && preview.rounded.minor !== minor.toString();
  const said = note.trim();
  const ready =
    preview !== null &&
    !other &&
    preview.version === s.version &&
    (source === 'drawer' || said !== '');
  const enabled = [base, ...(context?.enabled ?? []).filter((c) => c !== base)];
  const symbol = words.money(CURRENCY_SYMBOL[currency]);

  const take = (m: Money) => {
    setTyped({ value: fieldOf(m.currency, BigInt(m.minor)) });
  };
  const change = () => {
    setFailure(null);
    setChanged(null);
  };
  const send = () =>
    once(async () => {
      if (preview === null) return;
      change();
      const body = {
        expectVersion: s.version,
        source,
        currency,
        amount: preview.rounded.minor,
        rateId: preview.rateId,
        // The field is there outside the drawer only: what was typed in it does not follow.
        ...(source === 'outside' ? { note: said } : {}),
      };
      const here = sameMember();
      const answer = await statementWrites(shell.api).pay(s, { commandId: command(body), ...body });
      // Signed out meanwhile: it is written, and the next person here reads nothing of it.
      if (!here()) return;
      if (answer.ok) {
        onSettled(answer.data);
        toast.show({
          type: 'success',
          title: text('payDone'),
          description: `${s.name} · ${moneyText(words, preview.rounded)}`,
        });
        onClose();
        return;
      }
      const code = codeOf(answer.failure);
      const fresh = answer.failure.kind === 'refused' ? freshOf(answer.failure) : null;
      if (code === 'stale' && fresh !== null) {
        onSettled(fresh);
        setChanged('payStale');
      } else if (code === 'rate_changed') {
        setChanged('payRateChanged');
        again();
      } else if (
        ['no_rate_today', 'no_open_session', 'drawer_short', 'above_remaining'].includes(code ?? '')
      ) {
        // True a moment ago, no longer: the preview says it where it belongs.
        again();
      } else setFailure(answer.failure);
    });

  const branch = branches.find((b) => b.id === branchId)?.name;
  const open = context?.session?.state === 'open' && branch !== undefined;
  const own = why === 'no_rate_today' || why === 'no_open_session' || why === 'drawer_short';
  const inField = why === 'above_remaining' || why === 'cash_unit';
  return (
    <StatementDialog
      title={text('payTitle')}
      description={`${s.name} · ${monthText(s.month)}`}
      busy={busy}
      go={text('payGo')}
      ready={ready}
      onGo={send}
      onClose={onClose}
    >
      {failure !== null && <Refused failure={failure} words={{ own_statement: 'selfText' }} />}
      {changed !== null && (
        <Callout tone="warning" data-kind={changed}>
          {text(changed)}
        </Callout>
      )}
      <MainFigure
        label={text('payLeft')}
        value={s.remaining === null ? '' : moneyText(words, s.remaining)}
      />
      <RadioGroup
        label={text('paySource')}
        value={source}
        onValueChange={(next) => {
          change();
          setSource(next === 'outside' ? 'outside' : 'drawer');
        }}
      >
        <Radio
          value="drawer"
          description={open ? text('payDrawerText', { name, branch }) : text('payDrawerPlain')}
        >
          {text('payDrawer')}
        </Radio>
        <Radio value="outside" description={text('payOutsideText')}>
          {text('payOutside')}
        </Radio>
      </RadioGroup>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <CurrencySelect
          currencies={enabled}
          value={currency}
          onChange={(next) => {
            change();
            setTyped(null);
            setCurrency(next);
          }}
        />
        <NumberInput
          label={text('payAmount')}
          unit={symbol}
          min={0}
          value={value}
          error={inField ? text(why === 'cash_unit' ? 'payTooSmall' : 'payAbove') : undefined}
          onValueChange={(next) => {
            // The field answering with the amount it was given is not the person typing.
            if (next === value) return;
            change();
            setTyped({ value: next });
          }}
        />
      </div>
      {other && (
        <Callout
          tone="warning"
          action={
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                take(preview.rounded);
              }}
            >
              {text('payUnitGo', { amount: moneyText(words, preview.rounded) })}
            </Button>
          }
        >
          {text('payUnit', { amount: moneyText(words, preview.rounded) })}
        </Callout>
      )}
      {why === 'no_rate_today' && (
        <Callout
          tone="warning"
          title={text('payNoRateTitle', { currency: words.money(CURRENCY_NAME[currency]) })}
          action={
            holds(session, 'billing.rates.manage') && (
              <Link to="/billing/rates" className={TEXT_LINK}>
                {words.money('ratesTitle')}
              </Link>
            )
          }
        >
          {text('payNoRateText')}
        </Callout>
      )}
      {why === 'no_open_session' && <Callout tone="warning">{text('payDrawerNone')}</Callout>}
      {why === 'drawer_short' && (
        <Callout
          tone="warning"
          title={
            held === null
              ? text('payShortHidden')
              : text('payShortTitle', { amount: moneyText(words, held) })
          }
          action={
            short !== null &&
            !isZero(short) && (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  take(short);
                }}
              >
                {text('payShortGo', { amount: moneyText(words, short) })}
              </Button>
            )
          }
        >
          {text(short === null || isZero(short) ? 'payShortPlain' : 'payShortText')}
        </Callout>
      )}
      {unpriced !== null && !own && !inField && (
        <Callout
          tone="danger"
          action={
            <Button size="sm" variant="secondary" onClick={again}>
              {words.text('retry')}
            </Button>
          }
        >
          {text(
            unpriced.kind === 'refused' && unpriced.status === 403
              ? 'failForbidden'
              : 'payPreviewFailed',
          )}
        </Callout>
      )}
      {source === 'outside' && (
        <Input
          label={text('payNote')}
          hint={text('payNoteNeeded')}
          dir="auto"
          required
          maxLength={STATEMENT_LIMITS.noteMax}
          value={note}
          onValueChange={setNote}
        />
      )}
      <p
        role="status"
        data-testid="pay-says"
        className="m-0 min-h-(--shifa-space-6) text-caption leading-body text-text-muted tabular-nums"
      >
        {asked !== null && preview === null && unpriced === null
          ? text('payWorking')
          : preview !== null && !other
            ? saysOf(preview)
            : ''}
      </p>
    </StatementDialog>
  );

  function saysOf(p: PayoutPreview): string {
    const { fraction } = p;
    return [
      ...(p.rateId === null
        ? []
        : [
            text('payRate', {
              rate: formatRate(p.rate),
              symbol,
              unit: words.money(CURRENCY_UNIT[base]),
              amount: moneyText(words, p.baseEquivalent),
            }),
          ]),
      ...(!p.closes
        ? []
        : isZero(fraction)
          ? [text('payCloses')]
          : [
              text(isNegative(fraction) ? 'payClosesMore' : 'payClosesLess', {
                amount: moneyText(words, isNegative(fraction) ? taken(fraction) : fraction),
              }),
            ]),
    ].join(' ');
  }
}
