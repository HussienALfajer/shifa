// The components of A-12 (sheets approved by the owner 2026-12-24, A-12-01) as data for the
// design-system bundle: only JSON crosses from a Design canvas into the bundle's React
// (bundle-entry.tsx), so what opens rows is said by a flag.
import {
  Badge,
  type BadgeTone,
  FigureTile as CodeFigureTile,
  ReportChart as CodeReportChart,
  ReportTable as CodeReportTable,
  type FigureTileProps,
  FigureTiles,
  type ReportChartProps,
  type ReportTableCell,
  type ReportTableProps,
} from '../../src/index.ts';

const nothing = () => undefined;
const opening = (opens: boolean | undefined) => (opens === true ? { onOpen: nothing } : {});

type TileData = Omit<FigureTileProps, 'onOpen' | 'value' | 'className'> & {
  value: string;
  opens?: boolean;
};

/** Tiles side by side. */
export function FigureTile({ tiles }: { tiles: TileData[] }) {
  return (
    <FigureTiles>
      {tiles.map(({ opens, ...tile }) => (
        <CodeFigureTile key={tile.label} {...tile} {...opening(opens)} />
      ))}
    </FigureTiles>
  );
}

export function ReportChart(props: Omit<ReportChartProps, 'onOpen' | 'className'>) {
  return <CodeReportChart {...props} onOpen={nothing} />;
}

type CellData = Pick<ReportTableCell, 'text' | 'sub' | 'tone'> & { opens?: boolean };
const cellsOf = (cells: CellData[]) =>
  cells.map(({ opens, ...cell }) => ({ ...cell, ...opening(opens) }));

export function ReportTable({
  rows,
  total,
  ...rest
}: Omit<ReportTableProps, 'rows' | 'total' | 'className'> & {
  rows: {
    label: string;
    sub?: string;
    badge?: { label: string; tone: BadgeTone };
    cells: CellData[];
  }[];
  total?: { label: string; cells: CellData[] };
}) {
  return (
    <CodeReportTable
      {...rest}
      rows={rows.map(({ badge, ...row }) => ({
        ...row,
        key: row.label,
        ...(badge === undefined ? {} : { badge: <Badge tone={badge.tone}>{badge.label}</Badge> }),
        cells: cellsOf(row.cells),
      }))}
      {...(total === undefined ? {} : { total: { ...total, cells: cellsOf(total.cells) } })}
    />
  );
}
