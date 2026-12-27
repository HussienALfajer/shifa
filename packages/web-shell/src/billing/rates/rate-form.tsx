// «سعر جديد» of «أسعار الصرف» (slice A-06-10; drawing `A06RateAdmin`; screen contract rows of
// `POST /billing/rates`; spec A-06 criteria 5, 8; gaps 43, 44): one value for both sides or a
// split («نعطي» never above «نقبض»), now or later in the branch's day, an optional note. The
// server's guards: the old pound (never overridable) under «نقبض», a large change confirmed in
// an alert dialog with a required reason (`confirmLargeChange` + `reason`). Online only.
import type { Currency } from '@shifa/money';
import { dec } from '@shifa/money';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  Button,
  Callout,
  Card,
  Checkbox,
  Input,
  Radio,
  RadioGroup,
  TimeInput,
  useToast,
} from '@shifa/ui';
import { useState } from 'react';
import { instantOf } from '../../appointments/time.ts';
import { useUnsaved } from '../../branch-change/unsaved.ts';
import { useShell } from '../../providers.tsx';
import type { BillingRate, EnterRateRequest, EnterRateResult } from '../data.ts';
import { type BillingRefusal, figure, sendBilling } from '../errors.ts';
import { formatRate, parseAmount, timeIn } from '../format.ts';
import {
  CURRENCY_NAME,
  CURRENCY_SYMBOL,
  CURRENCY_UNIT,
  OLD_POUND,
  useBillingText,
} from '../text.ts';

const NOTE_MAX = 200;

type Field = 'receive' | 'give' | 'at' | 'note';

export interface RateFormProps {
  currency: Currency;
  base: Currency;
  /** null: the clinic's rate; a branch: its own. */
  branchId: string | null;
  branchName: string;
  zone: string;
  /** The branch's today (ISO day) for a later start. */
  today: string;
  current: BillingRate | null;
  onSaved: (result: EnterRateResult) => void;
}

