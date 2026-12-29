// ChartLegend (slice B-01-04), as drawn under the mouth on the approved dental chart
// (design/screens/dental-chart, 2026-12-28): what the marks and signs on this mouth mean, each beside
// its word. It lists only what is on the mouth now.
import { cn } from '../lib/cn.ts';
import { useDirection } from '../providers/direction-provider.tsx';
import { ChartMark, type ChartMarkTone, ToothSign, type ToothSignName } from './chart-mark.tsx';

export type ChartLegendItem = { label: string } & (
  | { mark: ChartMarkTone; sign?: undefined }
  | { sign: ToothSignName; mark?: undefined }
);

export interface ChartLegendProps {
  items: readonly ChartLegendItem[];
  /** «معنى العلامات» by default. */
  'aria-label'?: string | undefined;
  className?: string | undefined;
}

const NAME = { rtl: 'معنى العلامات', ltr: 'What the marks mean' };

export function ChartLegend({ items, 'aria-label': label, className }: ChartLegendProps) {
  const dir = useDirection();
  if (items.length === 0) return null;
  return (
    <ul
      data-slot="chart-legend"
      aria-label={label ?? NAME[dir]}
      className={cn(
        'm-0 flex list-none flex-wrap items-center gap-x-4 gap-y-2 p-0 font-ui text-200 leading-heading text-text-muted',
        className,
      )}
    >
      {items.map(({ label: word, mark, sign }) => (
        <li key={mark ?? sign} className="flex min-w-0 items-center gap-1">
          {/* As on the mouth, whose sheet is light in both themes. */}
          <span data-theme="light" className="rounded-input dark:bg-clinical-sheet-bg dark:p-0.5">
            {mark === undefined ? <ToothSign sign={sign} /> : <ChartMark tone={mark} />}
          </span>
          <span className="min-w-0">{word}</span>
        </li>
      ))}
    </ul>
  );
}
