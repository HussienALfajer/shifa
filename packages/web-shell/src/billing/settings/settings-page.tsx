// «إعدادات الفوترة» (slice A-06-10 checkpoint 3; drawing `A06Settings`, approved 2026-12-11; spec
// A-06 criteria 1–4, 6, 32; gaps 54–58): one page saved at once with only what changed and the
// version it was read at; every save answer on its place (`override_max_bound`, `percent`,
// `cash_unit` on the field; `last_currency`, `currency_in_open_session` with the drawers' cashiers,
// `stale` with who saved, offline as a notice; `name_taken`, `max_categories` on the categories);
// leaving with changes asks first; a base change keeps the unsaved changes. For `billing.setup.manage`; support reads; offline reads what
// was read and saves nothing; the accountant gets the denied page and reads nothing.

import type { Schemas } from '@shifa/api-client-ts';
import { DEFAULT_TIME_ZONE } from '@shifa/contracts';
import type { Currency } from '@shifa/money';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  Button,
  Callout,
  EmptyState,
  Skeleton,
  SkeletonGroup,
  useToast,
} from '@shifa/ui';
import { useQueryClient } from '@tanstack/react-query';
import { useBlocker } from '@tanstack/react-router';
import { type ReactNode, useState } from 'react';
import { useOnline } from '../../appointments/book/use-booking.ts';
import { useUnsaved } from '../../branch-change/unsaved.ts';
import { useCapabilities } from '../../capabilities.ts';
import { useShell } from '../../providers.tsx';
import { billingKey } from '../data.ts';
import { type BillingRefusal, figure, sendBilling, staleOf } from '../errors.ts';
import { timeIn } from '../format.ts';
import { BillingFrame, type BillingPlace } from '../frame.tsx';
import {
  type BillingSettings,
  drawerNames,
  settingsKey,
  useBillingSettings,
} from '../setup-data.ts';
import { type BillingText, CURRENCY_DEFINITE, useBillingText } from '../text.ts';
import { CategoriesCard, CurrenciesCard, UnitsCard } from './cards.tsx';
import { changesOf, draftOf, partOfPath, type SettingsDraft, type SettingsPart } from './draft.ts';
import { BaseCard, DisplayCard, fullDay, LimitsCard } from './side-cards.tsx';

export function BillingSettingsPage() {
  const text = useBillingText();
  return (
    <BillingFrame
      tab="settings"
      title={text('settingsTitle')}
      subtitle={(place) => (place.access.setup ? <Subtitle place={place} /> : place.clinicName)}
    >
      {(place) =>
        place.access.setup ? (
          <SettingsBody place={place} />
        ) : (
          <EmptyState
            icon="eye-slash"
            title={text('deniedSettingsTitle')}
            description={text('deniedSettingsText')}
          />
        )
      }
    </BillingFrame>
  );
}

function Subtitle({ place }: { place: BillingPlace }) {
  const text = useBillingText();
  const read = useBillingSettings(place.tenantId).data;
  if (!read?.updatedAt) return text('settingsSubtitleNever', { clinic: place.clinicName });
  return text('settingsSubtitle', {
    clinic: place.clinicName,
    date: fullDay(read.updatedAt),
    name: read.updatedByName ?? '',
  });
}

/** An unsaved draft kept through a base change, for the version that change answered. */
interface Carried {
  version: number;
  draft: SettingsDraft;
}

function SettingsBody({ place }: { place: BillingPlace }) {
  const text = useBillingText();
  const query = useBillingSettings(place.tenantId);
  const [carried, setCarried] = useState<Carried | null>(null);
  if (query.isPending) {
    return (
      <SkeletonGroup label={text('loadingSettings')}>
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-16 w-full" />
      </SkeletonGroup>
    );
  }
  if (query.isError) {
    return (
      <EmptyState
        icon="warning"
        title={text('settingsFailedTitle')}
        description={text('adminFailedText')}
        actions={
          <Button variant="secondary" onClick={() => void query.refetch()}>
            {text('retry')}
          </Button>
        }
      />
    );
  }
  return (
    <SettingsForm
      key={query.data.version}
      place={place}
      read={query.data}
      carried={carried?.version === query.data.version ? carried.draft : undefined}
      onCarry={setCarried}
      reload={async () => (await query.refetch()).data}
    />
  );
}

const PART_WORD: Record<SettingsPart, Parameters<BillingText>[0]> = {
  currencies: 'fieldCurrencies',
  units: 'fieldUnits',
  display: 'fieldDisplay',
  staleHours: 'fieldStaleHours',
  confirm: 'fieldConfirm',
  override: 'fieldOverride',
  discount: 'fieldDiscount',
  close: 'fieldClose',
  offerDays: 'fieldOfferDays',
  categories: 'fieldCategories',
};

