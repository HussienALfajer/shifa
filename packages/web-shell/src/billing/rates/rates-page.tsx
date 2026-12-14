// «أسعار الصرف» (slice A-06-10; drawing `A06RateAdmin`, approved 2026-12-11; spec A-06 criteria 5,
// 8, 27, 34; gaps 43–46): the currency and the scope («العيادة كلها» or a branch's own rate), the
// history, a new rate, a branch rate's end, the guards. For `billing.rates.manage`; a support
// session reads the history; the entry is hidden offline (two devices never work with two
// rates); anyone else gets the denied page and reads nothing.

import { DEFAULT_TIME_ZONE } from '@shifa/contracts';
import { CURRENCIES, type Currency } from '@shifa/money';
import { Button, Callout, EmptyState, SegmentedControl, Select } from '@shifa/ui';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useOnline } from '../../appointments/book/use-booking.ts';
import { useShell } from '../../providers.tsx';
import { clockIn, todayIn } from '../../scheduling/format.ts';
import {
  type BillingRate,
  billingKey,
  rateHistoryKey,
  useBillingContext,
  useBranchContexts,
  useRateHistory,
  useRatesNow,
} from '../data.ts';
import { sendBilling } from '../errors.ts';
import { dayIn, timeIn } from '../format.ts';
import { BillingFrame, type BillingPlace } from '../frame.tsx';
import { CURRENCY_NAME, CURRENCY_SHORT, useBillingText } from '../text.ts';
import { GuardsCard } from './guards.tsx';
import { RateHistoryCard } from './history.tsx';
import { RateForm } from './rate-form.tsx';

const CLINIC = 'clinic';

interface ContextRead {
  data?: { enabled: readonly Currency[] } | undefined;
  isPending: boolean;
  isError: boolean;
}

/**
 * The currencies a scope can take a rate in (backlog A-06-03 N3, owner 2026-12-14): a branch's
 * enabled ones; for the clinic, those enabled in at least one branch (the clinic's rate serves
 * them). Never the base. null while the base or a scope's currencies are loading; a branch whose
 * read failed offers every currency, and the server still refuses one off there (`currency_off`).
 */
export function rateChoices(
  base: Currency | undefined,
  reads: readonly ContextRead[],
): Currency[] | null {
  if (base === undefined || reads.some((r) => r.isPending && !r.isError)) return null;
  const on = new Set<Currency>();
  for (const r of reads) for (const c of r.data?.enabled ?? CURRENCIES) on.add(c);
  return CURRENCIES.filter((c) => c !== base && on.has(c));
}

export function BillingRatesPage() {
  const text = useBillingText();
  return (
    <BillingFrame
      tab="rates"
      title={text('ratesTitle')}
      subtitle={(place) =>
        text('adminSubtitle', { clinic: place.clinicName, time: clockIn(DEFAULT_TIME_ZONE) })
      }
    >
      {(place) =>
        place.access.rates || place.access.support ? (
          <RatesAdmin place={place} />
        ) : (
          <EmptyState
            icon="info"
            title={text('deniedRatesTitle')}
            description={text('deniedRatesText')}
          />
        )
      }
    </BillingFrame>
  );
}

