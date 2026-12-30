// One row of «الزيارات والملفات» (slice A-07-13; `A07Chart`; spec A-07 criteria 16, 46, 48): a
// visit with its doctor, state and first diagnosis, read in place by «اقرأ هنا» (audited as an
// opening of it, so only when asked, and once) or opened; a file with its paper's date and who
// attached it. What came from a merged chart says from which.
import { Badge, Button, Icon, IconButton, type IconName, SkeletonText } from '@shifa/ui';
import { Link } from '@tanstack/react-router';
import { type ReactNode, useId, useState } from 'react';
import { buttonLinkClass } from '../../admin/button-link.tsx';
import { DEFAULT_ZONE } from '../../appointments/book/use-booking.ts';
import { dayIn, dayMonth, fullDate, wallClock } from '../../appointments/time.ts';
import { useConsentsHere } from '../consents/consents.tsx';
import { useConsentsText } from '../consents/text.ts';
import {
  type DocumentHead,
  drugsLine,
  listTitle,
  numberWords,
  useDocumentText,
} from '../documents/text.ts';
import { usePlansText } from '../plans/words.ts';
import { FILE_WORD, useClinicalText } from '../text.ts';
import { lineOf } from '../vitals/model.ts';
import { OffMarks } from '../vitals/vital-field.tsx';
import { type ChartVisit, type TimelineItem, useBrief } from './data.ts';
import { OpenFileButton } from './files-slots.tsx';

/** `16/12 10:40`: the month's heading names the year. */
const whenOf = (at: string) =>
  `${dayMonth(dayIn(at, DEFAULT_ZONE))} ${wallClock(at, DEFAULT_ZONE)}`;

function Row({
  icon,
  title,
  what = '',
  facts,
  badges,
  tools,
  children,
}: {
  icon: IconName;
  title: ReactNode;
  /** A line under it: the drugs of a prescription. */
  what?: string;
  facts: string[];
  badges: ReactNode;
  tools: ReactNode;
  children?: ReactNode;
}) {
  return (
    <li
      data-testid="timeline-row"
      className="flex flex-col gap-3 border-t border-border-default py-3 first:border-t-0 last:pb-0"
    >
      <div className="flex flex-wrap items-start gap-x-3 gap-y-2">
        <Icon name={icon} size="md" className="mt-1 text-icon-muted" />
        <div className="flex min-w-0 flex-1 basis-(--shifa-width-37-5) flex-col gap-1">
          <p className="m-0 text-data leading-body font-semibold break-words">{title}</p>
          {what !== '' && (
            <p className="m-0 text-caption leading-body break-words text-text-muted">{what}</p>
          )}
          <div className="flex flex-wrap items-center gap-2 text-caption leading-body text-text-muted">
            <span>{facts.join(' · ')}</span>
            {badges}
          </div>
        </div>
        <div className="flex items-center gap-1">{tools}</div>
      </div>
      {children}
    </li>
  );
}

function FromFile({ number }: { number: number | null }) {
  const text = useClinicalText();
  if (number === null) return null;
  return (
    <Badge tone="outline" icon="copy">
      {text('chartFromFile', { number: String(number) })}
    </Badge>
  );
}

function Fact({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap gap-x-3 gap-y-1">
      <dt className="shrink-0 basis-(--shifa-width-20) text-text-muted">{name}</dt>
      <dd className="m-0 min-w-0 flex-1 basis-(--shifa-width-37-5) break-words whitespace-pre-wrap">
        {children}
      </dd>
    </div>
  );
}

function Brief({ read }: { read: ReturnType<typeof useBrief> }) {
  const text = useClinicalText();
  if (read.isPending) return <SkeletonText lines={3} />;
  if (read.data === undefined)
    return (
      <p className="m-0 flex flex-wrap items-center gap-3 text-data">
        {text('chartBriefFailed')}
        <Button variant="secondary" size="sm" onClick={() => void read.refetch()}>
          {text('retry')}
        </Button>
      </p>
    );
  const { chiefComplaint, diagnoses, vitals } = read.data;
  return (
    <dl className="m-0 flex flex-col gap-2 text-data leading-body">
      <Fact name={text('chartBriefComplaint')}>
        {chiefComplaint.trim() === '' ? text('sectionEmpty') : chiefComplaint}
      </Fact>
      <Fact name={text('diagnosis')}>
        {diagnoses.length === 0 ? text('reviewDiagnosisNone') : diagnoses.join('، ')}
      </Fact>
      <Fact name={text('reviewVitals')}>
        {vitals === null ? (
          text('reviewVitalsNone')
        ) : (
          <span className="flex flex-wrap items-center gap-2">
            <bdi dir="ltr" className="tabular-nums">
              {lineOf(vitals.values)}
            </bdi>
            <OffMarks marks={vitals.marks} />
          </span>
        )}
      </Fact>
    </dl>
  );
}

