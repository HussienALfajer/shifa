// A report's figures (slice A-12-05; drawing `A12Report`; spec A-12 criteria 3, 4, 5): each with its
// change and what it was, and its amounts in their own currencies when they are more than one; a
// figure that has rows opens them. The doctors' paid shares stand beside them, in no total.
import type { ReportingKey } from '@shifa/i18n';
import { FigureTile, FigureTiles } from '@shifa/ui';
import {
  cellText,
  changeOf,
  isNothing,
  moneyText,
  ownText,
  type Report,
  wasText,
} from '../format.ts';
import { useWords } from '../frame.tsx';
import { labelOf, type ReportKey } from '../text.ts';

/** Opens the rows behind `rowsKey` under a name. */
export type OpenRows = (rowsKey: string, title: string) => void;

/** A tile's own name and note, where they say more than its column's. */
const TILES: Partial<
  Record<
    ReportKey,
    Record<string, { label?: ReportingKey; values?: Record<string, string>; note?: ReportingKey }>
  >
> = {
  receivables: {
    total: { label: 'totalTile', note: 'totalNote' },
    d91_more: { label: 'agesOld', values: { from: '90' } },
    credit: { label: 'credit', note: 'creditNote' },
  },
  appointments: {
    booked: { label: 'bookedTile' },
    walkIns: { note: 'walkInsNote' },
  },
  new_patients: { returning: { note: 'returningNote' } },
  follow_ups: { unbooked: { note: 'unbookedNote' } },
};

/** Shown elsewhere on the page: the ages in their chart, the money received in its own card. */
const ELSEWHERE: Partial<Record<ReportKey, readonly string[]>> = {
  receivables: ['d0_30', 'd31_60', 'd61_90'],
  revenue: ['received'],
};

export function Tiles({ report, onOpen }: { report: Report; onOpen: OpenRows }) {
  const words = useWords();
  const { text } = words;
  const { key, figures, doctorPayouts } = report;
  const shown = figures.filter((f) => ELSEWHERE[key]?.includes(f.key) !== true);
  if (shown.length === 0) return null;
  const tiles = (
    <FigureTiles>
      {shown.map((figure) => {
        const own = TILES[key]?.[figure.key];
        const label = own?.label ? text(own.label, own.values) : labelOf(text, figure.key);
        const { rowsKey } = figure;
        return (
          <FigureTile
            key={figure.key}
            label={label}
            value={cellText(words, figure.value)}
            change={changeOf(text, figure)}
            captions={[
              ...wasText(words, figure),
              ...ownText(words, figure),
              ...(own?.note ? [text(own.note)] : []),
            ]}
            onOpen={
              rowsKey === null || isNothing(figure.value)
                ? undefined
                : () => {
                    onOpen(rowsKey, label);
                  }
            }
          />
        );
      })}
      {doctorPayouts !== null && key === 'expenses' && (
        <FigureTile
          label={text('doctorPayouts')}
          value={moneyText(words, doctorPayouts)}
          captions={[text('doctorPayoutsNote')]}
        />
      )}
    </FigureTiles>
  );
  if (doctorPayouts === null || key === 'expenses' || isNothing({ money: doctorPayouts }))
    return tiles;
  return (
    <div className="flex flex-col gap-3">
      {tiles}
      <p className="m-0 text-caption leading-body text-text-muted tabular-nums">
        {text('doctorPayoutsBeside', { amount: moneyText(words, doctorPayouts) })}
      </p>
    </div>
  );
}
