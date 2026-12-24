// What stands over a report's form (slice A-08-07; `A08Report` states `stale`, `offline`; spec A-08
// criteria 19, 50): which version to keep, why it takes no more words, and which paper it is
// written instead of. What was typed and has no place any more stays here to be copied.
import type { ReportsKey } from '@shifa/i18n';
import { Button, Callout } from '@shifa/ui';
import { dayIn, fullDate, wallClock } from '../../appointments/time.ts';
import { numberWords } from '../documents/text.ts';
import { Panel } from '../panel.tsx';
import { Whole } from '../whole.tsx';
import { BackLink } from './head.tsx';
import { answersOf, listOf, type ReportPageData } from './model.ts';
import type { RefusedWhy, ReportSaver, ReportView } from './report-saver.ts';
import { useReportText } from './text.ts';

export const momentOf = (at: string, read: ReportPageData) => {
  const { timeZone, issuedOn } = read.page;
  const day = dayIn(at, timeZone);
  const time = wallClock(at, timeZone);
  return day === issuedOn ? time : `${fullDate(day)} ${time}`;
};

type ClosedWhy = Exclude<RefusedWhy, 'invalid'>;
const CLOSED = {
  issued: ['goneIssuedTitle', 'goneIssuedText'],
  archived: ['archivedTitle', 'archivedText'],
  missing: ['missingTitle', 'missingText'],
  denied: ['deniedTitle', 'startDenied'],
} as const satisfies Record<ClosedWhy, readonly [ReportsKey, ReportsKey]>;

/** Why the server takes no more words of it; null while it may. */
export const closedWhy = ({ state }: ReportView): ClosedWhy | null =>
  state.kind === 'refused' && state.why !== 'invalid' ? state.why : null;

/** What no longer has a place, to be copied out: the fields themselves are closed. */
function LostWords({ view }: { view: ReportView }) {
  const text = useReportText();
  const kept = answersOf(view.draft);
  const words = listOf(view.answers).flatMap((a) => (kept[a.linkId] === a.text ? [] : [a.text]));
  if (closedWhy(view) === null || words.length === 0) return null;
  return (
    <Panel title={text('unsavedTitle')} data-testid="report-unsaved">
      <p dir="auto" className="m-0 text-data leading-body break-words whitespace-pre-line">
        {words.join('\n')}
      </p>
    </Panel>
  );
}

/** The chart leaves the screen with the right to read it; one's own unsaved words stay. */
export function NoLongerHere({ view, why }: { view: ReportView; why: 'missing' | 'denied' }) {
  const text = useReportText();
  const { patientId, visit } = view.draft;
  return (
    <>
      <Whole
        icon={why === 'denied' ? 'eye-slash' : 'magnifying-glass'}
        title={text(CLOSED[why][0])}
        text={text(CLOSED[why][1])}
        action={<BackLink patientId={patientId} visitId={visit?.id ?? null} />}
      />
      <LostWords view={view} />
    </>
  );
}

export function Notices({
  read,
  view,
  saver,
  online,
  onOpen,
}: {
  read: ReportPageData;
  view: ReportView;
  saver: ReportSaver;
  online: boolean;
  onOpen: (documentId: string) => void;
}) {
  const text = useReportText();
  const { state, draft } = view;
  const why = closedWhy(view);
  const documentId = state.kind === 'refused' ? state.documentId : null;
  return (
    <>
      {!online && (
        <Callout tone="warning" icon="wifi-slash" title={text('offlineTitle')}>
          {text('offlineText')}
        </Callout>
      )}
      {state.kind === 'stale' && (
        <div data-testid="report-stale" className="flex flex-col gap-2">
          <Callout tone="warning" title={text('staleTitle', { time: momentOf(state.at, read) })}>
            {text('staleText')}
          </Callout>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="primary"
              onClick={() => {
                saver.keepMine();
              }}
            >
              {text('staleMine')}
            </Button>
            <Button
              onClick={() => {
                saver.keepTheirs();
              }}
            >
              {text('staleTheirs')}
            </Button>
          </div>
        </div>
      )}
      {why !== null && (
        <Callout
          tone="danger"
          data-testid="report-closed"
          title={text(CLOSED[why][0])}
          action={
            documentId !== null && (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  onOpen(documentId);
                }}
              >
                {text('goneIssuedOpen')}
              </Button>
            )
          }
        >
          {text(CLOSED[why][1])}
        </Callout>
      )}
      {why === null && !draft.allowed.includes('edit_report') && (
        // Opened so: nothing typed here was lost.
        <Callout
          tone="warning"
          data-testid="report-locked"
          title={text(draft.allowed.includes('discard_report') ? 'archivedTitle' : 'deniedTitle')}
        >
          {text(draft.allowed.includes('discard_report') ? 'refusedArchived' : 'startDenied')}
        </Callout>
      )}
      <LostWords view={view} />
      {draft.replaces !== null && (
        <Callout
          tone="info"
          data-testid="report-replacing"
          title={text('replacingTitle', {
            kind: draft.kind,
            number: numberWords(draft.replaces.number),
          })}
        >
          {text('replacingText')}
        </Callout>
      )}
    </>
  );
}
