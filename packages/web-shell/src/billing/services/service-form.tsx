// A service's form on «الأسعار والخدمات» (slice A-06-10 checkpoint 3; `A06PriceList`; criteria 7,
// 29; gaps 47–51; OD-211): name, optional code, currency, price, a price per branch in the
// service's currency, the appointment types it starts (off while «غير فعّالة», saying why),
// active. A new price says how many drafts keep the old one; a name or code taken names the
// holder with «فتح الخدمة»; `stale` offers a reload. Deactivation only, never a delete.

import { DEFAULT_TIME_ZONE } from '@shifa/contracts';
import { CURRENCIES, type Currency } from '@shifa/money';
import {
  Button,
  Callout,
  Card,
  CardBody,
  CardHeader,
  Checkbox,
  Input,
  MultiCombobox,
  Select,
  Switch,
} from '@shifa/ui';
import { type ReactNode, useState } from 'react';
import { useUnsaved } from '../../branch-change/unsaved.ts';
import { useShell } from '../../providers.tsx';
import { type BillingRefusal, figure, sendBilling, staleOf } from '../errors.ts';
import { formatPrice, timeIn } from '../format.ts';
import { fullDay } from '../settings/side-cards.tsx';
import type { ServiceDetail, ServiceSaved } from '../setup-data.ts';
import { CURRENCY_SHORT, CURRENCY_SYMBOL, useBillingText } from '../text.ts';
import {
  checked,
  createBody,
  draftOf,
  newDraft,
  newPrice,
  type ServiceDraft,
  type ServiceField,
  updateBody,
} from './draft.ts';
import { ServiceHistory } from './service-table.tsx';

interface Props {
  /** The service read, or null for a new one. */
  read: ServiceDetail | null;
  branches: readonly { id: string; name: string }[];
  types: readonly { value: string; label: string }[];
  /** Support or offline: shown, never saved. */
  readOnly: boolean;
  onClose: () => void;
  onOpen: (id: string) => void;
  onSaved: (saved: ServiceSaved, added: boolean) => void;
  onReload: () => void;
}

