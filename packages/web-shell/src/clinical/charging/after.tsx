// What became of the money of a treatment, under its row on the tooth (slice B-02-08; the approved
// drawings `today*`): added, covered by an agreement, free, waiting for a decision, or kept on this
// device; and what an undo did not take back.
import type { ToothHeld } from '@shifa/dental-chart';
import { Callout } from '@shifa/ui';
import { minorOf, SUM_ORDER, usePlanWords } from '../plans/place.ts';
import type { Charged, TeethView } from '../teeth/teeth-view.ts';
import { nameOf, useDentalText } from '../teeth/text.ts';
import { useVisitMoney } from './visit-money.tsx';
import { both, type ChargingText, useChargingText } from './words.ts';

type Charge = Charged['charges'][number];
export type Said = { readonly waits: true } | Charged | null;

/** What it did to the teeth beside it (a decay that came back with an undo) is not what was charged. */
function isOf(
  { id, values: { groupId } }: Pick<ToothHeld, 'id' | 'values'>,
  { recordId }: Charged,
  { mouth }: TeethView,
): boolean {
  if (id === recordId) return true;
  // Each unit of a bridge says it.
  const said = mouth?.records.find((r) => r.id === recordId);
  return groupId !== null && said?.values.groupId === groupId;
}

/** What was last said of the money of a record on this page: of work that was taken back, nothing. */
export function saidOf(
  record: Pick<ToothHeld, 'id' | 'events' | 'values'>,
  view: TeethView,
  isAway: boolean,
): Said {
  const undone = new Set<string>();
  for (const event of record.events.toReversed()) {
    if (event.kind === 'undone') undone.add(event.undoes);
    else if (undone.has(event.id)) continue;
    if (view.works.has(event.commandId)) return isAway ? { waits: true } : null;
    const charged = view.charged.get(event.commandId);
    if (charged) return isOf(record, charged, view) ? charged : null;
  }
  return null;
}

/** «108 دولار و350 ل.ت»; empty: no price is shown, or none was added. */
function amountsOf(charges: readonly Charge[], money: ReturnType<typeof usePlanWords>['money']) {
  const each = SUM_ORDER.flatMap((currency) => {
    const here = charges.flatMap((c) => (c.amount?.currency === currency ? [c.amount] : []));
    if (here.length === 0) return [];
    const sum = here.reduce((n, m) => n + BigInt(m.minor), 0n);
    return [money(minorOf(currency, sum))];
  });
  return both(each);
}

function Told({
  charged: { kind, charges },
  name,
  text,
}: {
  charged: Charged;
  name: string;
  text: ChargingText;
}) {
  const { money } = usePlanWords();
  const { invoices } = useVisitMoney();
  const are = (how: Charge['how']) => charges.filter((c) => c.how === how);
  const added = are('added');
  const waits = are('waits_for_review');
  // It is on an issued invoice, and the teeth say something else now.
  if (waits.some((c) => c.lineId !== null))
    return (
      <Callout tone="warning" title={text(kind === 'undo' ? 'undoneAlone' : 'changedAlone')}>
        {text('undoneIssued', { what: name })}
      </Callout>
    );
  const takesBack = kind === 'undo' || kind === 'remove' || kind === 'mark_wrong';
  if (added.length === 0 && are('line_removed').length > 0)
    return <Callout tone="info">{text('lineRemoved')}</Callout>;
  if (takesBack)
    return are('in_agreement').length > 0 ? (
      <Callout tone="info">{text('undoneAgreed')}</Callout>
    ) : null;
  if (are('waits_for_price').length > 0)
    return <Callout tone="warning">{text('waitsPrice')}</Callout>;
  if (waits.length > 0) return <Callout tone="warning">{text('waitsReview')}</Callout>;
  if (added.length > 0) {
    const amount = amountsOf(added, money);
    const issued = added.some((c) => {
      const state = c.invoiceId === null ? undefined : invoices.get(c.invoiceId)?.state;
      return state !== undefined && state !== 'draft';
    });
    const words =
      amount === '' ? text('added') : text(issued ? 'addedThenIssued' : 'addedAmount', { amount });
    return (
      <Callout tone="success">
        {are('in_agreement').length > 0 ? `${words} ${text('restAgreed')}` : words}
      </Callout>
    );
  }
  if (are('in_agreement').length > 0) return <Callout tone="success">{text('allAgreed')}</Callout>;
  return are('free').length > 0 ? <Callout tone="success">{text('freeDone')}</Callout> : null;
}

export function AfterDone({
  record,
  view,
  online,
}: {
  record: ToothHeld;
  view: TeethView;
  online: boolean;
}) {
  const text = useChargingText();
  const teeth = useDentalText();
  const said = saidOf(record, view, !online || view.state.kind === 'waiting');
  if (said === null) return null;
  return (
    <div role="status">
      {'waits' in said ? (
        <Callout tone="warning">{text('keptHere')}</Callout>
      ) : (
        <Told charged={said} name={nameOf(teeth, record.values)} text={text} />
      )}
    </div>
  );
}

/** What was taken off the teeth and is still on an issued invoice: its row is gone with it. */
export function LeftOnInvoice({ view }: { view: TeethView }) {
  const text = useChargingText();
  const standing = new Set(
    view.mouth?.records.filter((r) => r.ended === null).map((r) => r.id) ?? [],
  );
  const last = [...view.charged.values()].at(-1);
  if (last === undefined || standing.has(last.recordId)) return null;
  if (!last.charges.some((c) => c.how === 'waits_for_review' && c.lineId !== null)) return null;
  return (
    <Callout tone="warning" title={text(last.kind === 'undo' ? 'undoneAlone' : 'changedAlone')}>
      {text('undoneIssued', { what: text('thisWork') })}
    </Callout>
  );
}
