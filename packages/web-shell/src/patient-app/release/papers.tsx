// «وثائق الزيارة», «المرفقات» and «وثائق سابقة» (slice A-11b-06; `A11bRelease`; spec A-11b criteria 22 to
// 24, 55, 56): each paper with what the patient sees of it and why, shown or hidden by a press of
// who may; hiding what was opened says that it may have been read.
import { Badge, Button, Callout, Icon, type IconName } from '@shifa/ui';
import { type ReactNode, useState } from 'react';
import { fullDate } from '../../appointments/time.ts';
import type { Visit } from '../../clinical/data.ts';
import { listTitle, numberWords, useDocumentText } from '../../clinical/documents/text.ts';
import { Panel } from '../../clinical/panel.tsx';
import { FILE_WORD, useClinicalText } from '../../clinical/text.ts';
import { AskDialog } from '../ask-dialog.tsx';
import { type ClinicAppText, momentWords, useClinicAppText } from '../text.ts';
import { isShown, ReleaseBadge } from './badges.tsx';
import {
  type IssuedDocument,
  type Paper,
  REFUSAL_WORD,
  type Release,
  type ReleasedAttachment,
  type ReleaseRefusal,
  useSetRelease,
} from './data.ts';

/** When the patient last opened it, in this version or one before it was hidden and shown again. */
const lastOpened = ({ openedAt, earlierOpenedAt }: Release) => openedAt ?? earlierOpenedAt;

/** How it came to be shown or hidden, and when it was opened. */
export function whyWords(text: ClinicAppText, release: Release, zone: string): string {
  const { state, how, at, byName } = release;
  const openedAt = lastOpened(release);
  const values = { name: byName ?? '', at: at === null ? '' : momentWords(text, at, zone) };
  const opened =
    openedAt !== null ? [text('openedAt', { at: momentWords(text, openedAt, zone) })] : [];
  if (at === null) return '';
  if (isShown(release)) {
    const said =
      how === 'by_itself'
        ? text('shownByItself')
        : text(byName === null ? 'shownAt' : 'shownBy', values);
    return [said, ...opened].join(' · ');
  }
  // `hidden` is only ever how a paper left its issue; `withdrawn` came later.
  if (state === 'hidden') return text(how === 'by_doctor' ? 'hiddenAtIssue' : 'hiddenByItself');
  // Opened between the read and the press, or before: whoever hid it has to know.
  return [text(byName === null ? 'hiddenAt' : 'hiddenBy', values), ...opened].join(' · ');
}

/** The question before something is taken from the patient's phone. */
export function HideDialog({
  sex,
  paper,
  kind,
  release,
  zone,
  busy,
  problem,
  onHide,
  onClose,
}: {
  sex: Visit['patient']['sex'];
  /** «وصفة 2026-000431», «نتيجة تحليل». */
  paper: string;
  kind: Paper['kind'];
  release: Release;
  zone: string;
  busy: boolean;
  problem: ReleaseRefusal | null;
  onHide: () => void;
  onClose: () => void;
}) {
  const text = useClinicAppText();
  const openedAt = lastOpened(release);
  return (
    <AskDialog
      title={text('hideTitle', { sex, paper })}
      description={
        openedAt === null
          ? text('hideNotOpened')
          : text('hideOpened', { at: momentWords(text, openedAt, zone) })
      }
      send={text('hideSend')}
      danger
      busy={busy}
      problem={problem === null ? null : text(REFUSAL_WORD[problem])}
      onSend={onHide}
      onClose={onClose}
    >
      <p className="m-0">{text(kind === 'document' ? 'hideDocumentText' : 'hideAttachmentText')}</p>
    </AskDialog>
  );
}

interface Row {
  id: string;
  kind: Paper['kind'];
  icon: IconName;
  title: string;
  about: string;
  note: string;
  cancelled: boolean;
  release: Release;
}

