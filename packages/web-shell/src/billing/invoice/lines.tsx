// «البنود» in the invoice drawer (slice A-06-11a; drawing `A06Invoice`; criteria 11, 12, 35, 36;
// gaps 8, 9, 61; improvement 6): each line with its source, its price notes, the converted amount
// and rate of a line priced in another currency, «لا سعر خاص بالفرع», and on a draft the line menu
// (discount, lab cost, remove); «أضف خدمة» over the branch's price list and the doctor's frequent
// chips. After issue only the lab cost changes (its own route; never on the doctor's own line).
import type { Currency } from '@shifa/money';
import {
  Badge,
  Button,
  Combobox,
  cn,
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
  NumberInput,
  SegmentedControl,
} from '@shifa/ui';
import { useState } from 'react';
import { withTeeth } from '../../clinical/charging/line-name.ts';
import { reducedOf } from '../../clinical/charging/reduced.ts';
import { useChargingText } from '../../clinical/charging/words.ts';
import { usePlanWords } from '../../clinical/plans/place.ts';
import { formatPrice } from '../format.ts';
import type { BranchService, Invoice, InvoiceLine, InvoiceLineInput } from '../invoice-data.ts';
import { linesInput } from '../invoice-data.ts';
import { minorOf } from '../pay/amounts.ts';
import { CURRENCY_SYMBOL, useBillingText } from '../text.ts';
import type { InvoiceEditor } from './use-editor.ts';
import { amountText, convertedText, lineMeta } from './view.ts';

type Edit = { lineId: string; kind: 'discount' | 'labCost' } | null;

