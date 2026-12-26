// A card per currency (slice A-06-12; drawing `A06Drawer`; gap 30; OD-197): blind before the
// count, the result after it, never netted across currencies (criterion 24). Shared by «صندوقي»,
// the count's result and «الصناديق»'s approval.
import { Badge, Callout } from '@shifa/ui';
import { useBillingText } from '../text.ts';
import type { SessionCurrency } from './drawer-data.ts';
import { cardOf } from './drawer-view.ts';

/** Says once that cash the sync brought after the count is not in the result below it. */
export function LateNote({
  list,
  words,
}: {
  list: readonly SessionCurrency[];
  words: 'lateNoteApprove' | 'lateNoteAwaiting' | 'lateNoteClosed';
}) {
  const text = useBillingText();
  if (!list.some((c) => c.late !== undefined)) return null;
  return (
    <Callout tone="info" data-kind="late" title={text('lateNoteTitle')}>
      {text(words)}
    </Callout>
  );
}

export function CurrencyCards({
  list,
  inDialog = false,
}: {
  list: readonly SessionCurrency[];
  /** Two a row: three leave no room for an amount in a dialog's width. */
  inDialog?: boolean;
}) {
  const text = useBillingText();
  return (
    <div className={inDialog ? 'grid gap-4 md:grid-cols-2' : 'grid gap-4 md:grid-cols-3'}>
      {list.map((c) => {
        const card = cardOf(text, c);
        return (
          <section
            key={card.currency}
            data-slot="drawer-card"
            aria-label={card.name}
            className="flex flex-col gap-2 rounded-card border border-border-default bg-bg-surface p-4"
          >
            <div className="flex items-center gap-2">
              <h3 className="m-0 flex-1 text-data font-semibold">{card.name}</h3>
              {card.badge !== null && <Badge tone={card.badge.tone}>{card.badge.label}</Badge>}
            </div>
            <span className="text-heading-sm font-semibold tabular-nums">
              <bdi>{card.big}</bdi>
            </span>
            <dl className="m-0 grid grid-cols-2 gap-x-3 gap-y-1 text-data">
              {card.rows.map((r) => (
                <div key={r.label} className="contents">
                  <dt className="text-text-muted">{r.label}</dt>
                  <dd className="m-0 text-end tabular-nums">
                    <bdi>{r.value}</bdi>
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        );
      })}
    </div>
  );
}