export function RateForm(props: RateFormProps) {
  const { currency, base, branchId, zone, today, current } = props;
  const text = useBillingText();
  const toast = useToast();
  const { shell } = useShell();
  const [receive, setReceive] = useState('');
  const [split, setSplit] = useState(false);
  const [give, setGive] = useState('');
  const [starts, setStarts] = useState<'now' | 'later'>('now');
  const [at, setAt] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [general, setGeneral] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [jump, setJump] = useState<{ changePct: string; confirmPct: string } | null>(null);
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState<string | null>(null);

  useUnsaved({ unsaved: () => [receive, give, note].some((typed) => typed.trim() !== '') });

  const symbol = text(CURRENCY_SYMBOL[currency]);
  const unit = text(CURRENCY_UNIT[base]);
  const receiveText = parseAmount(receive);
  const giveText = split ? parseAmount(give) : receiveText;
  const later = starts === 'later' && at !== null;

  /** The body, or null when a local check failed (errors set). */
  function bodyOf(): EnterRateRequest | null {
    const found: Partial<Record<Field, string>> = {};
    if (receiveText === null || dec(receiveText).isZero()) found.receive = text('rateInvalid');
    if (split && (giveText === null || dec(giveText).isZero())) found.give = text('rateInvalid');
    if (
      receiveText !== null &&
      giveText !== null &&
      split &&
      dec(giveText).greaterThan(dec(receiveText))
    ) {
      found.give = text('giveAbove', { receive: formatRate(receiveText) });
    }
    if (starts === 'later' && at === null) found.at = text('notToday');
    if (note.trim().length > NOTE_MAX) found.note = text('noteTooLong', { max: NOTE_MAX });
    setErrors(found);
    if (Object.keys(found).length > 0 || receiveText === null) return null;
    return {
      currency,
      scope: branchId === null ? 'clinic' : 'branch',
      ...(branchId === null ? {} : { branchId }),
      receive: receiveText,
      ...(split && giveText !== null ? { give: giveText } : {}),
      ...(later ? { effectiveAt: instantOf(today, at, zone) } : {}),
      ...(note.trim() === '' ? {} : { note: note.trim() }),
    };
  }

  function explain(f: BillingRefusal): void {
    if (f.code === 'validation_failed') {
      if (f.reason === 'give_above_receive') {
        setErrors({ give: text('giveAbove', { receive: formatRate(receiveText ?? '0') }) });
      } else if (f.reason === 'old_pound') {
        const previous = figure(f, 'previous') ?? current?.receive ?? null;
        setErrors({
          receive: text('oldPound', {
            value: formatRate(receiveText ?? '0'),
            hundred: OLD_POUND,
            previous: previous === null ? '—' : formatRate(previous),
          }),
        });
      } else if (f.reason === 'not_today') {
        setErrors({ at: text('notToday') });
      } else if (f.reason === 'currency_off') {
        setGeneral(text('currencyOff'));
      } else {
        setErrors({ receive: text('rateInvalid') });
      }
      return;
    }
    if (f.code === 'large_change') {
      setJump({
        changePct: figure(f, 'changePct') ?? '',
        confirmPct: figure(f, 'confirmPct') ?? '',
      });
      return;
    }
    if (f.code === 'branch_not_held' || f.status === 403) setGeneral(text('branchNotHeld'));
    else setGeneral(text('saveFailed'));
  }

  function saved(result: EnterRateResult): void {
    const r = result.rate;
    toast.show({
      type: 'success',
      title: text('saved'),
      description: text('savedText', {
        currency: text(CURRENCY_NAME[currency]),
        receive: formatRate(r.receive ?? '0'),
        give: formatRate(r.give ?? r.receive ?? '0'),
      }),
    });
    setReceive('');
    setGive('');
    setSplit(false);
    setStarts('now');
    setAt(null);
    setNote('');
    setReason('');
    setJump(null);
    props.onSaved(result);
  }

  async function post(body: EnterRateRequest): Promise<boolean> {
    setGeneral(null);
    const outcome = await sendBilling(() => shell.api.POST('/billing/rates', { body }));
    if (outcome.ok) {
      saved(outcome.data);
      return true;
    }
    if (outcome.failure.kind === 'offline') setGeneral(text('offlineEntryTitle'));
    else explain(outcome.failure);
    return false;
  }

  async function save(): Promise<void> {
    const body = bodyOf();
    if (body === null) return;
    setBusy(true);
    await post(body);
    setBusy(false);
  }

  async function confirm(): Promise<void> {
    if (reason.trim() === '') {
      setReasonError(text('jumpReasonRequired'));
      throw new Error('reason required');
    }
    const body = bodyOf();
    if (body === null) throw new Error('invalid');
    const ok = await post({ ...body, confirmLargeChange: true, reason: reason.trim() });
    if (!ok) throw new Error('refused');
  }

  const currentRate = current?.receive ? formatRate(current.receive) : null;
  return (
    <section aria-labelledby="rate-form">
      <Card>
        <form
          noValidate
          className="flex flex-col gap-4 p-5"
          onSubmit={(event) => {
            event.preventDefault();
            void save();
          }}
        >
          <div className="flex flex-col gap-1">
            <h2 id="rate-form" className="m-0 text-heading-sm leading-heading font-semibold">
              {branchId === null
                ? text('formTitle')
                : text('formTitleBranch', { branch: props.branchName })}
            </h2>
            <p className="m-0 text-caption text-text-muted">
              {branchId === null
                ? text('formSubClinic', { currency: text(CURRENCY_NAME[currency]), unit })
                : text('formSubBranch', { branch: props.branchName })}
            </p>
          </div>
          {general !== null && <Callout tone="danger">{general}</Callout>}
          <Input
            label={text('receive')}
            inputMode="decimal"
            dir="ltr"
            value={receive}
            onValueChange={setReceive}
            hint={
              current?.receive
                ? `${text('rateUnit', { symbol, unit })} · ${text('receiveHint', {
                    rate: currentRate,
                    time: timeIn(current.effectiveAt, zone),
                  })}`
                : `${text('rateUnit', { symbol, unit })} · ${text('receiveHintFirst')}`
            }
            error={errors.receive}
          />
          <Checkbox checked={split} onCheckedChange={setSplit} description={text('splitHint')}>
            {text('split')}
          </Checkbox>
          {split && (
            <Input
              label={text('give')}
              inputMode="decimal"
              dir="ltr"
              value={give}
              onValueChange={setGive}
              error={errors.give}
            />
          )}
          <RadioGroup
            label={text('starts')}
            orientation="horizontal"
            value={starts}
            onValueChange={(v) => {
              setStarts(v === 'later' ? 'later' : 'now');
            }}
          >
            <Radio value="now">{text('startsNow')}</Radio>
            <Radio value="later">{text('startsLater')}</Radio>
          </RadioGroup>
          {starts === 'later' && (
            <TimeInput
              label={text('startsAt')}
              hint={text('startsAtHint')}
              value={at}
              onValueChange={setAt}
              error={errors.at}
            />
          )}
          <Input
            label={text('note')}
            hint={text('noteHint')}
            value={note}
            onValueChange={setNote}
            error={errors.note}
          />
          {currentRate !== null && receiveText !== null && (
            <p className="m-0 text-caption text-text-muted">
              {later
                ? text('previewLater', { rate: currentRate, time: at })
                : text('previewNow', { rate: currentRate })}
            </p>
          )}
          <Button type="submit" disabled={busy}>
            {later ? text('saveAt', { time: at }) : text('save')}
          </Button>
        </form>
      </Card>
      <AlertDialog
        open={jump !== null}
        onOpenChange={(open) => {
          if (!open) {
            setJump(null);
            setReason('');
            setReasonError(null);
          }
        }}
      >
        <AlertDialogContent
          tone="info"
          title={text('jumpTitle', { pct: jump?.changePct ?? '' })}
          description={text('jumpText', {
            previous: currentRate ?? '—',
            unit: text('rateUnit', { symbol, unit }),
            next: formatRate(receiveText ?? '0'),
            limit: jump?.confirmPct ?? '',
          })}
        >
          <Input
            className="basis-full"
            label={text('jumpReason')}
            value={reason}
            onValueChange={(v) => {
              setReason(v);
              setReasonError(null);
            }}
            error={reasonError ?? undefined}
          />
          <AlertDialogCancel>{text('jumpEdit')}</AlertDialogCancel>
          <AlertDialogAction variant="primary" onAction={confirm}>
            {text('jumpSave', { rate: formatRate(receiveText ?? '0') })}
          </AlertDialogAction>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
