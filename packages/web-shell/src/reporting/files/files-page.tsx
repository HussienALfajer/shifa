// «ملفاتي» at `/reports/files` (slice A-12-05; drawing `A12Files`, approved 2026-12-24; spec A-12
// criteria 27, 30, 51): the reader's own files of the last day or two, with what became of each. A
// file that failed or was deleted is asked for again as it was; a PDF that is late or failed is
// printed from here.
import { DEFAULT_TIME_ZONE, REPORT_FILE_LIMITS } from '@shifa/contracts';
import { Badge, type BadgeTone, Button, Callout, Card, EmptyState } from '@shifa/ui';
import { useQueryClient } from '@tanstack/react-query';
import { Navigate, useNavigate } from '@tanstack/react-router';
import { useRef, useState } from 'react';
import { useOnline } from '../../appointments/book/use-booking.ts';
import { dayIn, timeIn } from '../../billing/format.ts';
import { CURRENCY_NAME } from '../../billing/text.ts';
import { useSameMember } from '../../clinical/same-member.ts';
import { useShell } from '../../providers.tsx';
import { addDays, todayIn } from '../../scheduling/format.ts';
import { OF_MONEY, queryAgain } from '../filters.ts';
import { bytesText, countText, dayText, type Report } from '../format.ts';
import {
  Failed,
  Loading,
  Offline,
  ReportsFrame,
  type ReportsPlace,
  ReportsPlaceGate,
  Room,
  useWords,
} from '../frame.tsx';
import { useReportPrint } from '../report/print.ts';
import { REPORT_WORDS, type ReportingText, useReportingText } from '../text.ts';
import {
  type AskProblem,
  askForFile,
  fileName,
  filesKey,
  type ReportFile,
  readFile,
  StorageDown,
  saveBlob,
  useReportFiles,
} from './data.ts';

/** A PDF still being made after this long is late: the browser prints it meanwhile. */
const LATE_MS = 60_000;
const ZONE = DEFAULT_TIME_ZONE;

export function ReportFilesPage() {
  return (
    <ReportsPlaceGate>
      {(place) =>
        place.access.export ? <Files place={place} /> : <Navigate to="/reports" replace />
      }
    </ReportsPlaceGate>
  );
}

const STATE = {
  preparing: { tone: 'info', word: 'filePreparing' },
  ready: { tone: 'success', word: 'fileReady' },
  failed: { tone: 'danger', word: 'fileFailed' },
  expired: { tone: 'neutral', word: 'fileExpired' },
} as const satisfies Record<ReportFile['state'], { tone: BadgeTone; word: string }>;

/** «اليوم», «غدًا», «أمس», or the date. */
function dayWord(text: ReportingText, day: string): string {
  const today = todayIn(ZONE);
  if (day === today) return text('fileToday');
  if (day === addDays(today, 1)) return text('fileTomorrow');
  return day === addDays(today, -1) ? text('fileYesterday') : dayText(day);
}

/** What the file holds: its kind, period, branches, doctors and currency. */
function useHolds(file: ReportFile, place: ReportsPlace): string {
  const { text, money } = useWords();
  const { filters, reportKey, format } = file;
  const { from, to, branchIds, memberIds, currency } = filters;
  const count = branchIds.length;
  const named = count === 1 ? place.branches.find((b) => b.id === branchIds[0])?.name : undefined;
  return [
    text(format === 'pdf' ? 'exportPdf' : 'exportXlsx'),
    from === null || to === null
      ? text('fileNow')
      : text('rowsRange', { from: dayText(from), to: dayText(to) }),
    ...(place.branches.length < 2
      ? []
      : [
          named ??
            (count >= place.branches.length
              ? text('fileBranches', { count: 0 })
              : text('fileBranches', { count, n: countText(count) })),
        ]),
    ...(memberIds.length === 0
      ? []
      : [text('fileDoctors', { count: memberIds.length, n: countText(memberIds.length) })]),
    ...(OF_MONEY.has(reportKey) ? [money(CURRENCY_NAME[currency])] : []),
  ].join(' · ');
}

