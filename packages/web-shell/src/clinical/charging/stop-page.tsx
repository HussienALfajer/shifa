// «إيقاف الخطة» and «إخراج علاج من الخطة» once something of it is charged (slice B-02-08; spec B-02b
// criteria 17–21; design/screens/dental-plans/stop*): what leaves, why, where the money paid too much
// goes, and the invoice before and after. Nothing is written before it is confirmed.
import { Button, Callout, Checkbox, SkeletonGroup, SkeletonText } from '@shifa/ui';
import { useState } from 'react';
import { fullDate } from '../../appointments/time.ts';
import { Ask, Line } from '../plans/ask.tsx';
import type { AnyItem } from '../plans/draft.ts';
import { ReasonFields, useReason } from '../plans/reason.tsx';
import { SaidCallout } from '../plans/said.tsx';
import { type Booking, bookedFor, StopBooked } from '../plans/stop-booked.tsx';
import { listed } from '../teeth/text.ts';
import { Box, Halves, PageOf } from './box.tsx';
import { usePlanAccount } from './plan-account.ts';
import type { MoneyPage } from './plan-money.tsx';
import { mayLeave } from './stop.ts';
import { StopDone } from './stop-done.tsx';
import { ExcessBox, excessOf, PartSums, partTitle, ScheduleBox } from './stop-parts.tsx';
import { type ExcessAs, type Stopped, useStop } from './use-stop.ts';
import { both } from './words.ts';

/** For who may not reduce an invoice: who may, and what is left to the dentist. */
export function StopDenied({
  of: { text },
  onRest,
  onBack,
}: {
  of: MoneyPage;
  /** What is on no invoice is cancelled without one; null: nothing is, or not by this member. */
  onRest: (() => void) | null;
  onBack: () => void;
}) {
  return (
    <PageOf
      data-testid="stop-denied"
      title={text('stopPlan')}
      back={text('backToPlan')}
      onBack={onBack}
    >
      <Callout
        title={text('deniedTitle')}
        action={
          onRest !== null && (
            <Button size="sm" onClick={onRest}>
              {text('stopUncharged')}
            </Button>
          )
        }
      >
        {text('deniedText')}
      </Callout>
    </PageOf>
  );
}

function Leaving({
  of: { plan, words, text },
  off,
  disabled,
  onToggle,
}: {
  of: MoneyPage;
  /** Those that stay. */
  off: ReadonlySet<string>;
  disabled: boolean;
  onToggle: (item: AnyItem, leaves: boolean) => void;
}) {
  const { money, at } = words;
  const about = (item: AnyItem) => {
    const { state, doneOn, charged, net, id } = item;
    const what =
      state === 'done'
        ? text(charged ? 'staysDone' : 'staysDoneFree', { date: fullDate(doneOn ?? '') })
        : text(
            charged ? (off.has(id) ? 'stays' : 'leaves') : off.has(id) ? 'staysFree' : 'leavesFree',
          );
    return [...(net === undefined ? [] : [money(net)]), what].join(' · ');
  };
  const shown = plan.items.filter((i) => i.state === 'done' || mayLeave(i));
  return (
    <Box title={text('stopWhat')}>
      {shown.map((item) => (
        <Checkbox
          key={item.id}
          checked={item.state !== 'done' && !off.has(item.id)}
          disabled={disabled || item.state === 'done'}
          description={about(item)}
          onCheckedChange={(leaves) => {
            onToggle(item, leaves);
          }}
        >
          {`${item.name}، ${at(item)}`}
        </Checkbox>
      ))}
      <Line icon="info">{text('tickWhat')}</Line>
    </Box>
  );
}

