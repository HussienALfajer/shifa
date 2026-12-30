// A consent that is kept, over the whole screen (slice B-02-10; spec B-02c criteria 8, 10, 15, 16;
// design/screens/dental-plans/view, view-paper, view-withdrawn, view-cancelled): the paper as it was read
// and signed, or the photo of one signed by hand, and what may still happen to it. Opening it is one
// audited read of the consent and one of its paper.
import {
  Badge,
  Button,
  Callout,
  DescriptionList,
  Dialog,
  DialogContent,
  EmptyState,
  SkeletonGroup,
  SkeletonText,
} from '@shifa/ui';
import { type ReactNode, useCallback, useMemo, useState } from 'react';
import { useOnline } from '../../appointments/book/use-booking.ts';
import { fullDate } from '../../appointments/time.ts';
import { useIsPhone } from '../../auth/media.ts';
import type { ShellClient } from '../../client.ts';
import { ViewerRelease } from '../../patient-app/release/issue-part.tsx';
import { useShell } from '../../providers.tsx';
import { RecordDenied } from '../chart/data.ts';
import { type DocumentView, useDocument, useDocumentChanges } from '../documents/data.ts';
import { PaperPreview } from '../documents/paper.tsx';
import { numberWords, useDocumentText } from '../documents/text.ts';
import { usePrintDocument } from '../documents/use-print.ts';
import { type Opened, openAttachment } from '../files/data.ts';
import { useOpened, ViewerStage } from '../files/viewer-stage.tsx';
import { usePlanWords } from '../plans/place.ts';
import { type Said, SaidCallout } from '../plans/said.tsx';
import { listed } from '../teeth/text.ts';
import { type Consent, useConsentRead } from './data.ts';
import { CancelConsentDialog, WithdrawDialog } from './ends.tsx';
import type { ConsentsOf } from './place.ts';
import { type ConsentsText, useConsentsText } from './text.ts';
import { TextReading } from './texts/versions.tsx';
import { consentStanding, type Standing } from './words.ts';

/** Its patient said no, also where that was cancelled since. */
const isRefusal = ({ state, signedOn }: Consent) =>
  state === 'refused' || (state === 'cancelled' && signedOn === null);
const isLive = ({ state }: Consent) => state === 'signed' || state === 'on_paper';

/** Of its own title: what was signed is told apart from what became of it. */
function standingOf(text: ConsentsText, consent: Consent): Standing {
  if (consent.state === 'signed') return { tone: 'success', words: text('viewSigned') };
  if (consent.state === 'cancelled') return { tone: 'neutral', words: text('viewCancelled') };
  if (consent.state === 'refused' && consent.number !== null)
    return { tone: 'danger', words: text('viewRefused') };
  return consentStanding(text, consent);
}

/** The file does not say what it is before it is here. */
async function openPhoto(
  api: ShellClient['api'],
  id: string,
  signal: AbortSignal,
): Promise<Opened & { pdf?: boolean }> {
  const opened = await openAttachment(api, { id, mime: 'image/jpeg' }, signal);
  if (opened.kind !== 'file') return opened;
  const pdf = (await opened.blob.slice(0, 5).text()) === '%PDF-';
  return pdf
    ? { kind: 'file', blob: new Blob([opened.blob], { type: 'application/pdf' }), pdf }
    : opened;
}

function PhotoOfPaper({ id, name }: { id: string; name: string }) {
  const { shell } = useShell();
  const { loaded, again } = useOpened(
    id,
    useCallback((signal) => openPhoto(shell.api, id, signal), [shell, id]),
  );
  return (
    // On a phone it stands above the facts, large enough to be read.
    <div className="flex h-(--shifa-width-100) min-w-0 shrink-0 md:h-auto md:min-h-0 md:flex-1">
      <ViewerStage
        pdf={'pdf' in loaded && loaded.pdf === true}
        pages={null}
        {...{ name, loaded, onAgain: again }}
      />
    </div>
  );
}

function PaperOf({ view, text }: { view: DocumentView; text: ConsentsText }) {
  const words = useDocumentText('dental_consent');
  const { page, images } = view;
  const paper = useMemo(() => ({ page, images }), [page, images]);
  return (
    <div className="flex min-w-0 flex-1 flex-col items-center p-3 md:overflow-y-auto md:p-5">
      <PaperPreview paper={paper} label={text('viewPaper')} caption={words('issuedCaption')} wide />
    </div>
  );
}