export function ServiceForm({ read, branches, types, readOnly, ...on }: Props) {
  const text = useBillingText();
  const { shell } = useShell();
  const [draft, setDraft] = useState<ServiceDraft>(() =>
    read === null ? newDraft('SYP') : draftOf(read),
  );
  const [fields, setFields] = useState<Map<ServiceField, ReactNode>>(new Map());
  const [notice, setNotice] = useState<ReactNode>(null);
  const [busy, setBusy] = useState(false);
  const [asOpened] = useState(draft);
  useUnsaved({ unsaved: () => !readOnly && JSON.stringify(draft) !== JSON.stringify(asOpened) });
  const change = (part: Partial<ServiceDraft>) => {
    setDraft((d) => ({ ...d, ...part }));
    setFields(new Map());
    setNotice(null);
  };
  const symbol = text(CURRENCY_SYMBOL[draft.currency]);
  const priced = newPrice(draft, read);

  const takenBy = (f: BillingRefusal, words: string): ReactNode => {
    const id = figure(f, 'serviceId');
    return (
      <span className="flex flex-wrap items-center gap-2">
        {words}
        {id !== null && (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              on.onOpen(id);
            }}
          >
            {text('openService')}
          </Button>
        )}
      </span>
    );
  };

  function refused(f: BillingRefusal): void {
    if (f.code === 'name_taken') {
      const code = figure(f, 'serviceCode');
      const words = code === null ? text('nameTakenNoCode') : text('nameTaken', { code });
      setFields(new Map([['name', takenBy(f, words)]]));
      return;
    }
    if (f.code === 'code_taken') {
      setFields(new Map([['code', takenBy(f, text('codeTaken'))]]));
      return;
    }
    if (f.code === 'stale') {
      const { at, by } = staleOf(f);
      const time = at === null ? '' : timeIn(at, DEFAULT_TIME_ZONE);
      setNotice(
        <Callout
          tone="warning"
          title={text('staleSaveTitle')}
          action={
            <Button variant="secondary" size="sm" onClick={on.onReload}>
              {text('reload')}
            </Button>
          }
        >
          {by === null ? text('staleByNoName', { time }) : text('staleBy', { name: by, time })}
        </Callout>,
      );
      return;
    }
    const reasons: Record<string, [ServiceField, string]> = {
      price_required: ['price', text('priceRequired')],
      branch_price_currency: ['branchPrices', text('branchPriceCurrency')],
      inactive_with_types: ['types', text('serviceTypesInactive')],
    };
    const hit = f.reason === null ? undefined : reasons[f.reason];
    if (hit) {
      setFields(new Map([hit]));
      return;
    }
    setNotice(
      <Callout tone="danger" title={text('saveFailed')}>
        {null}
      </Callout>,
    );
  }

  async function save(): Promise<void> {
    const ok = checked(draft, read);
    if (ok instanceof Map) {
      setFields(new Map([...ok].map(([k, v]) => [k, text(v as 'nameRequired')])));
      return;
    }
    setBusy(true);
    const outcome = await sendBilling(() =>
      read === null
        ? shell.api.POST('/billing/services', { body: createBody(draft, ok) })
        : shell.api.PUT('/billing/services/{id}', {
            params: { path: { id: read.id } },
            body: updateBody(draft, read, ok),
          }),
    );
    setBusy(false);
    if (outcome.ok) {
      on.onSaved(outcome.data, read === null);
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
    refused(outcome.failure);
  }

  const branchName = (id: string) => branches.find((b) => b.id === id)?.name ?? '';
  const sub =
    read === null
      ? text('formNewSub')
      : read.updatedByName === null
        ? text('formEditSubNoName', { date: fullDay(read.updatedAt) })
        : text('formEditSub', { date: fullDay(read.updatedAt), name: read.updatedByName });
  const label =
    read === null ? text('addService') : priced ? text('saveNewPrice') : text('saveService');
  return (
    <Card>
      <CardHeader headingLevel={2} title={read?.name ?? text('newService')} description={sub} />
      <CardBody>
        <form
          data-testid="service-form"
          noValidate
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            void save();
          }}
        >
          {notice}
          <Input
            label={text('serviceName')}
            value={draft.name}
            disabled={readOnly}
            onValueChange={(v) => {
              change({ name: v });
            }}
            error={fields.get('name')}
          />
          <Input
            label={text('serviceCode')}
            dir="ltr"
            value={draft.code}
            disabled={readOnly}
            onValueChange={(v) => {
              change({ code: v });
            }}
            error={fields.get('code')}
          />
          <Select
            label={text('currency')}
            value={draft.currency}
            disabled={readOnly}
            items={CURRENCIES.map((c) => ({ value: c, label: text(CURRENCY_SHORT[c]) }))}
            hint={
              read !== null && draft.currency !== read.currency
                ? text('currencyWas', { currency: text(CURRENCY_SHORT[read.currency]) })
                : undefined
            }
            onValueChange={(v) => {
              if (v !== null) change({ currency: v as Currency });
            }}
          />
          <Input
            label={text('servicePrice')}
            dir="ltr"
            inputMode="decimal"
            value={draft.price}
            disabled={readOnly}
            hint={
              read !== null && priced
                ? text('priceWas', { price: formatPrice(read.price) })
                : symbol
            }
            onValueChange={(v) => {
              change({ price: v });
            }}
            error={fields.get('price')}
          />
          <fieldset className="m-0 flex flex-col gap-3 border-0 p-0">
            <legend className="mb-2 p-0 text-data font-semibold">{text('branchPriceGroup')}</legend>
            {branches.map((b) => (
              <div key={b.id} className="flex flex-col gap-2">
                <Checkbox
                  checked={draft.branchOn[b.id] === true}
                  disabled={readOnly}
                  onCheckedChange={(v) => {
                    change({ branchOn: { ...draft.branchOn, [b.id]: v } });
                  }}
                >
                  {text('branchPriceOwn', { branch: b.name })}
                </Checkbox>
                {draft.branchOn[b.id] === true ? (
                  <Input
                    label={text('branchPriceIn', { branch: b.name })}
                    dir="ltr"
                    inputMode="decimal"
                    value={draft.branchPrice[b.id] ?? ''}
                    disabled={readOnly}
                    hint={symbol}
                    onValueChange={(v) => {
                      change({ branchPrice: { ...draft.branchPrice, [b.id]: v } });
                    }}
                    error={fields.get('branchPrices')}
                  />
                ) : (
                  <p className="m-0 text-caption text-text-muted">{text('branchPriceSame')}</p>
                )}
              </div>
            ))}
          </fieldset>
          <div data-field="types">
            <MultiCombobox
              label={text('serviceTypes')}
              items={types}
              value={draft.active ? draft.typeIds : []}
              disabled={readOnly || !draft.active}
              emptyMessage={text('serviceTypesEmpty')}
              hint={draft.active ? text('serviceTypesHint') : text('serviceTypesInactive')}
              error={fields.get('types')}
              onValueChange={(v) => {
                change({ typeIds: v });
              }}
            />
          </div>
          <Switch
            checked={draft.active}
            disabled={readOnly}
            description={text('serviceActiveHint')}
            onCheckedChange={(v) => {
              change({ active: v });
            }}
          >
            {text('serviceActive')}
          </Switch>
          {read !== null && priced && (
            <p className="m-0 text-caption text-text-muted">
              {read.draftsAffected > 0
                ? text('draftsKeep', {
                    count: read.draftsAffected,
                    price: formatPrice(read.price),
                  })
                : text('newOnly')}
            </p>
          )}
          {!readOnly && (
            <div className="flex flex-wrap gap-3">
              <Button type="submit" disabled={busy}>
                {label}
              </Button>
              <Button variant="ghost" onClick={on.onClose}>
                {text('cancel')}
              </Button>
            </div>
          )}
          {read !== null && <ServiceHistory history={read.history} branchName={branchName} />}
        </form>
      </CardBody>
    </Card>
  );
}
