// «الحركات» of a session (slice A-06-12; drawing `A06Drawer`; OD-197): everything that went into or
// out of the drawer, newest first (the API sends them oldest first), one row per movement and
// currency; sale and refund amounts read «يظهر بعد العدّ» until the count. A plain table: a short
// list with no sort or selection. An expense's line opens the photo of its paper, or takes one
// while the drawer is not closed (A-07-14; drawing `A07Extras`).
import { Button, Card } from '@shifa/ui';
import { useState } from 'react';
import { timeIn } from '../format.ts';
import { useBillingText } from '../text.ts';
import type { SessionMovement } from './drawer-data.ts';
import { moveAmount, moveKind } from './drawer-view.ts';
import { PhotoLater, PhotoViewer } from './photo-dialogs.tsx';

// The API's ref is a receipt or invoice number, but a sale may carry the receipt's id: a raw id
// means nothing at the counter, so it reads «—» until the API sends the number.
const RAW_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function shownRef(ref: string | null | undefined): string {
  return ref === null || ref === undefined || RAW_ID.test(ref) ? '—' : ref;
}

const CELL = 'border-b border-border-default px-3 py-2 text-start align-top';

function PhotoButton({
  move,
  line,
  closed,
  offline,
  onChanged,
}: {
  move: SessionMovement;
  line: string;
  closed: boolean;
  offline: boolean;
  onChanged: () => void;
}) {
  const text = useBillingText();
  const [open, setOpen] = useState(false);
  const has = move.photo !== null;
  const close = () => {
    setOpen(false);
  };
  if (move.kind !== 'expense' || (!has && closed)) return null;
  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        startIcon={has ? 'file-text' : 'plus'}
        disabled={offline}
        onClick={() => {
          setOpen(true);
        }}
      >
        {text(has ? 'expensePhotoOpen' : 'expensePhotoAttach')}
      </Button>
      {open &&
        (has ? (
          <PhotoViewer move={move} onClose={close} />
        ) : (
          <PhotoLater
            move={move}
            line={line}
            onSaved={() => {
              close();
              onChanged();
            }}
            onClose={close}
          />
        ))}
    </>
  );
}

export function Moves({
  moves,
  blind,
  closed,
  offline,
  zone,
  categories,
  onChanged,
}: {
  moves: readonly SessionMovement[];
  blind: boolean;
  /** The session is closed: its expenses take no photo. */
  closed: boolean;
  offline: boolean;
  zone: string;
  categories: readonly { id: string; label: string }[];
  onChanged: () => void;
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
                    <td className={CELL}>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        {moveKind(text, m, names)}
                        <PhotoButton
                          move={m}
                          line={`${moveKind(text, m, names)} · ${moveAmount(text, m)}`}
                          closed={closed}
                          offline={offline}
                          onChanged={onChanged}
                        />
                      </div>
                    </td>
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
