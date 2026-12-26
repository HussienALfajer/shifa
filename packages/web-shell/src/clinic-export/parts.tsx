// The parts of a ready export (slice A-12-06; drawing `A12Export`, states `ready`, `other`; spec A-12
// criteria 37, 38): one download at a time, with how much of it came; stopped or cut, the next press
// goes on from there. Another owner reads the lines and downloads nothing.
import type { ClinicExportKey } from '@shifa/i18n';
import { Button, Callout, Icon } from '@shifa/ui';
import { useEffect, useRef, useState } from 'react';
import { useShell } from '../providers.tsx';
import { saveBlob } from '../reporting/files/data.ts';
import type { ExportJob, ExportPart } from './data.ts';
import { forgetOthers, keptShare, type PartEnd, readPart } from './download.ts';
import { PROGRAMS, sizeText, useExportText, whenText } from './text.ts';

type Trouble = Exclude<PartEnd['kind'], 'whole' | 'stopped' | 'forbidden'> | 'clinical';
interface Said {
  title?: ClinicExportKey;
  text: ClinicExportKey;
}
const TROUBLE: Record<Trouble, Said> = {
  cut: { title: 'cutTitle', text: 'cutText' },
  storage: { title: 'storageTitle', text: 'storageText' },
  gone: { text: 'partGone' },
  clinical: { text: 'partClinical' },
  refused: { text: 'partRefused' },
};
/** In a suspended clinic «الفريق» does not open. */
const CLINICAL_SUSPENDED: Said = { text: 'partClinicalSuspended' };

const percent = (share: number) => String(Math.floor(share * 100));

function usePartDownload(owner: string, job: ExportJob, onChange: () => Promise<void>) {
  const { shell } = useShell();
  const [now, setNow] = useState<{ n: number; share: number } | null>(null);
  const [trouble, setTrouble] = useState<Trouble | null>(null);
  const running = useRef<AbortController | null>(null);
  useEffect(() => {
    forgetOthers(owner, job.id);
    return () => {
      // The page was left: what came waits in memory for the person's return.
      running.current?.abort();
      running.current = null;
    };
  }, [owner, job.id]);
  return {
    now,
    trouble,
    stop: () => running.current?.abort(),
    start: async (part: ExportPart) => {
      if (running.current !== null) return;
      const control = new AbortController();
      running.current = control;
      setTrouble(null);
      setNow({ n: part.n, share: keptShare(owner, job.id, part) });
      const end = await readPart(shell.api, {
        owner,
        id: job.id,
        part,
        signal: control.signal,
        onShare: (share) => {
          if (!control.signal.aborted) setNow({ n: part.n, share });
        },
      });
      // Left meanwhile: nothing to say, and nothing of this page to change.
      if (running.current !== control) return;
      running.current = null;
      setNow(null);
      if (end.kind === 'whole') saveBlob(end.blob, part.name);
      else if (end.kind === 'forbidden') setTrouble(job.clinical ? 'clinical' : 'refused');
      else if (end.kind !== 'stopped') setTrouble(end.kind);
      // The first link to a part is written down («نُزّل»), a part that is gone leaves the page, and
      // so does the page of whoever may export no more.
      if (['whole', 'gone', 'forbidden'].includes(end.kind) || part.downloadedAt === null)
        await onChange();
    },
  };
}

/** A download in progress, or how far an export is. */
export function Progress({ share, label }: { share: number; label: string }) {
  const value = Math.floor(share * 100);
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={value}
      className="h-(--shifa-space-2) overflow-hidden rounded-pill bg-bg-surface-raised"
    >
      <span
        className="block h-full rounded-pill bg-brand-primary"
        style={{ width: `${String(value)}%` }}
      />
    </div>
  );
}

export function PartList({
  owner,
  job,
  online,
  exportOnly,
  onChange,
}: {
  owner: string;
  job: ExportJob;
  online: boolean;
  exportOnly: boolean;
  onChange: () => Promise<void>;
}) {
  const text = useExportText();
  const { now, trouble, start, stop } = usePartDownload(owner, job, onChange);
  const may = job.allowed.includes('download');
  const words = trouble === null ? null : TROUBLE[trouble];
  const said = trouble === 'clinical' && exportOnly ? CLINICAL_SUSPENDED : words;
  const all = String(job.parts.length);
  return (
    <div className="flex flex-col gap-3">
      {said && (
        <Callout
          tone="warning"
          data-kind={trouble}
          {...(said.title === undefined ? {} : { title: text(said.title) })}
        >
          {text(said.text)}
        </Callout>
      )}
      <ul className="m-0 flex list-none flex-col divide-y divide-border-default rounded-control border border-border-default p-0">
        {job.parts.map((part) => {
          const active = now?.n === part.n;
          const share = active ? now.share : keptShare(owner, job.id, part);
          const n = String(part.n);
          const word =
            share > 0
              ? text('resume')
              : text(part.downloadedAt === null ? 'download' : 'downloadAgain');
          return (
            <li key={part.n} className="flex flex-col gap-2 p-3" data-testid="export-part">
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex min-w-0 flex-1 basis-(--shifa-width-60) flex-col gap-1">
                  <strong className="text-data leading-body font-medium">
                    {text('partOf', { n, all })}
                  </strong>
                  <span className="text-caption leading-body break-words text-text-muted">
                    <bdi dir="ltr">{part.name}</bdi> · {sizeText(text, part.bytes)}
                    {part.downloadedAt !== null &&
                      ` · ${text('partDownloaded', { when: whenText(part.downloadedAt) })}`}
                  </span>
                  <span className="text-caption leading-body break-all text-text-muted">
                    {text('partPrint', { sha: '' })}
                    <bdi dir="ltr" className="font-mono">
                      {part.sha256}
                    </bdi>
                  </span>
                </div>
                {may &&
                  (active ? (
                    <Button variant="ghost" onClick={stop}>
                      {text('downloadStop')}
                    </Button>
                  ) : (
                    <Button
                      variant={part.downloadedAt === null || share > 0 ? 'primary' : 'secondary'}
                      disabled={!online || now !== null}
                      aria-label={text('downloadOf', { action: word, n })}
                      onClick={() => start(part)}
                    >
                      {word}
                    </Button>
                  ))}
              </div>
              {active && (
                <div className="flex flex-col gap-1">
                  <Progress share={share} label={text('partOf', { n, all })} />
                  <span className="text-caption leading-body text-text-muted tabular-nums">
                    {text('downloading', { n: percent(share) })}
                  </span>
                  <span className="text-caption leading-body text-text-muted">
                    {text('downloadingStay')}
                  </span>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {may && (
        <p className="m-0 flex gap-2 text-caption leading-body text-text-muted">
          <Icon name="info" size="sm" />
          <span>{text('partsText', PROGRAMS)}</span>
        </p>
      )}
    </div>
  );
}