interface FormProps {
  place: BillingPlace;
  read: BillingSettings;
  /** The draft a base change kept: the form is keyed on the version, so it remounts then. */
  carried: SettingsDraft | undefined;
  onCarry: (c: Carried) => void;
  reload: () => Promise<BillingSettings | undefined>;
}

function SettingsForm({ place, read, carried, onCarry, reload }: FormProps) {
  const text = useBillingText();
  const toast = useToast();
  const online = useOnline();
  const { shell } = useShell();
  const queryClient = useQueryClient();
  const features = useCapabilities(place.tenantId);
  const [draft, setDraft] = useState<SettingsDraft>(() => carried ?? draftOf(read));
  const [errors, setErrors] = useState<Map<SettingsPart, string>>(new Map());
  const [unitErrors, setUnitErrors] = useState<Partial<Record<Currency, string>>>({});
  const [notice, setNotice] = useState<ReactNode>(null);
  const [busy, setBusy] = useState(false);
  const readOnly = place.access.support || !online;
  const { body, parts, invalid } = changesOf(draft, read);
  const dirty = parts.length > 0 && !place.access.support;
  useUnsaved({ unsaved: () => dirty });
  const blocker = useBlocker({
    shouldBlockFn: () => dirty,
    enableBeforeUnload: () => dirty,
    withResolver: true,
  });
  const branchName = (id: string) => place.branches.find((b) => b.id === id)?.name ?? '';
  const change = (part: Partial<SettingsDraft>) => {
    setDraft((d) => ({ ...d, ...part }));
    setErrors(new Map());
    setUnitErrors({});
    setNotice(null);
  };
  const stored = (next: BillingSettings) => {
    queryClient.setQueryData(settingsKey(place.tenantId), next);
    void queryClient.invalidateQueries({ queryKey: [...billingKey(place.tenantId), 'context'] });
    void queryClient.invalidateQueries({ queryKey: [...billingKey(place.tenantId), 'rates'] });
  };

  async function refused(f: BillingRefusal): Promise<void> {
    if (f.code === 'stale') {
      const { at, by } = staleOf(f);
      const time = at === null ? '' : timeIn(at, DEFAULT_TIME_ZONE);
      setNotice(
        <Callout
          tone="warning"
          title={text('staleSaveTitle')}
          action={
            <Button variant="secondary" size="sm" onClick={() => void again()}>
              {text('reload')}
            </Button>
          }
        >
          {by === null ? text('staleByNoName', { time }) : text('staleBy', { name: by, time })}
        </Callout>,
      );
      return;
    }
    if (f.code === 'currency_in_open_session') {
      const held = f.figures['sessionIds'];
      const ids = Array.isArray(held) ? held.filter((x): x is string => typeof x === 'string') : [];
      // By the refusal's ids, branch by branch, until each is named (review N5).
      const named = new Map<string, string>();
      for (const b of body.branches ?? []) {
        const left = ids.filter((id) => !named.has(id));
        if (left.length === 0) break;
        for (const [id, n] of await drawerNames(
          shell,
          queryClient,
          place.tenantId,
          b.branchId,
          left,
        ))
          named.set(id, n);
      }
      const names = [...new Set(named.values())];
      const list =
        names.length > 0
          ? new Intl.ListFormat('ar', { type: 'conjunction' }).format(names)
          : text('openSessionNoNames');
      setNotice(
        <Callout tone="danger" title={text('openSessionTitle')}>
          {text('openSessionText', { names: list })}
        </Callout>,
      );
      return;
    }
    if (f.code === 'currency_in_use') {
      const held = (f.figures['plans'] ?? []) as Schemas['CurrencyPlan'][];
      setNotice(
        <Callout tone="danger" title={text('currencyPlansTitle')}>
          {text('currencyPlansText', {
            plans: new Intl.ListFormat('ar', { type: 'conjunction' }).format(
              held.map((p) =>
                text('currencyPlan', { plan: p.planName, number: String(p.fileNumber) }),
              ),
            ),
          })}
        </Callout>,
      );
      return;
    }
    if (f.code === 'name_taken') {
      const taken = figure(f, 'existingName') ?? '';
      setErrors(new Map([['categories', text('categoryTaken', { name: taken })]]));
      return;
    }
    const part = partOfPath(f.path);
    if (f.reason === 'last_currency') {
      const index = Number(f.path?.split('.')[2] ?? '0');
      const branchId = body.branches?.[index]?.branchId ?? '';
      setNotice(
        <Callout tone="danger" title={text('lastCurrencyTitle', { branch: branchName(branchId) })}>
          {text('lastCurrencyText')}
        </Callout>,
      );
      return;
    }
    if (f.reason === 'cash_unit') {
      const index = Number(f.path?.split('.')[2] ?? '0');
      const currency = body.cashUnits?.[index]?.currency;
      if (currency !== undefined) {
        setUnitErrors({ [currency]: text('cashUnitError') });
        return;
      }
    }
    if (f.reason === 'max_categories') {
      setErrors(new Map([['categories', text('categoriesFull', { max: 20 })]]));
      return;
    }
    if (part !== null && f.code === 'validation_failed') {
      const word =
        f.reason === 'override_max_bound'
          ? text('overrideBound', { max: 10 })
          : f.reason === 'percent'
            ? text('percentError')
            : text('invalidField');
      setErrors(new Map([[part, word]]));
      return;
    }
    setNotice(
      <Callout tone="danger" title={text('saveFailed')}>
        {null}
      </Callout>,
    );
  }

  async function again(): Promise<void> {
    const fresh = await reload();
    if (fresh) setDraft(draftOf(fresh));
    setNotice(null);
    setErrors(new Map());
  }

  async function save(): Promise<void> {
    if (!dirty || invalid) return;
    setBusy(true);
    setNotice(null);
    const outcome = await sendBilling(() =>
      shell.api.PUT('/billing/settings', { body: { expectVersion: read.version, ...body } }),
    );
    setBusy(false);
    if (outcome.ok) {
      toast.show({ type: 'success', title: text('settingsSaved') });
      stored(outcome.data);
      return;
    }
    if (outcome.failure.kind === 'offline') {
      setNotice(
        <Callout tone="warning" icon="wifi-slash" title={text('offlineSaveTitle')}>
          {text('offlineSaveText')}
        </Callout>,
      );
      return;
    }
    await refused(outcome.failure);
  }

  async function changeBase(currency: Currency, reason: string): Promise<string | null> {
    const outcome = await sendBilling(() =>
      shell.api.POST('/billing/settings/base', {
        body: { currency, expectVersion: read.version, reason },
      }),
    );
    if (outcome.ok) {
      toast.show({
        type: 'success',
        title: text('baseChanged', { currency: text(CURRENCY_DEFINITE[currency]) }),
      });
      // The change was checked against `read` and moves only the base and the version, so the
      // unsaved draft stays valid against the answer (backlog A-06-10 N4).
      if (dirty) onCarry({ version: outcome.data.version, draft });
      stored(outcome.data);
      return null;
    }
    const f = outcome.failure;
    if (f.kind === 'refused' && f.code === 'base_locked') {
      const at = figure(f, 'firstPostingAt');
      void reload();
      return text('baseLockedNow', { date: at === null ? '' : fullDay(at) });
    }
    if (f.kind === 'refused' && f.code === 'stale') {
      void again();
      return text('staleByNoName', { time: timeIn(new Date().toISOString(), DEFAULT_TIME_ZONE) });
    }
    return text('saveFailed');
  }

  const cardProps = { read, draft, readOnly, change };
  return (
    <div className="flex flex-col gap-5">
      {place.access.support ? (
        <Callout tone="info" title={text('supportTitle')}>
          {text('supportSettingsText')}
        </Callout>
      ) : !online ? (
        <Callout tone="warning" icon="wifi-slash" title={text('offlineSettingsTitle')}>
          {text('offlineSettingsText')}
        </Callout>
      ) : (
        <div className="flex flex-wrap items-center gap-4">
          {dirty && (
            <Callout className="min-w-0 flex-1" tone="info" title={text('dirtyTitle')}>
              {text('dirtyText', {
                list: new Intl.ListFormat('ar', { type: 'conjunction' }).format(
                  parts.map((p) => text(PART_WORD[p])),
                ),
              })}
            </Callout>
          )}
          <Button disabled={!dirty || invalid || busy} onClick={() => void save()}>
            {text('saveSettings')}
          </Button>
        </div>
      )}
      {notice}
      <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
        <div className="flex min-w-0 flex-1 flex-col gap-5">
          <CurrenciesCard {...cardProps} branchName={branchName} />
          <UnitsCard {...cardProps} errors={unitErrors} />
          <CategoriesCard
            draft={draft}
            readOnly={readOnly}
            change={change}
            error={errors.get('categories')}
          />
        </div>
        <div className="flex flex-col gap-5 lg:w-(--shifa-width-100)">
          <BaseCard read={read} readOnly={readOnly} onChange={changeBase} />
          <DisplayCard draft={draft} readOnly={readOnly} change={change} />
          <LimitsCard
            {...cardProps}
            errors={errors}
            offers={features.data?.entitlements['pack.dental'] === true}
          />
        </div>
      </div>
      <AlertDialog
        open={blocker.status === 'blocked'}
        onOpenChange={(open) => {
          if (!open) blocker.reset?.();
        }}
      >
        <AlertDialogContent
          tone="danger"
          title={text('leaveTitle')}
          description={text('leaveText')}
        >
          <AlertDialogCancel>{text('leaveStay')}</AlertDialogCancel>
          <AlertDialogAction onAction={() => blocker.proceed?.()}>
            {text('leaveGo')}
          </AlertDialogAction>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
