// An export as its page shows it (screen contract A-12, `ExportJob`).
import {
  type ClinicExportAction,
  type ClinicExportPart,
  type ClinicExportPerson,
  type ExportJob,
} from '@shifa/contracts';
import { exportsAhead, type Tx } from '@shifa/db';
import { damascusDay } from '../usage/index.ts';
import {
  type ExportRow,
  type PartRow,
  partsOf,
  people,
  restartable,
  stateNow,
} from './export-store.ts';

/** `shifa-export-2026-12-03.zip.001`: the day it was asked for. */
export const partName = (row: ExportRow, n: number): string =>
  `shifa-export-${damascusDay(row.startedAt)}.zip.${String(n).padStart(3, '0')}`;

function allowed(row: ExportRow, mine: boolean, now: Date): ClinicExportAction[] {
  const state = stateNow(row, now);
  if (state === 'waiting' || state === 'running') return ['cancel'];
  if (state === 'stopped')
    return mine && restartable(row, now) ? ['restart', 'delete'] : ['delete'];
  if (state === 'ready') return mine ? ['download', 'delete'] : ['delete'];
  return [];
}

function partView(row: ExportRow, part: PartRow): ClinicExportPart[] {
  const { n, bytes, sha256, downloadedAt } = part;
  if (bytes === null || sha256 === null) return [];
  return [
    {
      n,
      name: partName(row, n),
      bytes,
      sha256,
      downloadedAt: downloadedAt?.toISOString() ?? null,
    },
  ];
}

type Names = Awaited<ReturnType<typeof people>>;
const personOf = (names: Names, userId: string): ClinicExportPerson =>
  names.get(userId) ?? { memberId: null, name: '' };

export interface Viewer {
  readonly userId: string;
  readonly now: Date;
}

async function viewOf(
  tx: Tx,
  row: ExportRow,
  { names, parts, viewer }: { names: Names; parts: readonly PartRow[]; viewer: Viewer },
): Promise<ExportJob> {
  const { id, queuedAt } = row;
  const state = stateNow(row, viewer.now);
  const live = state === 'waiting' || state === 'running';
  const mine = row.startedBy === viewer.userId;
  // Over by the clock, though the clean-up has not said so yet.
  const over = state === 'expired' ? row.expiresAt : null;
  return {
    id,
    state,
    startedBy: personOf(names, row.startedBy),
    startedAt: row.startedAt.toISOString(),
    withFiles: row.withFiles,
    clinical: row.clinical,
    place: state === 'waiting' ? await exportsAhead(tx, { id, queuedAt, now: viewer.now }) : null,
    step: state === 'running' ? row.step : null,
    done: live ? row.done : 0,
    total: live ? row.total : 0,
    progressPct: row.progressPct,
    parts: row.readyAt === null ? [] : parts.flatMap((part) => partView(row, part)),
    readyAt: row.readyAt?.toISOString() ?? null,
    expiresAt: row.expiresAt?.toISOString() ?? null,
    endedAt: (row.endedAt ?? over)?.toISOString() ?? null,
    endedBy: row.endedBy === null ? null : personOf(names, row.endedBy),
    mine,
    allowed: allowed(row, mine, viewer.now),
  };
}

export async function viewsOf(
  tx: Tx,
  rows: readonly ExportRow[],
  viewer: Viewer,
): Promise<ExportJob[]> {
  const names = await people(
    tx,
    rows.flatMap((r) => [r.startedBy, r.endedBy]),
  );
  const parts = await partsOf(
    tx,
    rows.map((r) => r.id),
  );
  const views: ExportJob[] = [];
  for (const row of rows) {
    const own = parts.filter((p) => p.exportId === row.id);
    views.push(await viewOf(tx, row, { names, parts: own, viewer }));
  }
  return views;
}

export async function viewOne(tx: Tx, row: ExportRow, viewer: Viewer): Promise<ExportJob> {
  const [view] = await viewsOf(tx, [row], viewer);
  if (!view) throw new Error('an export without a view');
  return view;
}
