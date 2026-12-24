// «تصدير التقرير» (slice A-12-05; drawing `A12Report`, states `export`, `exportBig` and `tooMany`; spec
// A-12 criteria 27–30): Excel or PDF of what the page shows, asked with the page's own query. A
// report with too many rows is refused by the server, never cut; where no PDF can be made the
// browser prints the page.
import { REPORT_FILE_LIMITS } from '@shifa/contracts';
import {
  Button,
  Callout,
  Dialog,
  DialogActions,
  DialogContent,
  Radio,
  RadioGroup,
} from '@shifa/ui';
import { useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { useShell } from '../../providers.tsx';
import {
  type AskProblem,
  askForFile,
  type FileFormat,
  filesKey,
  type ReportFile,
} from '../files/data.ts';
import type { ReportQuery } from '../filters.ts';
import { countText } from '../format.ts';
import { useReportingText } from '../text.ts';

const FORMATS = [
  ['xlsx', 'exportXlsx', 'exportXlsxText', REPORT_FILE_LIMITS.xlsxRows],
  ['pdf', 'exportPdf', 'exportPdfText', REPORT_FILE_LIMITS.pdfRows],
] as const;

const PLAIN = { busy: 'exportBusy', offline: 'exportFailed', refused: 'exportRefused' } as const;

function Problem({
  problem,
  format,
  onPrint,
}: {
  problem: AskProblem;
  format: FileFormat;
  onPrint: () => Promise<void>;
}) {
  const text = useReportingText();
  if (problem.kind === 'too_many') {
    const pdf = format === 'pdf';
    const { rows: count } = problem;
    return (
      <Callout tone="warning" title={text('exportOverTitle', { count, n: countText(count) })}>
        {text(pdf ? 'exportOverPdf' : 'exportOverXlsx', {
          max: countText(pdf ? REPORT_FILE_LIMITS.pdfRows : REPORT_FILE_LIMITS.xlsxRows),
        })}
      </Callout>
    );
  }
  if (problem.kind === 'no_pdf')
    return (
      <Callout
        tone="warning"
        title={text('exportNoPdfTitle')}
        action={
          <Button size="sm" variant="secondary" startIcon="printer" onClick={onPrint}>
            {text('printBrowser')}
          </Button>
        }
      >
        {text('exportNoPdfText')}
      </Callout>
    );
  if (problem.kind === 'storage')
    return (
      <Callout tone="warning" title={text('exportStorageTitle')}>
        {text('exportStorage')}
      </Callout>
    );
  return (
    <Callout tone={problem.kind === 'busy' ? 'warning' : 'danger'}>
      {text(PLAIN[problem.kind])}
    </Callout>
  );
}

export function ExportDialog({
  tenantId,
  reportKey,
  query,
  shows,
  print,
  onAsked,
  onClose,
}: {
  tenantId: string;
  reportKey: ReportFile['reportKey'];
  query: ReportQuery;
  /** The report, its period and its currency in a line. */
  shows: string;
  print: () => Promise<boolean>;
  onAsked: () => void;
  onClose: () => void;
}) {
  const text = useReportingText();
  const { shell } = useShell();
  const queryClient = useQueryClient();
  const [format, setFormat] = useState<FileFormat>('xlsx');
  const [problem, setProblem] = useState<AskProblem | null>(null);
  const [notPrinted, setNotPrinted] = useState(false);
  // Asked again after no answer it is the same file; another format is another.
  const command = useRef<{ format: FileFormat; id: string } | null>(null);
  const ask = async () => {
    if (command.current?.format !== format) command.current = { format, id: crypto.randomUUID() };
    setProblem(null);
    setNotPrinted(false);
    const answer = await askForFile(shell.api, {
      commandId: command.current.id,
      reportKey,
      filters: query,
      format,
    });
    if (!answer.ok) {
      setProblem(answer.problem);
      return;
    }
    // The list is read when it is opened, not from here.
    void queryClient.invalidateQueries({ queryKey: filesKey(tenantId) });
    onAsked();
  };
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        title={text('exportTitle')}
        description={shows}
        closeLabel={text('close')}
        className="w-(--shifa-size-command)"
      >
        <div className="flex flex-col gap-4">
          <RadioGroup
            label={text('exportKind')}
            value={format}
            onValueChange={(value) => {
              const next = FORMATS.find(([f]) => f === value)?.[0];
              if (next === undefined) return;
              setFormat(next);
              setProblem(null);
            }}
          >
            {FORMATS.map(([value, name, words, max]) => (
              <Radio key={value} value={value} description={text(words, { max: countText(max) })}>
                {text(name)}
              </Radio>
            ))}
          </RadioGroup>
          {problem !== null && (
            <Problem
              problem={problem}
              format={format}
              onPrint={async () => {
                setNotPrinted(!(await print()));
              }}
            />
          )}
          {notPrinted && <Callout tone="danger">{text('printFailed')}</Callout>}
          <p className="m-0 text-caption leading-body text-text-muted">
            {text('exportHolds', { hours: String(REPORT_FILE_LIMITS.hours) })}
          </p>
          <DialogActions>
            <Button variant="ghost" onClick={onClose}>
              {text('cancel')}
            </Button>
            <Button
              variant="primary"
              disabled={problem?.kind === 'too_many' || problem?.kind === 'no_pdf'}
              onClick={ask}
            >
              {text('exportGo')}
            </Button>
          </DialogActions>
        </div>
      </DialogContent>
    </Dialog>
  );
}
