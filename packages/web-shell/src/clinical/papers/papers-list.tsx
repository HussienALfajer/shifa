// The papers of today by patient (slice A-08-08; `A08Today`; spec A-08 criteria 43, 55, 56): who, which
// file, which kind and number, whose, when and where it stands, never what is written in it.
import { Badge, Button } from '@shifa/ui';
import type { ReactNode } from 'react';
import { wallClock } from '../../appointments/time.ts';
import { NOUN, numberWords, useDocumentText } from '../documents/text.ts';
import { usePrintingText } from '../printing/text.ts';
import {
  type PatientPapers,
  printedHere,
  type Sent,
  stateOf,
  type TodayDocument,
  timeOrDate,
  toTakeBack,
} from './papers-model.ts';
import type { PapersPrint } from './use-papers-print.ts';

/** Under a finger the row's buttons are full size: a slip prints a second paper. */
const TOUCH = 'pointer-coarse:min-h-(--shifa-size-control-md)';

interface ListProps {
  zone: string;
  printing: PapersPrint;
  /** Came while the page was open. */
  fresh: ReadonlySet<string>;
  /** Offline: nothing issued is printed. */
  locked: boolean;
}

function Badges({
  paper,
  sent,
  fresh,
  zone,
}: {
  paper: TodayDocument;
  sent: Sent | undefined;
  fresh: boolean;
  zone: string;
}) {
  const text = usePrintingText();
  const state = stateOf(paper);
  return (
    <>
      {sent !== undefined && (
        <Badge tone="info">{text('badgeSent', { time: wallClock(sent.at, zone) })}</Badge>
      )}
      {state === 'cancelled' && paper.cancelledAt !== null && (
        <Badge tone="danger">
          {text('badgeCancelled', { time: timeOrDate(paper.cancelledAt, zone) })}
        </Badge>
      )}
      {sent === undefined && state === 'printed' && (
        <Badge tone="success">{text('badgePrinted')}</Badge>
      )}
      {sent === undefined && state === 'waiting' && (
        <Badge tone="warning">{text('badgeWaiting')}</Badge>
      )}
      {toTakeBack(paper) && <Badge tone="danger">{text('badgeTakeBack')}</Badge>}
      {paper.recoveredAt !== null && <Badge tone="neutral">{text('badgeBack')}</Badge>}
      {fresh && sent === undefined && state === 'waiting' && (
        <Badge tone="info">{text('badgeNew')}</Badge>
      )}
    </>
  );
}

function Row({
  paper,
  zone,
  printing,
  fresh,
  locked,
}: { paper: TodayDocument } & Omit<ListProps, 'fresh'> & { fresh: boolean }) {
  const text = usePrintingText();
  const words = useDocumentText();
  const { busy, mine } = printing;
  const sent = printing.sent[paper.id];
  const name = `${words(NOUN[paper.kind])} ${numberWords(paper.number)}`;
  const state = stateOf(paper);
  const label = text(
    sent !== undefined
      ? 'paperAgain'
      : state === 'cancelled'
        ? 'paperCancelled'
        : state === 'waiting'
          ? 'paperPrint'
          : mine.has(paper.id)
            ? 'paperAgain'
            : 'paperCopy',
  );
  const print = (
    <Button
      size="sm"
      className={TOUCH}
      variant={sent !== undefined ? 'secondary' : state === 'waiting' ? 'primary' : 'ghost'}
      startIcon="printer"
      disabled={locked || busy}
      aria-label={`${label}: ${name}`}
      onClick={() => void printing.print([paper])}
    >
      {label}
    </Button>
  );
  return (
    <li
      data-testid="paper-row"
      className="flex flex-wrap items-center gap-3 border-t border-border-default px-4 py-3"
    >
      <div className="flex min-w-0 flex-1 basis-(--shifa-width-60) flex-col gap-2">
        <span className="text-data leading-heading font-semibold">{name}</span>
        <span className="flex flex-wrap items-center gap-2 text-caption leading-body text-text-muted">
          <Badges paper={paper} sent={sent} fresh={fresh} zone={zone} />
          <span className="min-w-0 break-words">
            {text('papersMeta', {
              doctor: paper.doctorName,
              time: timeOrDate(paper.issuedAt, zone),
            })}
          </span>
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {sent !== undefined && (
          <>
            <span className="text-data font-semibold">{text('paperOut')}</span>
            <Button
              size="sm"
              className={TOUCH}
              variant="primary"
              startIcon="check"
              aria-label={`${text('paperYes')}: ${name}`}
              onClick={() => {
                printing.out([paper.id]);
              }}
            >
              {text('paperYes')}
            </Button>
          </>
        )}
        {printedHere(paper, zone) && print}
        {sent === undefined && toTakeBack(paper) && (
          <Button
            size="sm"
            className={TOUCH}
            variant="secondary"
            startIcon="check"
            disabled={locked || busy}
            aria-label={`${text('paperBack')}: ${name}`}
            onClick={() => void printing.back(paper.id)}
          >
            {text('paperBack')}
          </Button>
        )}
      </div>
    </li>
  );
}

export function PapersList({
  groups,
  zone,
  printing,
  fresh,
  locked,
}: { groups: readonly PatientPapers[] } & ListProps): ReactNode {
  const text = usePrintingText();
  return (
    <ul
      aria-label={text('papersList')}
      className="m-0 flex list-none flex-col overflow-hidden rounded-surface border border-border-default p-0"
    >
      {groups.map(({ fileNumber, name, papers }) => {
        const sent = papers.filter((p) => printing.sent[p.id] !== undefined);
        const waiting = papers.filter(
          (p) => stateOf(p) === 'waiting' && printing.sent[p.id] === undefined,
        );
        return (
          <li
            key={fileNumber}
            data-testid="paper-group"
            className="border-t border-border-default first:border-t-0"
          >
            <div className="flex flex-wrap items-center gap-3 bg-bg-surface-raised px-4 py-2">
              <h3 className="m-0 min-w-0 text-body leading-heading font-semibold break-words">
                {name}
              </h3>
              <span className="text-caption text-text-muted">
                {text('papersFile', { number: fileNumber })}
              </span>
              <span className="flex-1" />
              {waiting.length > 1 && (
                <Button
                  size="sm"
                  className={TOUCH}
                  variant="secondary"
                  startIcon="printer"
                  disabled={locked || printing.busy}
                  onClick={() => void printing.print(waiting)}
                >
                  {text('groupPrint', { count: waiting.length })}
                </Button>
              )}
              {sent.length > 1 && (
                <Button
                  size="sm"
                  className={TOUCH}
                  variant="primary"
                  startIcon="check"
                  onClick={() => {
                    printing.out(sent.map((p) => p.id));
                  }}
                >
                  {text('groupOut')}
                </Button>
              )}
            </div>
            <ul className="m-0 list-none p-0">
              {papers.map((paper) => (
                <Row
                  key={paper.id}
                  paper={paper}
                  zone={zone}
                  printing={printing}
                  fresh={fresh.has(paper.id)}
                  locked={locked}
                />
              ))}
            </ul>
          </li>
        );
      })}
    </ul>
  );
}
