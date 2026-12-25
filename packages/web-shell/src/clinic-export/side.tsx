// What stands beside a full export (slice A-12-06; drawing `A12Export`): what to know before it
// begins, and the list every owner reads (spec A-12 criterion 39).
import { CLINIC_EXPORT_RULES } from '@shifa/contracts';
import { Nothing, Panel } from '../clinical/panel.tsx';
import { countText } from '../reporting/format.ts';
import type { ExportJob } from './data.ts';
import { nameOf } from './job-card.tsx';
import { type ExportText, PROGRAMS, useExportText, whenText } from './text.ts';

export function Before() {
  const text = useExportText();
  return (
    <Panel title={text('beforeTitle')}>
      <ul className="m-0 flex list-none flex-col gap-3 p-0 text-data leading-body">
        <li>{text('beforePassword')}</li>
        <li>{text('beforeProgram', PROGRAMS)}</li>
        <li>{text('beforeKept', { hours: String(CLINIC_EXPORT_RULES.hours) })}</li>
        <li>{text('beforeNotice')}</li>
      </ul>
    </Panel>
  );
}

/** «نُزّل 02/09/2026 18:40», «نُزّل 1 من 3 أجزاء» or «لم يُنزَّل بعد». */
function downloaded(text: ExportText, { parts, state }: ExportJob): string[] {
  if (parts.length === 0) return [];
  const taken = parts.flatMap((p) => (p.downloadedAt === null ? [] : [p.downloadedAt]));
  const last = taken.toSorted().at(-1);
  if (last === undefined) return [text(state === 'ready' ? 'logNever' : 'logNeverGone')];
  return taken.length === parts.length
    ? [text('logDownloaded', { when: whenText(last) })]
    : [text('logSome', { done: countText(taken.length), all: countText(parts.length) })];
}

function ended(text: ExportText, job: ExportJob): string[] {
  if (job.state === 'ready')
    return job.expiresAt === null ? [] : [text('logReady', { when: whenText(job.expiresAt) })];
  if (job.endedAt === null) return [];
  const when = whenText(job.endedAt);
  if (job.state === 'failed') return [text('logFailed', { when })];
  if (job.state === 'expired') return [text('logExpired', { when })];
  return job.endedBy === null
    ? [text('logDeleted', { when })]
    : [text('logDeletedBy', { name: nameOf(text, job.endedBy), when })];
}

export function Log({ log }: { log: readonly ExportJob[] }) {
  const text = useExportText();
  return (
    <Panel title={text('logTitle')} caption={text('logText')}>
      {log.length === 0 ? (
        <Nothing>{text('logEmpty')}</Nothing>
      ) : (
        <ul className="m-0 flex list-none flex-col divide-y divide-border-default p-0">
          {log.map((job) => {
            const count = job.parts.length;
            const what = [
              text(job.withFiles ? 'logWith' : 'logWithout'),
              ...(job.clinical ? [] : [text('contentsNoClinical')]),
              ...(count === 0 ? [] : [text('logParts', { count, n: countText(count) })]),
            ];
            return (
              <li
                key={job.id}
                className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0"
                data-testid="export-log"
              >
                <strong className="text-data leading-body font-medium tabular-nums">
                  {whenText(job.startedAt)} · {nameOf(text, job.startedBy)}
                </strong>
                <span className="text-caption leading-body text-text-muted">
                  {what.join(' · ')}
                </span>
                <span className="text-caption leading-body text-text-muted">
                  {[...downloaded(text, job), ...ended(text, job)].join(' · ')}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}