function Facts({ consent, of }: { consent: Consent; of: ConsentsOf }) {
  const text = useConsentsText(of.patient.sex);
  const { at } = usePlanWords(of.patient);
  const { items, signedBy } = consent;
  const signer = (): string | null => {
    if (consent.number === null) return null;
    if (signedBy === null) return text('viewOnPhoto');
    if (signedBy.relation === null) return text('viewPatient');
    const { name, relation } = signedBy;
    return text('viewSignerKin', { name, kin: text(`kin_${relation}`) });
  };
  const who = signer();
  const places = items.flatMap((i) => (i.teeth.length === 0 && i.area === null ? [] : [at(i)]));
  const day = consent.signedOn ?? consent.on;
  const row = (id: string, label: string, value: string | null, dir?: 'rtl') =>
    value === null || value === '' ? [] : [{ id, label, value: <bdi dir={dir}>{value}</bdi> }];
  return (
    <DescriptionList
      aria-label={text('viewPaper')}
      sections={[
        {
          id: 'facts',
          rows: [
            ...row('what', text('viewTreatment'), listed([...new Set(items.map((i) => i.name))])),
            ...row('where', text('viewTooth'), listed(places), 'rtl'),
            ...row('who', text(isRefusal(consent) ? 'viewRefuser' : 'viewSigner'), who),
            ...row('day', text('viewDay'), day === null ? null : fullDate(day)),
            ...row('with', text('viewWith'), consent.presentName),
            ...(consent.presentName === null
              ? row('dentist', text('viewDentist'), consent.dentistName)
              : []),
            ...(isLive(consent)
              ? row(
                  'until',
                  text('viewUntil'),
                  consent.validUntil === null ? text('viewNoLimit') : fullDate(consent.validUntil),
                )
              : []),
          ],
        },
      ]}
    />
  );
}

/** What became of it since: it stands above what can still be done. */
function Since({ consent, text }: { consent: Consent; text: ConsentsText }) {
  const { state, on, reason, photoId } = consent;
  const date = on === null ? '' : fullDate(on);
  if (state === 'withdrawn')
    return (
      <Callout tone="warning">
        {text('viewWithdrawn', { date })}
        {reason !== null && <> {text('viewReason', { reason })}</>}
      </Callout>
    );
  if (state === 'cancelled')
    return (
      <Callout tone="warning">{text('viewCancelledOn', { date, reason: reason ?? '' })}</Callout>
    );
  if (state === 'refused')
    return (
      <Callout tone="warning">
        {text('viewRefusedOn', { date })}
        {reason !== null && <> {text('viewSaid', { reason })}</>}
      </Callout>
    );
  if (state === 'on_paper' && photoId === null)
    return <Callout tone="warning">{text('viewUnseen')}</Callout>;
  return null;
}

type Asking = 'withdraw' | 'cancel' | null;
interface OpenedProps {
  consent: Consent;
  of: ConsentsOf;
  onChanged: (consent: Consent) => void;
  onStale: (said: Said) => void;
}

/** Its paper is read beside it; `null`: a refusal that nobody signed has none. */
function WithPaper({ documentId, ...props }: OpenedProps & { documentId: string }) {
  const text = useConsentsText(props.of.patient.sex);
  const { tenantId } = props.of;
  const { data, isError, isFetching, refetch } = useDocument(tenantId, documentId);
  const changes = useDocumentChanges(tenantId, documentId);
  const printing = usePrintDocument();
  const words = useDocumentText('dental_consent');
  const online = useOnline();
  const { consent } = props;
  const paper =
    data !== undefined ? (
      <PaperOf view={data} text={text} />
    ) : isError && !isFetching ? (
      <div className="flex flex-1 items-center justify-center p-5" role="alert">
        <EmptyState
          icon="warning"
          title={text('viewFailed')}
          description={text('viewFailedText')}
          actions={
            <Button variant="primary" onClick={() => void refetch()}>
              {text('retry')}
            </Button>
          }
        />
      </div>
    ) : (
      <SkeletonGroup label={text('viewLoading')} className="block flex-1 p-5">
        <SkeletonText lines={10} />
      </SkeletonGroup>
    );
  return (
    <Sides
      {...props}
      main={
        consent.photoId === null ? (
          paper
        ) : (
          <PhotoOfPaper id={consent.photoId} name={text('viewPhoto')} />
        )
      }
      acts={
        data !== undefined && (
          <>
            {data.document.allowed.includes('print_document') && (
              <Button
                startIcon="printer"
                loading={printing.busy}
                disabled={!online}
                onClick={() =>
                  void printing.print(documentId, ({ printedAt }) => {
                    changes.printed(printedAt);
                  })
                }
              >
                {text('viewPrint')}
              </Button>
            )}
            {printing.problem !== null && (
              <p role="alert" className="m-0 text-data leading-body text-status-danger-fg">
                {words(printing.problem)}
              </p>
            )}
            <ViewerRelease
              {...{ tenantId, view: data, online }}
              // As drawn: beside a paper in full view «إظهار» does not say to whom.
              showWord={text('viewSend')}
            />
          </>
        )
      }
      onChanged={(next) => {
        // The paper carries what became of it from now on.
        void refetch();
        props.onChanged(next);
      }}
    />
  );
}