function VisitRow({
  tenantId,
  patientId,
  visit,
}: {
  tenantId: string;
  patientId: string;
  visit: ChartVisit;
}) {
  const text = useClinicalText();
  const panelId = useId();
  const [open, setOpen] = useState(false);
  const [asked, setAsked] = useState(false);
  const brief = useBrief(tenantId, patientId, visit.visitId, asked);
  const when = whenOf(visit.at);
  const more = visit.diagnosisCount - 1;
  const title = [
    visit.visitType,
    ...(visit.diagnosisLabel === null ? [] : [visit.diagnosisLabel]),
    ...(more > 0 ? [text('chartMoreDiagnoses', { count: more })] : []),
  ].join(' · ');
  return (
    <Row
      icon="stethoscope"
      title={title}
      facts={[when, visit.doctorName]}
      badges={
        <>
          {visit.state === 'signed' ? (
            <Badge tone="success">{text('stateSigned')}</Badge>
          ) : (
            <Badge tone="warning">{text('stateDraft')}</Badge>
          )}
          {visit.hasAddenda && (
            <Badge tone="outline" icon="pencil">
              {text('chartAddendum')}
            </Badge>
          )}
          <FromFile number={visit.fromFileNumber} />
        </>
      }
      tools={
        <>
          <IconButton
            icon={open ? 'caret-up' : 'caret-down'}
            variant="ghost"
            label={text(open ? 'chartFold' : 'chartReadHere', { title: `${title} ${when}` })}
            aria-expanded={open}
            aria-controls={panelId}
            onClick={() => {
              setAsked(true);
              setOpen(!open);
            }}
          />
          <Link
            to="/visits/$id"
            params={{ id: visit.visitId }}
            aria-label={text('chartOpenVisitOf', { when })}
            className={buttonLinkClass('ghost')}
          >
            {text('openVisit')}
          </Link>
        </>
      }
    >
      <div
        id={panelId}
        hidden={!open}
        className="rounded-control border border-border-default bg-bg-surface-raised p-3"
      >
        {open && <Brief read={brief} />}
      </div>
    </Row>
  );
}

/** A prescription or a report (A-08-06): its number, its drugs, and which it replaced. */
function DocumentRow({
  at,
  document,
  drugs,
  online,
  onOpen,
}: {
  at: string;
  document: DocumentHead;
  drugs: readonly string[];
  online: boolean;
  onOpen: (id: string) => void;
}) {
  const text = useDocumentText(document.kind);
  const { replaces, replacedBy } = document;
  return (
    <Row
      icon="file-text"
      title={listTitle(text, document)}
      what={drugsLine(drugs)}
      facts={[whenOf(at), document.doctor.name]}
      badges={
        <>
          {document.state === 'cancelled' ? (
            <Badge tone="danger">{text('stateCancelled')}</Badge>
          ) : (
            <Badge tone="success">{text('stateIssued')}</Badge>
          )}
          {replaces !== null && (
            <Badge tone="outline">
              {text('replacementOf', { number: numberWords(replaces.number) })}
            </Badge>
          )}
          {replacedBy !== null && (
            <Badge tone="outline">
              {text('replacedBy', { number: numberWords(replacedBy.number) })}
            </Badge>
          )}
        </>
      }
      tools={
        <Button
          variant="ghost"
          size="sm"
          startIcon="eye"
          aria-label={text('openOf', { title: listTitle(text, document) })}
          disabled={!online}
          onClick={() => {
            onOpen(document.id);
          }}
        >
          {text('open')}
        </Button>
      }
    />
  );
}

/** A refusal that nobody signed (B-02-09): it has no paper, so its consent itself is opened. */
function RefusalRow({
  at,
  consent,
  online,
}: {
  at: string;
  consent: NonNullable<TimelineItem['consent']>;
  online: boolean;
}) {
  const place = useConsentsHere();
  const own = useConsentsText();
  const { text, plans } = place?.words ?? { text: own, plans: null };
  const plansText = usePlansText();
  const kind = (plans?.text ?? plansText)(`consent_${consent.kind}`);
  const title = text('timelineRefused', { kind });
  return (
    <Row
      icon="file-text"
      title={title}
      facts={[whenOf(at)]}
      badges={<Badge tone="danger">{text('stRefused')}</Badge>}
      tools={
        place !== null && (
          <Button
            variant="ghost"
            size="sm"
            startIcon="eye"
            aria-label={`${text('open')}: ${title}`}
            disabled={!online}
            onClick={() => {
              place.open({ kind: 'view', id: consent.id });
            }}
          >
            {text('open')}
          </Button>
        )
      }
    />
  );
}

export function TimelineRow({
  tenantId,
  patientId,
  name,
  item,
  online,
  onChanged,
  onDocument,
}: {
  tenantId: string;
  patientId: string;
  /** The patient's. */
  name: string;
  item: TimelineItem;
  online: boolean;
  onChanged: () => void;
  /** A document, to its viewer. */
  onDocument: (id: string) => void;
}) {
  const text = useClinicalText();
  const { visit, document, attachment, consent } = item;
  if (visit !== null) return <VisitRow tenantId={tenantId} patientId={patientId} visit={visit} />;
  if (document !== null)
    return (
      <DocumentRow
        at={item.at}
        document={document}
        drugs={item.drugs}
        online={online}
        onOpen={onDocument}
      />
    );
  if (consent !== null) return <RefusalRow at={item.at} consent={consent} online={online} />;
  if (attachment === null) return null;
  return (
    <Row
      icon="file-text"
      title={<bdi>{attachment.fileName ?? text('fileUntitled')}</bdi>}
      facts={[
        whenOf(item.at),
        text('chartPaperDate', { date: fullDate(attachment.paperDate) }),
        text('fileBy', { name: attachment.uploadedBy.name }),
      ]}
      badges={
        <>
          <Badge tone="neutral" icon="file-text">
            {text(FILE_WORD[attachment.type])}
          </Badge>
          {attachment.afterSigning && <Badge tone="info">{text('fileLate')}</Badge>}
          <FromFile number={attachment.fromFileNumber} />
        </>
      }
      tools={
        <OpenFileButton
          attachment={attachment}
          patientId={patientId}
          name={name}
          onChanged={onChanged}
        />
      }
    />
  );
}
