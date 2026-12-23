// The ranges by age band (slice A-07-15; `A07ClinicalSettings`): a vital a row, a band a column
// (stacked with the band's name on a narrow screen), each cell its two bounds, where they come from
// («افتراضي شفاء 2026.1», «قيمة العيادة · …»), why they are refused and «استعد الافتراضي» for the
// clinic's own. A band nobody ranged yet is empty and takes the clinic's values; BMI under 18 has no
// fields at all.
import { VITAL_RULES, type VitalBand } from '@shifa/clinical-templates/vitals';
import { DEFAULT_TIME_ZONE } from '@shifa/contracts';
import { Button, cn, DecimalField } from '@shifa/ui';
import { dateOn } from '../text.ts';
import { plain } from '../vitals/model.ts';
import type { ClinicalRange, ClinicalSettings, RangedVital } from './data.ts';
import {
  BANDS,
  type CellDraft,
  cellKey,
  cellOf,
  platformRange,
  restoredRange,
  type SetupDraft,
} from './draft.ts';
import { bandWord, RANGED_WORD, type SetupText, unitOf, useSetupText } from './text.ts';

/** The element that holds a cell's boxes, for the save bar's way to the first refused one. */
export const cellId = (key: string) => `clinical-setup-${key.replace(':', '-')}`;

interface TableProps {
  read: ClinicalSettings;
  draft: SetupDraft;
  readOnly: boolean;
  /** Undefined: the cell as it was read. */
  onCell: (vital: RangedVital, band: VitalBand, cell: CellDraft | undefined) => void;
}

/** Where the saved range comes from. */
function sourceOf(text: SetupText, range: ClinicalRange, { platform }: ClinicalSettings): string {
  if (range.source === 'clinic') {
    const date = range.setOn === null ? '' : dateOn(range.setOn, DEFAULT_TIME_ZONE);
    return range.setByName === null
      ? text('sourceClinicNoName', { date })
      : text('sourceClinic', { name: range.setByName, date });
  }
  if (range.source === 'pending_review')
    return text(platform.hidden && range.band === 'adult' ? 'sourceHidden' : 'sourcePending');
  const next =
    platform.newVersion === null
      ? null
      : platformRange(platform.newVersion, range.vital, range.band);
  if (next !== null && (next.low !== range.low || next.high !== range.high))
    return text('sourcePlatformNew', {
      version: platform.version,
      low: plain(next.low),
      high: plain(next.high),
    });
  return text('sourcePlatform', { version: platform.version });
}

/** «الأدنى» and «الأعلى» over the two boxes, which read left to right in Arabic too. */
function Sides({ className }: { className?: string }) {
  const text = useSetupText();
  return (
    <span
      dir="ltr"
      aria-hidden="true"
      className={cn('flex gap-2 text-caption leading-body font-regular text-text-muted', className)}
    >
      <bdi className="min-w-0 flex-1">{text('low')}</bdi>
      <span className="invisible">–</span>
      <bdi className="min-w-0 flex-1">{text('high')}</bdi>
    </span>
  );
}