function happened(text: ReportingText, { state, createdAt, rows, bytes, expiresAt }: ReportFile) {
  const at =
    expiresAt === null
      ? null
      : { day: dayWord(text, dayIn(expiresAt, ZONE)), time: timeIn(expiresAt, ZONE) };
  return [
    text('fileAsked', {
      time: `${dayWord(text, dayIn(createdAt, ZONE))} ${timeIn(createdAt, ZONE)}`,
    }),
    ...(rows > 0 ? [text('rowsCount', { count: rows, n: countText(rows) })] : []),
    ...(state === 'ready' && bytes !== null ? [bytesText(text, bytes)] : []),
    ...(state === 'ready' && at ? [text('fileDeletes', at)] : []),
    ...(state === 'expired' && at ? [text('fileDeleted', at)] : []),
  ].join(' · ');
}

interface Doing {
  download: (file: ReportFile) => Promise<void>;
  again: (file: ReportFile) => Promise<void>;
  print: (file: ReportFile) => Promise<void>;
}

function FileLine({
  file,
  place,
  late,
  online,
  doing,
}: {
  file: ReportFile;
  place: ReportsPlace;
  late: boolean;
  online: boolean;
  doing: Doing;
}) {
  const text = useReportingText();
  const holds = useHolds(file, place);
  const { state, format, reportKey } = file;
  const { tone, word } = STATE[state];
  const title = text(REPORT_WORDS[reportKey].title);
  return (
    <li
      data-testid={`report-file-${state}`}
      className="flex flex-wrap items-center gap-3 border-b border-border-default p-4 last:border-b-0"
    >
      <div className="flex min-w-0 flex-1 basis-(--shifa-width-60) flex-col gap-1">
        <b className="text-body leading-body font-semibold">{title}</b>
        <span className="text-caption leading-body text-text-muted tabular-nums">{holds}</span>
        <span className="flex flex-wrap items-center gap-2 text-caption leading-body text-text-muted tabular-nums">
          <Badge tone={tone}>{text(word)}</Badge>
          {happened(text, file)}
        </span>
      </div>
      <div className="flex flex-wrap gap-2 max-md:w-full">
        {format === 'pdf' && (state === 'failed' || late) && (
          <Button
            variant="secondary"
            startIcon="printer"
            disabled={!online}
            aria-label={text('filePrintOf', { title })}
            onClick={() => doing.print(file)}
          >
            {text('printBrowser')}
          </Button>
        )}
        {state === 'ready' && (
          <Button
            variant="primary"
            startIcon="download"
            disabled={!online}
            aria-label={text('fileDownloadOf', { title })}
            onClick={() => doing.download(file)}
          >
            {text('fileDownload')}
          </Button>
        )}
        {(state === 'failed' || state === 'expired') && (
          <Button
            variant="secondary"
            startIcon="rotate"
            disabled={!online}
            aria-label={text('fileAgainOf', { title })}
            onClick={() => doing.again(file)}
          >
            {text('fileAgain')}
          </Button>
        )}
      </div>
    </li>
  );
}

type Trouble = 'download' | 'gone' | 'storage' | 'print' | AskProblem['kind'];

const OVER = {
  pdf: { word: 'exportOverPdf', max: REPORT_FILE_LIMITS.pdfRows },
  xlsx: { word: 'exportOverXlsx', max: REPORT_FILE_LIMITS.xlsxRows },
} as const;

function TroubleNote({ trouble, format }: { trouble: Trouble; format: ReportFile['format'] }) {
  const text = useReportingText();
  if (trouble === 'storage')
    return (
      <Callout tone="warning" title={text('filesStoreTitle')}>
        {text('filesStoreText')}
      </Callout>
    );
  if (trouble === 'no_pdf')
    return (
      <Callout tone="warning" title={text('exportNoPdfTitle')}>
        {text('exportNoPdfText')}
      </Callout>
    );
  if (trouble === 'too_many')
    return (
      <Callout tone="warning">
        {text(OVER[format].word, { max: countText(OVER[format].max) })}
      </Callout>
    );
  const words = {
    download: 'fileDownloadFailed',
    gone: 'fileGone',
    print: 'printFailed',
    busy: 'exportBusy',
    offline: 'exportFailed',
    refused: 'exportRefused',
  } as const;
  return <Callout tone="danger">{text(words[trouble])}</Callout>;
}