function PaperRow({
  row,
  busy,
  locked,
  onShow,
  onHide,
}: {
  row: Row;
  busy: boolean;
  locked: boolean;
  onShow: () => void;
  onHide: () => void;
}) {
  const text = useClinicAppText();
  const { release, title } = row;
  const shown = isShown(release);
  const may = release.allowed.includes(shown ? 'hide' : 'show');
  const label = text(shown ? 'hide' : 'show');
  return (
    <li
      data-testid={`release-${row.id}`}
      className="flex flex-wrap items-start gap-3 py-3 first:pt-0 last:pb-0"
    >
      <Icon name={row.icon} size="md" />
      <div className="flex min-w-0 flex-1 basis-(--shifa-width-60) flex-col gap-1">
        <span className="text-body leading-heading font-semibold">{title}</span>
        <span className="text-data leading-body wrap-anywhere">{row.about}</span>
        {row.note !== '' && (
          <span className="text-caption leading-body text-text-muted">{row.note}</span>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {row.cancelled && (
          <Badge tone="danger" icon="x">
            {text('releaseCancelled')}
          </Badge>
        )}
        {(!row.cancelled || shown) && <ReleaseBadge release={release} />}
        {may && (
          <Button
            variant={shown ? 'ghost' : 'secondary'}
            size="sm"
            loading={busy}
            disabled={locked}
            aria-label={`${label}: ${title}`}
            onClick={shown ? onHide : onShow}
          >
            {label}
          </Button>
        )}
      </div>
    </li>
  );
}

function PapersPanel({
  tenantId,
  visit,
  title,
  caption,
  rows,
  online,
  testId,
}: {
  tenantId: string;
  visit: Visit;
  title: string;
  caption: ReactNode;
  rows: readonly Row[];
  online: boolean;
  testId: string;
}) {
  const text = useClinicAppText();
  const { busy, set } = useSetRelease(tenantId);
  const [asking, setAsking] = useState<string | null>(null);
  const [problem, setProblem] = useState<ReleaseRefusal | null>(null);
  const asked = rows.find((r) => r.id === asking);
  const change = async (row: Row, shown: boolean) => {
    setProblem(null);
    const why = await set({ kind: row.kind, id: row.id, version: row.release.version }, shown);
    setProblem(why);
    if (why !== 'lost') setAsking(null);
  };
  if (rows.length === 0) return null;
  return (
    <Panel title={title} caption={caption} data-testid={testId}>
      {problem !== null && asked === undefined && (
        <Callout tone="warning">{text(REFUSAL_WORD[problem])}</Callout>
      )}
      <ul
        aria-label={title}
        className="m-0 flex list-none flex-col divide-y divide-border-default p-0"
      >
        {rows.map((row) => (
          <PaperRow
            key={row.id}
            row={row}
            busy={busy === row.id}
            locked={!online || busy !== null}
            onShow={() => void change(row, true)}
            onHide={() => {
              setProblem(null);
              setAsking(row.id);
            }}
          />
        ))}
      </ul>
      {asked !== undefined && (
        <HideDialog
          sex={visit.patient.sex}
          paper={asked.title}
          kind={asked.kind}
          release={asked.release}
          zone={visit.timeZone}
          busy={busy !== null}
          problem={problem}
          onHide={() => void change(asked, false)}
          onClose={() => {
            setProblem(null);
            setAsking(null);
          }}
        />
      )}
    </Panel>
  );
}

interface PapersProps {
  tenantId: string;
  visit: Visit;
  online: boolean;
}

export function DocumentsPanel({
  documents,
  older = false,
  ...rest
}: PapersProps & { documents: readonly IssuedDocument[]; older?: boolean }) {
  const text = useClinicAppText();
  const words = useDocumentText();
  const { timeZone: zone, patient } = rest.visit;
  const aboutOf = ({ issuedAt, cancelled, replacedBy }: IssuedDocument) => {
    if (cancelled === null) return text('issuedOn', { at: momentWords(text, issuedAt, zone) });
    const at = momentWords(text, cancelled.at, zone);
    return replacedBy === null
      ? text('cancelledOn', { at })
      : text('cancelledReplaced', { at, number: numberWords(replacedBy.number) });
  };
  const noteOf = ({ release, cancelled, doctor }: IssuedDocument) => {
    if (cancelled !== null && isShown(release)) return text('cancelledStays');
    const why = whyWords(text, release, zone);
    // Who else could: their name says whom to ask.
    const whose = release.allowed.length === 0 && cancelled === null;
    return [why, ...(whose ? [text('documentOnlyDoctor', { name: doctor.name })] : [])]
      .filter((said) => said !== '')
      .join(' · ');
  };
  return (
    <PapersPanel
      {...rest}
      testId={older ? 'release-older' : 'release-documents'}
      title={text(older ? 'olderTitle' : 'documentsTitle')}
      caption={text(older ? 'olderText' : 'documentsText', { sex: patient.sex })}
      rows={documents.map((document) => ({
        id: document.id,
        kind: 'document',
        icon: document.kind === 'prescription' ? 'medicines' : 'file-text',
        title: listTitle(words, document),
        about: aboutOf(document),
        note: noteOf(document),
        cancelled: document.cancelled !== null,
        release: document.release,
      }))}
    />
  );
}

export function AttachmentsPanel({
  attachments,
  ...rest
}: PapersProps & { attachments: readonly ReleasedAttachment[] }) {
  const text = useClinicAppText();
  const clinical = useClinicalText();
  const zone = rest.visit.timeZone;
  const doctor = attachments.some((a) => a.release.allowed.length > 0);
  return (
    <PapersPanel
      {...rest}
      testId="release-attachments"
      title={text('attachmentsTitle')}
      caption={text(doctor ? 'attachmentsText' : 'attachmentsTextRead')}
      rows={attachments.map((file) => ({
        id: file.id,
        kind: 'attachment',
        icon: 'file-text',
        title: `${clinical(FILE_WORD[file.type])} · ${fullDate(file.paperDate)}`,
        about: text('addedBy', {
          name: file.uploadedBy.name,
          at: momentWords(text, file.uploadedAt, zone),
        }),
        note: whyWords(text, file.release, zone),
        cancelled: false,
        release: file.release,
      }))}
    />
  );
}