function RatesAdmin({ place }: { place: BillingPlace }) {
  const text = useBillingText();
  const online = useOnline();
  const queryClient = useQueryClient();
  const { shell } = useShell();
  const context = useBillingContext(place.tenantId, place.branchId);
  const contexts = useBranchContexts(
    place.tenantId,
    place.branches.map((b) => b.id),
  );
  const now = useRatesNow(place.tenantId, place.branchId);
  const base = context.data?.base ?? 'USD';
  const [where, setWhere] = useState<string>(CLINIC);
  const branchId = where === CLINIC ? null : where;
  const choices = rateChoices(
    context.data?.base,
    branchId === null ? contexts : contexts.filter((_, i) => place.branches[i]?.id === branchId),
  );
  const [picked, setPicked] = useState<Currency | null>(null);
  const currency =
    picked !== null && choices?.includes(picked) === true ? picked : (choices?.[0] ?? 'SYP');
  const history = useRateHistory(
    place.tenantId,
    { currency, branchId },
    choices !== null && choices.length > 0,
  );
  const zone = context.data?.timeZone ?? 'Asia/Damascus';
  const today = now.data ? dayIn(now.data.serverTime, zone) : todayIn(zone);
  const rows: BillingRate[] = history.data?.pages.flatMap((p) => p.items) ?? [];
  const current = history.data?.pages[0]?.current ?? null;
  const branchName = (id: string | null) =>
    place.branches.find((b) => b.id === id)?.name ?? text('scopeClinic');
  const whereName = branchName(branchId);
  const manage = place.access.rates && !place.access.support;
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: rateHistoryKey(place.tenantId) });
    void queryClient.invalidateQueries({
      queryKey: [...billingKey(place.tenantId), 'rates', 'now'],
    });
  };
  const [endError, setEndError] = useState<string | null>(null);
  const endOverride = async () => {
    if (branchId === null) return;
    setEndError(null);
    const outcome = await sendBilling(() =>
      shell.api.POST('/billing/rates', {
        body: { currency, scope: 'branch', branchId, endsBranchOverride: true },
      }),
    );
    if (outcome.ok) refresh();
    else
      setEndError(
        outcome.failure.kind === 'refused' && outcome.failure.code === 'no_branch_override'
          ? text('noBranchOverride')
          : text('saveFailed'),
      );
  };
  const override = branchId !== null && current?.scope === 'branch' && !current.endsBranchOverride;
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end gap-4">
        {choices !== null && choices.length > 0 && (
          <SegmentedControl
            aria-label={text('currency')}
            items={choices.map((c) => ({ value: c, label: text(CURRENCY_SHORT[c]) }))}
            value={currency}
            onValueChange={(v) => {
              setPicked(v as Currency);
            }}
          />
        )}
        <Select
          className="w-(--shifa-width-60)"
          label={text('scope')}
          value={where}
          items={[
            { value: CLINIC, label: text('scopeClinic') },
            ...place.branches.map((b) => ({ value: b.id, label: b.name })),
          ]}
          onValueChange={(v) => {
            if (v !== null) setWhere(v);
          }}
        />
      </div>
      {override && (
        <Callout
          tone="info"
          title={text('overrideTitle', {
            branch: whereName,
            time: timeIn(current.effectiveAt, zone),
          })}
          action={
            manage && online ? (
              <Button variant="secondary" size="sm" onClick={() => void endOverride()}>
                {text('endOverride')}
              </Button>
            ) : undefined
          }
        >
          {endError ?? text('overrideText')}
        </Callout>
      )}
      {history.isSuccess && current === null && branchId === null && (
        <Callout
          tone="info"
          title={text('firstTitle', { currency: text(CURRENCY_NAME[currency]) })}
        >
          {text('firstText')}
        </Callout>
      )}
      {choices?.length === 0 ? (
        <EmptyState
          icon="info"
          title={text('noRateCurrencyTitle')}
          description={text('noRateCurrencyText', { branch: whereName })}
        />
      ) : (
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
          <RateHistoryCard
            view={{
              rows,
              pending: history.isPending,
              failed: history.isError,
              more: history.hasNextPage,
              loadingMore: history.isFetchingNextPage,
              onMore: () => void history.fetchNextPage(),
              onRetry: () => void history.refetch(),
            }}
            currency={currency}
            zone={zone}
            today={today}
            branchName={branchName}
          />
          <div className="flex flex-col gap-5 lg:w-(--shifa-width-100)">
            {place.access.support ? (
              <Callout tone="info" title={text('supportTitle')}>
                {text('supportRatesText')}
              </Callout>
            ) : !online ? (
              <Callout tone="warning" icon="wifi-slash" title={text('offlineEntryTitle')}>
                {text('offlineEntryText')}
              </Callout>
            ) : (
              manage &&
              choices !== null && (
                <RateForm
                  key={`${currency}:${where}`}
                  currency={currency}
                  base={base}
                  branchId={branchId}
                  branchName={whereName}
                  zone={zone}
                  today={today}
                  current={current}
                  onSaved={refresh}
                />
              )
            )}
            <GuardsCard context={context.data} />
          </div>
        </div>
      )}
    </div>
  );
}
