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
import { moveAmount, moveFigure, moveKind } from './drawer-view.ts';
import { PhotoLater, PhotoViewer } from './photo-dialogs.tsx';

const CELL = 'border-b border-border-default px-2 py-2 text-start align-top md:px-3';

/** «قُبض 1,500.00 ل.س»: on a phone the line may break after the verb, never before the currency. */
function Amount({ move }: { move: SessionMovement }) {
  const text = useBillingText();
  const words = moveAmount(text, move);
  const figure = moveFigure(text, move);
  const at = figure === null ? -1 : words.indexOf(figure);
  if (figure === null || at < 0) return <bdi>{words}</bdi>;
  return (
    <bdi>
      {words.slice(0, at)}
      <span className="whitespace-nowrap">{figure}</span>
      {words.slice(at + figure.length)}
    </bdi>
  );
}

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
                  <th className={`${CELL} hidden md:table-cell`}>{text('drawerColRef')}</th>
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
                        {/* Four columns are wider than a phone: the number goes under its movement. */}
                        {m.ref !== null && (
                          <span className="w-full text-caption text-text-muted tabular-nums md:hidden">
                            <bdi>{m.ref}</bdi>
                          </span>
                        )}
                      </div>
                    </td>
                    <td className={`${CELL} hidden whitespace-nowrap tabular-nums md:table-cell`}>
                      <bdi>{m.ref ?? '—'}</bdi>
                    </td>
                    <td className={`${CELL} tabular-nums`}>
                      <Amount move={m} />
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