export function StopPage({ of, onBack }: { of: MoneyPage; onBack: () => void }) {
  const { plan, words, text, tenantId, online } = of;
  const { money } = words;
  const [off, setOff] = useState<ReadonlySet<string>>(new Set());
  const reason = useReason(words.text);
  const [as, setAs] = useState<{ of: string; as: ExcessAs } | null>(null);
  const [isSure, setSure] = useState(false);
  const [done, setDone] = useState<{
    stopped: Stopped;
    count: number;
    whole: boolean;
    cancelled: string;
    bookings: readonly Booking[];
  } | null>(null);
  const account = usePlanAccount(tenantId, plan, done === null).data;
  const left = plan.items.filter(mayLeave);
  const chosen = left.filter((i) => !off.has(i.id));
  const whole = chosen.length === left.length;
  const page = useStop(of, chosen.length === 0 ? null : whole ? [] : chosen.map((i) => i.id));
  const { preview, isCurrent, clash, said, refusal, isBusy } = page;

  if (done !== null) return <StopDone {...{ of, onBack, ...done }} />;

  const excess = preview === undefined ? '' : excessOf(preview, money);
  // Chosen for this amount: another one is asked about again.
  const excessAs = as !== null && as.of === excess ? as.as : null;
  const reduced = both(preview?.parts.map((p) => money(p.reduction)) ?? []);
  const isReduced = (preview?.parts.length ?? 0) > 0;
  const count = chosen.length;
  // Named as the plan is now: once it stopped they are among the others.
  const cancelled = listed(
    chosen.filter((i) => !i.charged && i.state !== 'draft').map((i) => `${i.name}، ${words.at(i)}`),
  );
  const bookings = bookedFor(chosen);
  const confirm = async () => {
    const stopped = await page.stop(reason.why, excess === '' ? null : excessAs);
    setSure(false);
    if (stopped === null) return;
    setDone({ stopped, count, whole, cancelled, bookings });
    await of.onChanged();
  };
  const parts = preview?.parts ?? [];
  /** What is still to be chosen, said where the button is: the choice may be below the fold. */
  const waitsFor =
    reason.why === ''
      ? reason.reason === 'other'
        ? ('writeWhy' as const)
        : ('chooseWhy' as const)
      : excess !== '' && excessAs === null
        ? ('chooseExcess' as const)
        : null;
  return (
    <PageOf
      data-testid="stop"
      title={whole ? text('stopPlan') : text('stopItems', { count: Math.max(count, 1) })}
      back={text('backToPlan')}
      onBack={onBack}
      busy={isBusy}
    >
      {clash !== null && (
        <Callout
          tone="warning"
          title={text(clash.isPayment ? 'clashPaid' : 'clashChanged')}
          action={
            <Button size="sm" onClick={() => void page.showNew()}>
              {text('showNew')}
            </Button>
          }
        >
          {text('clashText')}
        </Callout>
      )}
      <Halves
        main={
          <>
            <Leaving
              {...{ of, off }}
              disabled={isBusy}
              onToggle={(item, leaves) => {
                const next = new Set(off);
                if (leaves) next.delete(item.id);
                else next.add(item.id);
                page.clearSaid();
                setOff(next);
              }}
            />
            <Box title={text('stopWhy')}>
              <ReasonFields
                of={reason}
                label={text('why')}
                hint={text('whyHint')}
                text={words.text}
                onChange={page.clearSaid}
              />
            </Box>
            {preview !== undefined && excess !== '' && (
              <ExcessBox
                preview={preview}
                value={excessAs}
                onChange={(next) => {
                  page.clearSaid();
                  setAs({ of: excess, as: next });
                }}
                words={{ text, money }}
              />
            )}
            {preview !== undefined && excess === '' && preview.schedule.length > 0 && (
              <ScheduleBox {...{ preview, account }} words={{ text, money }} />
            )}
          </>
        }
        side={
          <Box title={text('summaryTitle')} data-testid="stop-sums">
            {refusal !== null && (
              <Callout
                tone={refusal.tone}
                action={
                  <Button size="sm" onClick={() => void page.showNew()}>
                    {text('retry')}
                  </Button>
                }
              >
                {refusal.isLost === true ? text('previewLost') : refusal.words}
              </Callout>
            )}
            {preview === undefined && refusal === null && count > 0 && (
              <SkeletonGroup label={text('previewLoading')}>
                <SkeletonText lines={5} />
              </SkeletonGroup>
            )}
            {preview !== undefined &&
              count > 0 &&
              parts.map((part) => (
                <div key={part.currency} className="flex flex-col gap-2">
                  <b className="font-semibold">{partTitle(part, preview, account, text)}</b>
                  <PartSums part={part} words={{ text, money }} />
                </div>
              ))}
            {preview !== undefined && count > 0 && (
              <Line icon="info">{text(isReduced ? 'invoiceStays' : 'noReduction')}</Line>
            )}
            <StopBooked bookings={bookings} zone={of.zone} text={words.text} />
            {said !== null && <SaidCallout said={said} />}
            {isCurrent && clash === null && waitsFor !== null && (
              <Line icon="info">{text(waitsFor)}</Line>
            )}
            <Button
              variant="danger"
              size="lg"
              disabled={!online || !isCurrent || clash !== null || waitsFor !== null}
              onClick={() => {
                setSure(true);
              }}
            >
              {whole ? text('stopNow') : text('removeNow', { count: Math.max(count, 1) })}
            </Button>
          </Box>
        }
      />
      {isSure && (
        <Ask
          title={
            isReduced
              ? text('sureTitle', { amount: reduced })
              : text(whole ? 'sureStop' : 'sureRemove')
          }
          about={[
            ...(excess === ''
              ? []
              : [text(excessAs === 'refund' ? 'sureRefund' : 'sureCredit', { amount: excess })]),
            text(isReduced ? 'noUndo' : 'noUndoStop'),
          ].join(' ')}
          ok={
            isReduced
              ? text('confirmReduce')
              : whole
                ? text('stopNow')
                : text('removeNow', { count: Math.max(count, 1) })
          }
          danger
          busy={isBusy}
          onOk={() => void confirm()}
          onClose={() => {
            setSure(false);
          }}
          text={words.text}
        />
      )}
    </PageOf>
  );
}
