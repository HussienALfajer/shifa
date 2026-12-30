// «إعدادات الفوترة»'s right column (slice A-06-10 checkpoint 3; `A06Settings`; criteria 3, 32;
// gaps 54, 56, 57): the base currency, locked since the first posting or changed through its own
// dialog with a reason (rates entered against the old base are not converted); the pound-first
// display; the clinic's limits, the close threshold shown in each currency's units.
import { DEFAULT_TIME_ZONE } from '@shifa/contracts';
import { CURRENCIES, type Currency, dec } from '@shifa/money';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  Callout,
  Card,
  CardBody,
  CardHeader,
  DecimalField,
  Input,
  NumberInput,
  Select,
  Switch,
} from '@shifa/ui';
import { useState } from 'react';
import { dayIn } from '../format.ts';
import { outOfRange, PCT_RULES } from '../percent.ts';
import type { BillingSettings } from '../setup-data.ts';
import { CURRENCY_DEFINITE, CURRENCY_SHORT, useBillingText } from '../text.ts';
import { CLOSE_RULES, type SettingsDraft, type SettingsPart, typedOr, unitOf } from './draft.ts';

/** `01/09/2026`: an instant's day in the clinic's zone. */
export function fullDay(iso: string): string {
  const day = dayIn(iso, DEFAULT_TIME_ZONE);
  return `${day.slice(8, 10)}/${day.slice(5, 7)}/${day.slice(0, 4)}`;
}

interface BaseProps {
  read: BillingSettings;
  readOnly: boolean;
  /** POST /billing/settings/base; resolves to an error text, or null once changed. */
  onChange: (currency: Currency, reason: string) => Promise<string | null>;
}