function Cell({ range, read, draft, readOnly, onCell }: TableProps & { range: ClinicalRange }) {
  const text = useSetupText();
  const { vital, band } = range;
  const names = { vital: text(RANGED_WORD[vital]), band: bandWord(text, band) };
  const cell = cellOf(range, draft);
  const own = range.source === 'clinic';
  // What restoring brings back, when this page's code knows the version.
  const behind = cell.restored ? restoredRange(read, vital, band) : null;
  const shown = cell.restored ? { low: behind?.low ?? '', high: behind?.high ?? '' } : cell;
  const rules = VITAL_RULES[vital];
  const problem =
    cell.problem === 'crossed' ? text('crossed') : cell.problem === 'one' ? text('oneBound') : null;
  // Both boxes of a crossed range are marked; of a lone bound, the empty one.
  const wrong = (side: 'low' | 'high') =>
    cell.problem === 'crossed' || (cell.problem === 'one' && cell[side] === '');
  const field = (side: 'low' | 'high') => (
    <DecimalField
      size="sm"
      className="min-w-0 flex-1"
      aria-label={text(side === 'low' ? 'lowOf' : 'highOf', names)}
      value={shown[side]}
      scale={rules.scale}
      min={rules.min}
      max={rules.max}
      disabled={readOnly || cell.restored}
      {...(problem !== null && wrong(side)
        ? { error: <span className="sr-only">{problem}</span> }
        : {})}
      onValueChange={(typed) => {
        onCell(vital, band, { low: cell.low, high: cell.high, restored: false, [side]: typed });
      }}
    />
  );
  const source = cell.restored
    ? text(behind === null ? 'sourceRestoredNone' : 'sourceRestored')
    : cell.changed
      ? text('sourceChanged')
      : sourceOf(text, range, read);
  return (
    <>
      <Sides className="lg:hidden" />
      {/* Left to right like the range itself: the lower bound first in Arabic too. */}
      <div dir="ltr" className="flex items-start gap-2">
        {field('low')}
        <span aria-hidden="true" className="pt-2 text-text-muted">
          –
        </span>
        {field('high')}
      </div>
      <span
        className={cn(
          'text-caption leading-body text-text-muted',
          cell.changed && 'font-medium text-text-default',
        )}
      >
        {source}
      </span>
      {problem !== null && (
        <span role="alert" className="text-caption leading-body text-status-danger-fg">
          {problem}
        </span>
      )}
      {own && !readOnly && (
        <Button
          variant="ghost"
          size="sm"
          className="self-start"
          aria-label={text(cell.restored ? 'undoRestoreOf' : 'restoreOf', names)}
          onClick={() => {
            onCell(
              vital,
              band,
              cell.restored
                ? undefined
                : { low: range.low ?? '', high: range.high ?? '', restored: true },
            );
          }}
        >
          {text(cell.restored ? 'undoRestore' : 'restore')}
        </Button>
      )}
    </>
  );
}

export function RangesTable(props: TableProps) {
  const text = useSetupText();
  const vitals = [...new Set(props.read.ranges.map((r) => r.vital))];
  return (
    <div role="group" aria-label={text('rangesTable')} className="flex flex-col">
      {/* Each cell says its vital and band itself, so the head is only drawn. */}
      <div
        aria-hidden="true"
        className="hidden grid-cols-4 gap-4 border-b border-border-default pb-2 text-caption leading-body font-semibold text-text-muted lg:grid"
      >
        <span>{text('vital')}</span>
        {BANDS.map((band) => (
          <span key={band} className="flex min-w-0 flex-col gap-1">
            {bandWord(text, band)}
            <Sides />
          </span>
        ))}
      </div>
      {vitals.map((vital) => (
        <div
          key={vital}
          data-testid={`range-row-${vital}`}
          className="grid grid-cols-1 gap-4 border-b border-border-default py-3 last:border-b-0 sm:grid-cols-2 lg:grid-cols-4"
        >
          <div className="flex flex-wrap items-baseline gap-x-2 text-data leading-body sm:col-span-2 lg:col-span-1 lg:flex-col">
            <b className="font-semibold">{text(RANGED_WORD[vital])}</b>
            <bdi dir="ltr" className="text-caption text-text-muted">
              {unitOf(vital)}
            </bdi>
          </div>
          {props.read.ranges
            .filter((range) => range.vital === vital)
            .map((range) => {
              const band = bandWord(text, range.band);
              return (
                <div
                  key={range.band}
                  role="group"
                  aria-label={`${text(RANGED_WORD[vital])}، ${band}`}
                  id={cellId(cellKey(vital, range.band))}
                  data-testid={`range-${cellKey(vital, range.band)}`}
                  className="flex min-w-0 scroll-mt-20 flex-col gap-1"
                >
                  <span
                    aria-hidden="true"
                    className="text-caption leading-body text-text-muted lg:hidden"
                  >
                    {band}
                  </span>
                  {range.source === 'not_classified' ? (
                    <span className="text-caption leading-body text-text-muted">
                      {text('sourceNone')}
                    </span>
                  ) : (
                    <Cell {...props} range={range} />
                  )}
                </div>
              );
            })}
        </div>
      ))}
    </div>
  );
}