export function InvoiceLines({
  inv,
  base,
  editor,
  editable,
  labCostAllowed,
  services,
  frequent,
  doctorName,
}: {
  inv: Invoice;
  base: Currency;
  editor: InvoiceEditor;
  /** A draft and `billing.charge`. */
  editable: boolean;
  /** Lab cost on an issued invoice (`billing.charge`, not the line's own doctor). */
  labCostAllowed: (line: InvoiceLine) => boolean;
  services: readonly BranchService[];
  frequent: readonly BranchService[];
  doctorName: string | null;
}) {
  const text = useBillingText();
  const [edit, setEdit] = useState<Edit>(null);
  // A second edit before the first is saved would carry its old version: a false «stale».
  const busy = editor.busy !== null;
  const lines = linesInput(inv);
  const charging = useChargingText();
  const plans = usePlanWords();
  const reduced = reducedOf(inv);
  const add = (serviceId: string, source: 'price_list' | 'frequent') => {
    if (busy) return;
    void editor.save({ lines: [...lines, { serviceId, quantity: 1, source }] });
  };
  const replace = (lineId: string, change: Partial<InvoiceLineInput> | null) => {
    const next = lines.flatMap((l) =>
      l.id !== lineId ? [l] : change === null ? [] : [{ ...l, ...change }],
    );
    void editor.save({ lines: next });
  };
  const price = (s: BranchService) =>
    `${formatPrice(s.price)} ${text(CURRENCY_SYMBOL[s.price.currency])}`;

  return (
    <section aria-labelledby="inv-lines" className="flex flex-col gap-3">
      <div className="flex items-baseline gap-2">
        <h3 id="inv-lines" className="m-0 text-body font-semibold">
          {text('invLines')}
        </h3>
        <span role="status" className="text-caption text-text-muted">
          {busy && editor.busy !== 'issue' ? text('invSaving') : ''}
        </span>
        <span className="flex-1" />
        {inv.issuedAt === null ? null : (
          <span className="text-caption text-text-muted">
            {text('invIssuedBy', { name: inv.issuedByName ?? '' })}
          </span>
        )}
      </div>
      {inv.lines.length === 0 && (
        <p className="m-0 text-data text-text-muted">{text('invNoLines')}</p>
      )}
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {inv.lines.map((line, i) => {
          const conv = convertedText(text, inv, line, base);
          const out = reduced.get(line.id);
          const isGone = out?.isWhole === true;
          // Its count and, in a plan, its discount were agreed on: the drawer leaves them.
          const ofPlan = editable && line.treatment === 'plan';
          const before = { currency: line.total.currency, minor: line.total.minor };
          return (
            <li
              key={line.id}
              data-slot="invoice-line"
              className="flex flex-col gap-2 rounded-control border border-border-default px-4 py-3"
            >
              <div className="flex items-start gap-3">
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <strong
                    className={cn(
                      'text-data font-semibold',
                      isGone && 'text-text-muted line-through',
                    )}
                  >
                    {withTeeth(plans, line)}
                  </strong>
                  <span className="flex flex-wrap items-center gap-x-2 text-caption text-text-muted">
                    {lineMeta(text, inv, line).map((m) => (
                      <span key={m}>{m}</span>
                    ))}
                    {line.priceSource === 'clinic' && (
                      <Badge tone="neutral">{text('invNoBranchPrice')}</Badge>
                    )}
                  </span>
                  {out !== undefined && (
                    <span className="text-caption text-text-muted">
                      {charging(isGone ? 'lineOut' : 'lineLess', out)}
                    </span>
                  )}
                  {conv !== null && <span className="text-caption">{conv}</span>}
                  {line.labCost !== null && (
                    <span className="text-caption text-text-muted">
                      {text('invLabCost', { amount: amountText(text, line.labCost) })}
                    </span>
                  )}
                </div>
                <div className="flex flex-col items-end gap-1 tabular-nums">
                  <b className={cn('text-data', isGone && 'text-text-muted line-through')}>
                    <bdi>{amountText(text, before)}</bdi>
                  </b>
                  {line.discount !== null && (
                    <span className="text-caption text-status-success-fg">
                      {text('invLineDiscount', {
                        amount: amountText(text, line.discount.amount),
                      })}
                    </span>
                  )}
                </div>
                {(editable || labCostAllowed(line)) && (
                  <Menu
                    onAction={(value) => {
                      if (value === 'remove') replace(line.id, null);
                      if (value === 'discount' || value === 'labCost') {
                        setEdit({ lineId: line.id, kind: value });
                      }
                    }}
                  >
                    <MenuTrigger
                      variant="ghost"
                      icon="dots"
                      size="sm"
                      disabled={busy}
                      aria-label={text('invLineMenu', { n: i + 1 })}
                    />
                    <MenuContent title={withTeeth(plans, line)} closeLabel={text('invClose')}>
                      {editable && !ofPlan && (
                        <MenuItem value="discount">{text('invLineDiscountAction')}</MenuItem>
                      )}
                      <MenuItem value="labCost">{text('invLabCostAction')}</MenuItem>
                      {editable && line.treatment === null && (
                        <>
                          <MenuSeparator />
                          <MenuItem value="remove" danger>
                            {text('invRemoveLine')}
                          </MenuItem>
                        </>
                      )}
                    </MenuContent>
                  </Menu>
                )}
              </div>
              {edit?.lineId === line.id && edit.kind === 'discount' && (
                <LineDiscount
                  line={line}
                  busy={busy}
                  onApply={(discount) => {
                    setEdit(null);
                    replace(line.id, { discount: discount ?? null });
                  }}
                  onCancel={() => {
                    setEdit(null);
                  }}
                />
              )}
              {edit?.lineId === line.id && edit.kind === 'labCost' && (
                <LabCost
                  inv={inv}
                  line={line}
                  busy={busy}
                  onApply={(amount) => {
                    setEdit(null);
                    if (inv.state === 'draft') replace(line.id, { labCost: amount });
                    else void editor.labCost(line.id, amount);
                  }}
                  onCancel={() => {
                    setEdit(null);
                  }}
                />
              )}
            </li>
          );
        })}
      </ul>
      {editable && (
        <div className="flex flex-col gap-2">
          {/* Never disabled while an edit is saved: the next service's typing would lose its focus. */}
          <Combobox
            label={text('invAddService')}
            placeholder={text('invAddServiceHint')}
            emptyMessage={text('invAddServiceNone')}
            value={null}
            items={services.map((s) => ({
              value: s.id,
              label: s.name,
              description:
                s.priceSource === 'clinic'
                  ? text('invServiceClinicPrice', { price: price(s) })
                  : price(s),
            }))}
            onValueChange={(id) => {
              if (id !== null) add(id, 'price_list');
            }}
          />
          {frequent.length > 0 && (
            <div className="flex flex-col gap-1">
              <span className="text-caption text-text-muted">
                {text('invFrequent', { doctor: doctorName ?? '' })}
              </span>
              <div
                role="group"
                aria-label={text('invFrequentGroup')}
                className="flex flex-wrap gap-2"
              >
                {frequent.map((s) => (
                  <Button
                    key={s.id}
                    variant="secondary"
                    size="sm"
                    disabled={busy}
                    onClick={() => {
                      add(s.id, 'frequent');
                    }}
                  >
                    {`${s.name} · ${price(s)}`}
                  </Button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

function LineDiscount({
  line,
  busy,
  onApply,
  onCancel,
}: {
  line: InvoiceLine;
  busy: boolean;
  onApply: (discount: InvoiceLineInput['discount']) => void;
  onCancel: () => void;
}) {
  const text = useBillingText();
  const currency = line.unitPrice.currency;
  const [kind, setKind] = useState<'amount' | 'percent'>(line.discount?.kind ?? 'amount');
  const [value, setValue] = useState<number | null>(null);
  const minor = kind === 'amount' ? minorOf(currency, value) : null;
  const pct = kind === 'percent' && value !== null && value > 0 ? value.toFixed(2) : null;
  return (
    <div className="flex flex-wrap items-end gap-3 border-t border-dashed border-border-default pt-2">
      <SegmentedControl
        aria-label={text('invDiscountKind')}
        items={[
          { value: 'amount', label: text('invDiscountAmount') },
          { value: 'percent', label: text('invDiscountPercent') },
        ]}
        value={kind}
        onValueChange={(v) => {
          setKind(v === 'percent' ? 'percent' : 'amount');
        }}
      />
      <NumberInput
        label={text('invLineDiscountAction')}
        unit={kind === 'percent' ? text('invPercentUnit') : text(CURRENCY_SYMBOL[currency])}
        min={0}
        steppers={false}
        value={value}
        onValueChange={setValue}
      />
      <Button
        variant="secondary"
        size="sm"
        disabled={busy || (minor === null && pct === null)}
        onClick={() => {
          onApply(
            minor !== null
              ? { kind: 'amount', value: minor.toString() }
              : pct !== null
                ? { kind: 'percent', value: pct }
                : null,
          );
        }}
      >
        {text('invApply')}
      </Button>
      {line.discount !== null && (
        <Button
          variant="ghost"
          size="sm"
          disabled={busy}
          onClick={() => {
            onApply(null);
          }}
        >
          {text('invRemoveDiscount')}
        </Button>
      )}
      <Button variant="ghost" size="sm" onClick={onCancel}>
        {text('invCancel')}
      </Button>
    </div>
  );
}

function LabCost({
  inv,
  line,
  busy,
  onApply,
  onCancel,
}: {
  inv: Invoice;
  line: InvoiceLine;
  busy: boolean;
  onApply: (amount: string | null) => void;
  onCancel: () => void;
}) {
  const text = useBillingText();
  const [value, setValue] = useState<number | null>(null);
  const minor = minorOf(inv.currency, value);
  return (
    <div className="flex flex-wrap items-end gap-3 border-t border-dashed border-border-default pt-2">
      <NumberInput
        label={text('invLabCostAction')}
        unit={text(CURRENCY_SYMBOL[inv.currency])}
        hint={text('invLabCostHint')}
        min={0}
        steppers={false}
        value={value}
        onValueChange={setValue}
      />
      <Button
        variant="secondary"
        size="sm"
        disabled={busy || minor === null}
        onClick={() => {
          onApply(minor === null ? null : minor.toString());
        }}
      >
        {text('invApply')}
      </Button>
      {line.labCost !== null && (
        <Button
          variant="ghost"
          size="sm"
          disabled={busy}
          onClick={() => {
            onApply(null);
          }}
        >
          {text('invRemoveLabCost')}
        </Button>
      )}
      <Button variant="ghost" size="sm" onClick={onCancel}>
        {text('invCancel')}
      </Button>
    </div>
  );
}
