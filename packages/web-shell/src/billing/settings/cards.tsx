// «إعدادات الفوترة»'s left column (slice A-06-10 checkpoint 3; `A06Settings`): the currencies of
// each branch (a branch's last currency and one its open drawers hold stay on, saying why), the
// cash unit of each currency (with what it was once changed), the expense categories (add,
// rename, move, archive, restore; never deleted; at most 20).
import { CURRENCIES, type Currency } from '@shifa/money';
import { Card, CardBody, CardHeader, EditableList, NumberInput, Switch } from '@shifa/ui';
import { decimalText } from '../format.ts';
import type { BillingSettings } from '../setup-data.ts';
import { CURRENCY_SHORT, CURRENCY_SYMBOL, useBillingText } from '../text.ts';
import { type CategoryDraft, type SettingsDraft, unitChanged, unitOf } from './draft.ts';

const UNIT_LABEL = {
  SYP: 'unitLabelSYP',
  TRY: 'unitLabelTRY',
  USD: 'unitLabelUSD',
} as const;

const MAX_CATEGORIES = 20;

interface CardProps {
  read: BillingSettings;
  draft: SettingsDraft;
  readOnly: boolean;
  change: (part: Partial<SettingsDraft>) => void;
}

export function CurrenciesCard({
  read,
  draft,
  readOnly,
  change,
  branchName,
}: CardProps & { branchName: (id: string) => string }) {
  const text = useBillingText();
  const toggle = (branchId: string, currency: Currency, on: boolean) => {
    const now = draft.branches[branchId] ?? [];
    const next = on ? [...now, currency] : now.filter((c) => c !== currency);
    change({ branches: { ...draft.branches, [branchId]: next } });
  };
  return (
    <Card>
      <CardHeader
        headingLevel={2}
        title={text('currenciesTitle')}
        description={text('currenciesSub')}
      />
      <CardBody className="flex flex-col gap-4">
        {read.branches.map((b) => {
          const on = draft.branches[b.branchId] ?? b.enabled;
          return (
            <div
              key={b.branchId}
              role="group"
              aria-label={branchName(b.branchId)}
              className="flex flex-col gap-2 border-b border-border-default pb-4 last:border-b-0"
            >
              <h3 className="m-0 text-body font-semibold">{branchName(b.branchId)}</h3>
              <div className="flex flex-wrap gap-5">
                {CURRENCIES.map((c) => {
                  const checked = on.includes(c);
                  const held = checked && b.lockedOn.includes(c);
                  const last = checked && on.length === 1;
                  const note = held ? text('lockedOpen') : last ? text('lockedLast') : undefined;
                  return (
                    <Switch
                      key={c}
                      checked={checked}
                      disabled={readOnly || held || last}
                      description={note}
                      onCheckedChange={(v) => {
                        toggle(b.branchId, c, v);
                      }}
                    >
                      {text(CURRENCY_SHORT[c])}
                    </Switch>
                  );
                })}
              </div>
            </div>
          );
        })}
      </CardBody>
    </Card>
  );
}

export function UnitsCard({
  read,
  draft,
  readOnly,
  change,
  errors,
}: CardProps & { errors: Partial<Record<Currency, string>> }) {
  const text = useBillingText();
  return (
    <Card>
      <CardHeader headingLevel={2} title={text('unitsTitle')} description={text('unitsSub')} />
      <CardBody className="grid gap-4 sm:grid-cols-3">
        {read.cashUnits.map((u) => {
          const typed = draft.units[u.currency] ?? u.unit;
          const changed = unitChanged(unitOf(draft, u.currency, u.unit), u.unit);
          return (
            <NumberInput
              key={u.currency}
              label={text(UNIT_LABEL[u.currency])}
              unit={text(CURRENCY_SYMBOL[u.currency])}
              value={typed === '' ? null : Number(typed)}
              min={0}
              step={0.01}
              steppers={false}
              disabled={readOnly}
              hint={changed ? text('unitWas', { value: u.unit }) : undefined}
              error={errors[u.currency]}
              onValueChange={(n) => {
                change({ units: { ...draft.units, [u.currency]: decimalText(n) } });
              }}
            />
          );
        })}
      </CardBody>
    </Card>
  );
}

let added = 0;

export function CategoriesCard({
  draft,
  readOnly,
  change,
  error,
}: Omit<CardProps, 'read'> & { error?: string | undefined }) {
  const text = useBillingText();
  const list = draft.categories;
  const set = (next: CategoryDraft[]) => {
    change({ categories: next });
  };
  const edit = (key: string, part: Partial<CategoryDraft>) => {
    set(list.map((c) => (c.key === key ? { ...c, ...part } : c)));
  };
  return (
    <Card>
      <CardHeader
        headingLevel={2}
        title={text('categoriesTitle')}
        description={text('categoriesSub')}
      />
      <CardBody>
        <EditableList
          label={text('categoriesTitle')}
          max={MAX_CATEGORIES}
          readOnly={readOnly}
          items={list.map((c) => ({
            id: c.key,
            label: c.label,
            archived: c.archived,
            use: text('categoryUse', { count: c.useCount }),
          }))}
          words={{ full: (max) => text('categoriesFull', { max }) }}
          addError={error}
          onAdd={(label) => {
            added += 1;
            set([
              ...list,
              {
                id: undefined,
                key: `new-${String(added)}`,
                label,
                archived: false,
                useCount: 0,
              },
            ]);
          }}
          onRename={(key, label) => {
            edit(key, { label });
          }}
          onArchive={(key) => {
            edit(key, { archived: true });
          }}
          onRestore={(key) => {
            edit(key, { archived: false });
          }}
          onMove={(key, direction) => {
            const i = list.findIndex((c) => c.key === key);
            const j = direction === 'up' ? i - 1 : i + 1;
            const a = list[i];
            const b = list[j];
            if (a === undefined || b === undefined) return;
            const next = [...list];
            next[i] = b;
            next[j] = a;
            set(next);
          }}
        />
      </CardBody>
    </Card>
  );
}