function Files({ place }: { place: ReportsPlace }) {
  const text = useReportingText();
  const navigate = useNavigate();
  const online = useOnline();
  const { shell } = useShell();
  const queryClient = useQueryClient();
  const sameMember = useSameMember();
  const print = useReportPrint(place);
  const { tenantId } = place;
  const files = useReportFiles(tenantId, true);
  const [trouble, setTrouble] = useState<Trouble | null>(null);
  const [askedAs, setAskedAs] = useState<ReportFile['format']>('xlsx');
  // One command for each line asked again, so a press after no answer asks for the same file.
  const commands = useRef(new Map<string, string>());
  const refresh = () => queryClient.invalidateQueries({ queryKey: filesKey(tenantId) });

  const doing: Doing = {
    download: async (file) => {
      setTrouble(null);
      const here = sameMember();
      const read = await readFile(shell.api, file);
      if (!here()) return;
      if (read.kind === 'file') saveBlob(read.blob, fileName(file));
      else {
        setTrouble(read.kind === 'failed' ? 'download' : read.kind);
        if (read.kind === 'gone') await refresh();
      }
    },
    again: async (file) => {
      setTrouble(null);
      setAskedAs(file.format);
      const commandId = commands.current.get(file.id) ?? crypto.randomUUID();
      commands.current.set(file.id, commandId);
      const answer = await askForFile(shell.api, {
        commandId,
        reportKey: file.reportKey,
        filters: queryAgain(file.filters),
        format: file.format,
      });
      if (answer.ok) {
        commands.current.delete(file.id);
        await refresh();
      } else setTrouble(answer.problem.kind);
    },
    print: async (file) => {
      setTrouble(null);
      const printed = await print(async (): Promise<Report> => {
        const { data } = await shell.api.GET('/reports/{key}', {
          params: { path: { key: file.reportKey }, query: queryAgain(file.filters) },
        });
        if (!data) throw new Error('GET /reports/{key} failed');
        return data;
      });
      if (!printed) setTrouble('print');
    },
  };

  const { data } = files;
  const isLate = (f: ReportFile) =>
    f.state === 'preparing' &&
    f.format === 'pdf' &&
    files.dataUpdatedAt - Date.parse(f.createdAt) > LATE_MS;
  const down = files.error instanceof StorageDown;
  return (
    <ReportsFrame
      tab="files"
      title={text('tabFiles')}
      text={text('filesText', { hours: String(REPORT_FILE_LIMITS.hours) })}
      place={place}
    >
      {!online && (
        <Offline>
          {data === undefined
            ? text('offlineEmpty')
            : text('filesOffline', {
                time: timeIn(new Date(files.dataUpdatedAt).toISOString(), ZONE),
              })}
        </Offline>
      )}
      {(down || trouble !== null) && (
        <TroubleNote trouble={trouble ?? 'storage'} format={askedAs} />
      )}
      {data?.some(isLate) && (
        <Callout tone="warning" title={text('filesPdfTitle')}>
          {text('filesPdfText')}
        </Callout>
      )}
      {data === undefined ? (
        files.isError ? (
          <Failed
            title={text('filesErrorTitle')}
            description={text('filesErrorText')}
            retry={() => void files.refetch()}
          />
        ) : (
          online && <Loading lines={5} />
        )
      ) : data.length === 0 ? (
        <Room>
          <EmptyState
            icon="download"
            headingLevel={2}
            title={text('filesEmptyTitle')}
            description={text('filesEmptyText')}
            actions={
              <Button variant="primary" onClick={() => void navigate({ to: '/reports' })}>
                {text('filesEmptyGo')}
              </Button>
            }
          />
        </Room>
      ) : (
        <Card>
          <ul className="m-0 flex list-none flex-col p-0" aria-label={text('tabFiles')}>
            {data.map((file) => (
              <FileLine
                key={file.id}
                file={file}
                place={place}
                late={isLate(file)}
                online={online}
                doing={doing}
              />
            ))}
          </ul>
        </Card>
      )}
      {data?.some((f) => f.state === 'preparing') && (
        <div>
          <Button
            size="sm"
            variant="ghost"
            startIcon="rotate"
            disabled={!online}
            onClick={() => files.refetch()}
          >
            {text('filesRefresh')}
          </Button>
        </div>
      )}
    </ReportsFrame>
  );
}