function Sides({
  consent,
  of,
  main,
  acts,
  onChanged,
  onStale,
}: OpenedProps & { main: ReactNode; acts?: ReactNode }) {
  const text = useConsentsText(of.patient.sex);
  const plans = usePlanWords(of.patient);
  const online = useOnline();
  const isPhone = useIsPhone();
  const [asking, setAsking] = useState<Asking>(null);
  const [reads, setReads] = useState(false);
  const close = () => {
    setAsking(null);
  };
  const ask = {
    ...{ consent, of, words: { text, plans }, online, onClose: close },
    onDone: (next: Consent) => {
      close();
      onChanged(next);
    },
    onStale: (said: Said) => {
      close();
      onStale(said);
    },
  };
  const facts = <Facts consent={consent} of={of} />;
  const words = isRefusal(consent) ? null : consent.text;
  return (
    <>
      {main}
      <aside
        aria-label={text('viewPaper')}
        className="flex shrink-0 flex-col gap-4 border-t border-border-default bg-bg-surface p-5 md:w-(--shifa-width-80) md:overflow-y-auto md:border-s md:border-t-0"
      >
        <Since consent={consent} text={text} />
        {/* On a phone what can be done stands first: below the facts nobody would look for it. */}
        {!isPhone && facts}
        {words !== null && (
          <Button
            startIcon="file-text"
            onClick={() => {
              setReads(true);
            }}
          >
            {text('draftRead')}
          </Button>
        )}
        {acts}
        {(['withdraw', 'cancel'] as const)
          .filter((a) => consent.allowed.includes(a))
          .map((a) => (
            <Button
              key={a}
              variant="ghost"
              disabled={!online}
              onClick={() => {
                setAsking(a);
              }}
            >
              {text(a === 'withdraw' ? 'viewWithdraw' : 'viewCancel')}
            </Button>
          ))}
        {isPhone && facts}
      </aside>
      {reads && words !== null && (
        <TextReading
          title={text('viewPaper')}
          words={words}
          line={
            consent.line === null ? null : { dentist: consent.dentistName, words: consent.line }
          }
          text={text}
          onClose={() => {
            setReads(false);
          }}
        />
      )}
      {asking === 'withdraw' && <WithdrawDialog {...ask} />}
      {asking === 'cancel' && <CancelConsentDialog {...ask} />}
    </>
  );
}

export function ConsentViewer({
  of,
  id,
  onChanged,
  onClose,
}: {
  of: ConsentsOf;
  id: string;
  /** Taken back or cancelled here: the lists behind it are out of date. */
  onChanged: (consent: Consent) => void;
  onClose: () => void;
}) {
  const text = useConsentsText(of.patient.sex);
  const read = useConsentRead(of.tenantId, id);
  const [written, setWritten] = useState<Consent | null>(null);
  const [stale, setStale] = useState<Said | null>(null);
  const { data } = read;
  const consent =
    written !== null && (data === undefined || written.version >= data.version) ? written : data;
  let body: ReactNode;
  if (consent !== undefined) {
    const props: OpenedProps = {
      ...{ consent, of },
      onChanged: (next) => {
        setStale(null);
        setWritten(next);
        onChanged(next);
      },
      onStale: (said) => {
        setStale(said);
        void read.refetch();
      },
    };
    body =
      consent.documentId === null ? (
        <Sides
          {...props}
          main={
            <div className="flex flex-1 items-center justify-center p-5">
              <EmptyState icon="file-text" title={text('viewUnsigned')} />
            </div>
          }
        />
      ) : (
        <WithPaper {...props} documentId={consent.documentId} />
      );
  } else if (read.isError && !read.isFetching) {
    const denied = read.error instanceof RecordDenied;
    body = (
      <div className="flex flex-1 items-center justify-center p-5" role="alert">
        <EmptyState
          icon={denied ? 'eye-slash' : 'warning'}
          title={text('viewFailed')}
          description={denied ? undefined : text('viewFailedText')}
          actions={
            denied ? undefined : (
              <Button variant="primary" onClick={() => void read.refetch()}>
                {text('retry')}
              </Button>
            )
          }
        />
      </div>
    );
  } else
    body = (
      <SkeletonGroup label={text('viewLoading')} className="block flex-1 p-5">
        <SkeletonText lines={10} />
      </SkeletonGroup>
    );
  const standing = consent === undefined ? null : standingOf(text, consent);
  const title =
    consent === undefined
      ? text('viewLoading')
      : consent.number === null
        ? text('viewBare')
        : text('viewTitle', { number: numberWords(consent.number) });
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        title={
          <span className="flex flex-wrap items-center gap-3">
            {title}
            {standing !== null && <Badge tone={standing.tone}>{standing.words}</Badge>}
          </span>
        }
        description={of.patient.displayName}
        closeLabel={text('close')}
        className="inset-0 m-0 h-dvh max-h-none w-full max-w-none gap-3 overflow-hidden rounded-none max-md:w-full max-md:max-w-none"
      >
        {stale !== null && <SaidCallout said={stale} />}
        <div
          data-testid="consent-viewer"
          className="flex min-h-0 flex-1 flex-col overflow-y-auto rounded-control border border-border-default bg-bg-app -outline-offset-2 focus-visible:outline-2 focus-visible:outline-border-focus md:flex-row md:overflow-hidden"
          {...{ role: 'region', tabIndex: 0, 'aria-label': title }}
        >
          {body}
        </div>
      </DialogContent>
    </Dialog>
  );
}
