// «الحركات» of a session (slice A-06-12; drawing `A06Drawer`; OD-197): everything that went into or
// out of the drawer, newest first (the API sends them oldest first), one row per movement and
// currency; sale and refund amounts read «يظهر بعد العدّ» until the count. A plain table: a short
// list with no sort or selection.
import { Card } from '@shifa/ui';
import { timeIn } from '../format.ts';
import { useBillingText } from '../text.ts';
import type { SessionMovement } from './drawer-data.ts';
import { moveAmount, moveKind } from './drawer-view.ts';

// The API's ref is a receipt or invoice number, but a sale may carry the receipt's id: a raw id
// means nothing at the counter, so it reads «—» until the API sends the number.
const RAW_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function shownRef(ref: string | null | undefined): string {
  return ref === null || ref === undefined || RAW_ID.test(ref) ? '—' : ref;
}

const CELL = 'border-b border-border-default px-3 py-2 text-start align-top';

export function Moves({
  moves,
  blind,
  zone,
  categories,
}: {
  moves: readonly SessionMovement[];
  blind: boolean;
  zone: string;
  categories: readonly { id: string; label: string }[];
}) {
  const text = useBillingText();
  const names = new Map(categories.map((c) => [c.id, c.label]));
  const rows = [...moves].reverse();
  return (
    <section aria-labelledby="drawer-moves">
      <Card>
        <div className="flex flex-col gap-3 p-5">
          <div className="flex flex-col gap-1">
            <h2 id="drawer-moves" className="m-0 text-heading-sm font-semibold">
              {text('drawerMoves')}
            </h2>
            <p className="m-0 text-data text-text-muted">
              {text(blind ? 'drawerMovesSubBlind' : 'drawerMovesSub')}
            </p>
          </div>
          {rows.length === 0 ? (
            <p className="m-0 text-data text-text-muted">{text('drawerMovesNone')}</p>
          ) : (
            <table
              data-slot="drawer-moves"
              aria-label={text('drawerMovesTable')}
              className="w-full border-collapse text-data"
            >
              <thead>
                <tr className="text-caption text-text-muted">
                  <th className={CELL}>{text('drawerColAt')}</th>
                  <th className={CELL}>{text('drawerColKind')}</th>
                  <th className={CELL}>{text('drawerColRef')}</th>
                  <th className={CELL}>{text('drawerColAmount')}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((m) => (
                  <tr key={m.id}>
                    <td className={`${CELL} tabular-nums`}>{timeIn(m.at, zone)}</td>
                    <td className={CELL}>{moveKind(text, m, names)}</td>
                    <td className={`${CELL} tabular-nums`}>
                      <bdi>{shownRef(m.ref)}</bdi>
                    </td>
                    <td className={`${CELL} tabular-nums`}>
                      <bdi>{moveAmount(text, m)}</bdi>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </Card>
    </section>
  );
}