export function BaseCard({ read, readOnly, onChange }: BaseProps) {
  const text = useBillingText();
  const [pending, setPending] = useState<Currency | null>(null);
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState<string | null>(null);
  const [refused, setRefused] = useState<string | null>(null);
  const base = read.base;
  const name = (c: Currency) => text(CURRENCY_SHORT[c]);
  const the = (c: Currency) => text(CURRENCY_DEFINITE[c]);
  const close = () => {
    setPending(null);
    setReason('');
    setReasonError(null);
  };
  async function confirm(): Promise<void> {
    if (pending === null) return;
    if (reason.trim() === '') {
      setReasonError(text('baseReasonRequired'));
      throw new Error('reason required');
    }
    const error = await onChange(pending, reason.trim());
    setRefused(error);
  }
  return (
    <Card>
      <CardHeader headingLevel={2} title={text('baseTitle')} description={text('baseSub')} />
      <CardBody className="flex flex-col gap-3">
        <Select
          label={text('baseTitle')}
          value={base.currency}
          disabled={readOnly || base.locked}
          items={CURRENCIES.map((c) => ({ value: c, label: name(c) }))}
          hint={
            base.locked && base.firstPostingAt !== null
              ? text('baseLocked', { date: fullDay(base.firstPostingAt) })
              : text('baseOpen')
          }
          onValueChange={(v) => {
            if (v !== null && v !== base.currency) setPending(v as Currency);
          }}
        />
        {refused !== null && (
          <Callout tone="warning" title={refused}>
            {null}
          </Callout>
        )}
      </CardBody>
      <AlertDialog
        open={pending !== null}
        onOpenChange={(open) => {
          if (!open) close();
        }}
      >
        <AlertDialogContent
          tone="info"
          title={text('baseDialogTitle', { currency: the(pending ?? base.currency) })}
          description={text('baseDialogText')}
        >
          <Input
            className="basis-full"
            label={text('baseReason')}
            value={reason}
            onValueChange={(v) => {
              setReason(v);
              setReasonError(null);
            }}
            error={reasonError ?? undefined}
          />
          <AlertDialogCancel>
            {text('baseKeep', { currency: the(base.currency) })}
          </AlertDialogCancel>
          <AlertDialogAction variant="primary" onAction={confirm}>
            {text('baseChange', { currency: the(pending ?? base.currency) })}
          </AlertDialogAction>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}

interface DraftProps {
  read: BillingSettings;
  draft: SettingsDraft;
  readOnly: boolean;
  change: (part: Partial<SettingsDraft>) => void;
  errors: ReadonlyMap<SettingsPart, string>;
}

export function DisplayCard({ draft, readOnly, change }: Omit<DraftProps, 'read' | 'errors'>) {
  const text = useBillingText();
  return (
    <Card>
      <CardHeader headingLevel={2} title={text('displayTitle')} />
      <CardBody>
        <Switch
          checked={draft.sypDisplay}
          disabled={readOnly}
          description={text('sypDisplayText')}
          onCheckedChange={(v) => {
            change({ sypDisplay: v });
          }}
        >
          {text('sypDisplay')}
        </Switch>
      </CardBody>
    </Card>
  );
}

export function LimitsCard({
  read,
  draft,
  readOnly,
  change,
  errors,
  offers,
}: DraftProps & {
  /** The clinic makes treatment plans: how long an offer of one stands. */
  offers: boolean;
}) {
  const text = useBillingText();
  const enabled = CURRENCIES.filter((c) =>
    Object.values(draft.branches).some((list) => list.includes(c)),
  );
  const close = typedOr(draft.closeThresholdUnits, String(read.closeThresholdUnits), CLOSE_RULES);
  const each = new Intl.ListFormat('ar', { style: 'narrow', type: 'unit' }).format(
    enabled.map((c) => {
      const unit = unitOf(draft, c, read.cashUnits.find((u) => u.currency === c)?.unit ?? '1');
      return `${text(CURRENCY_SHORT[c])} ${dec(unit).times(close).toString()}`;
    }),
  );
  const pct = (
    label: Parameters<typeof text>[0],
    field: 'confirmChangePct' | 'overrideMaxPct' | 'discountLimitPct',
    part: SettingsPart,
  ) => (
    <DecimalField
      {...PCT_RULES}
      label={text(label)}
      unit={text('unitPct')}
      value={draft[field]}
      disabled={readOnly}
      error={outOfRange(draft[field], PCT_RULES) ? text('percentError') : errors.get(part)}
      onValueChange={(typed) => {
        change({ [field]: typed });
      }}
    />
  );
  return (
    <Card>
      <CardHeader headingLevel={2} title={text('limitsTitle')} description={text('limitsSub')} />
      <CardBody className="flex flex-col gap-4">
        <NumberInput
          label={text('limitStale')}
          unit={text('unitHour')}
          value={draft.staleHours}
          min={1}
          max={24}
          disabled={readOnly}
          error={errors.get('staleHours')}
          onValueChange={(n) => {
            change({ staleHours: n });
          }}
        />
        {pct('limitConfirm', 'confirmChangePct', 'confirm')}
        {pct('limitOverride', 'overrideMaxPct', 'override')}
        {pct('limitDiscount', 'discountLimitPct', 'discount')}
        <DecimalField
          {...CLOSE_RULES}
          label={text('limitClose')}
          unit={text('unitCash')}
          value={draft.closeThresholdUnits}
          disabled={readOnly}
          hint={text('closeEach', { list: each })}
          error={
            outOfRange(draft.closeThresholdUnits, CLOSE_RULES)
              ? text('closeRangeError', { min: 0, max: 100 })
              : errors.get('close')
          }
          onValueChange={(typed) => {
            change({ closeThresholdUnits: typed });
          }}
        />
        {offers && (
          <NumberInput
            label={text('limitOfferDays')}
            unit={text('unitDay')}
            hint={text('limitOfferHint')}
            value={draft.offerDays}
            min={1}
            max={365}
            disabled={readOnly}
            error={errors.get('offerDays')}
            onValueChange={(n) => {
              change({ offerDays: n });
            }}
          />
        )}
      </CardBody>
    </Card>
  );
}
