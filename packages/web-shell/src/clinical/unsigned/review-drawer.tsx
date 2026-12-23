// «مراجعة» from «بانتظار التوقيع» (slice A-07-12; `A07Unsigned` state `review`; improvement 9; spec A-07
// criteria 19, 21, 42): the whole visit read only, and «توقيع» of exactly what is shown, with what
// signing does said over the button. One that changed meanwhile is shown again, never signed
// unseen. «التالية» goes on in the list's order, and so does signing (criterion 42); «توقيع» of the
// one that came by itself waits a moment, so a second press never signs a visit nobody read.
import {
  Badge,
  Button,
  Callout,
  Drawer,
  DrawerContent,
  Icon,
  NoteSection,
  SkeletonGroup,
  SkeletonText,
} from '@shifa/ui';
import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { useEffect, useState } from 'react';
import { buttonLinkClass } from '../../admin/button-link.tsx';
import { useOnline } from '../../appointments/book/use-booking.ts';
import { wallClock } from '../../appointments/time.ts';
import { useIsPhone } from '../../auth/media.ts';
import { useShell } from '../../providers.tsx';
import { clinicalResult, useVisit, type Visit, VisitDenied, VisitMissing } from '../data.ts';
import { nameOf } from '../diagnosis/model.ts';
import { CERTAINTY_WORD } from '../diagnosis/picker.tsx';
import { dateOn, momentOn, SIDE_WORD, sectionTitle, useClinicalText } from '../text.ts';
import { signingWords } from '../visit/visit-bar.tsx';
import { VisitAlerts } from '../visit/visit-head.tsx';
import { lineOf, VITAL_WORD, type VitalsSet } from '../vitals/model.ts';
import { OffBadge } from '../vitals/vital-field.tsx';
import { ageWords, type UnsignedVisit } from './data.ts';

const COMPLAINT = 'chief_complaint';
const SECOND_PRESS_MS = 800;

function Fact({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1 border-t border-border-default py-3 first:border-t-0">
      <dt className="text-caption leading-body text-text-muted">{name}</dt>
      <dd className="m-0 flex flex-col gap-1 text-data leading-body">{children}</dd>
    </div>
  );
}

/** One set in a line, its time, and what is out of range in words with the arrow. */
function SetLine({ set, visit }: { set: VitalsSet; visit: Visit }) {
  const text = useClinicalText();
  const off = (Object.keys(set.marks) as (keyof typeof set.marks)[]).flatMap((vital) => {
    const mark = set.marks[vital];
    return mark === 'high' || mark === 'low' ? [{ vital, mark }] : [];
  });
  return (
    <span data-testid="review-vitals" className="flex flex-col gap-1">
      <bdi dir="ltr" className="self-start font-medium tabular-nums">
        {lineOf(set.values)}
      </bdi>
      <span className="flex flex-wrap items-center gap-2 text-caption leading-body text-text-muted">
        <span className="tabular-nums">{momentOn(set.takenAt, visit)}</span>
        {off.map(({ vital, mark }) => (
          <OffBadge key={vital} off={mark}>
            {`${text(vital === 'bmi' ? 'vitalBmi' : VITAL_WORD[vital])} ${text(
              mark === 'high' ? 'vitalHigh' : 'vitalLow',
            )}`}
          </OffBadge>
        ))}
      </span>
    </span>
  );
}

function VisitSummary({ visit }: { visit: Visit }) {
  const text = useClinicalText();
  const written = visit.sections.filter((s) => s.text.trim() !== '' || s.linkId === COMPLAINT);
  return (
    <>
      {visit.alerts.length > 0 && <VisitAlerts visit={visit} />}
      <div className="flex flex-col">
        {written.map((s) => (
          <NoteSection
            key={s.linkId}
            readOnly
            title={sectionTitle(text, s.linkId)}
            value={s.text}
            emptyText={text('sectionEmpty')}
          />
        ))}
      </div>
      <dl className="m-0 flex flex-col">
        <Fact name={text('diagnosis')}>
          {visit.diagnoses.length === 0
            ? text('reviewDiagnosisNone')
            : visit.diagnoses.map((d) => (
                <span key={d.id} className="flex flex-wrap items-center gap-2">
                  <b className="font-medium">{nameOf(d)}</b>
                  {d.list !== null && <bdi dir="ltr">{d.list.code}</bdi>}
                  {d.laterality !== null && <span>{text(SIDE_WORD[d.laterality])}</span>}
                  <span className="text-caption text-text-muted">
                    {text(CERTAINTY_WORD[d.certainty])}
                    {d.status === 'resolved' && ` · ${text('diagnosisResolved')}`}
                  </span>
                </span>
              ))}
        </Fact>
        <Fact name={text('reviewVitals')}>
          {/* Every set: signing locks them all, not the newest alone. */}
          {visit.vitals.length === 0
            ? text('reviewVitalsNone')
            : visit.vitals.map((set) => <SetLine key={set.id} set={set} visit={visit} />)}
        </Fact>
        <Fact name={text('services')}>
          {visit.services.length === 0
            ? text('reviewServicesNone')
            : visit.services.map((s) => (
                <span key={s.invoiceLineId}>
                  <b className="font-medium">{s.name}</b>
                  {s.quantity > 1 && ` · ${text('serviceQuantity', { count: s.quantity })}`}
                </span>
              ))}
        </Fact>
        {visit.attachments.length > 0 && (
          <Fact name={text('reviewFiles')}>
            {text('reviewFilesCount', { count: visit.attachments.length })}
          </Fact>
        )}
      </dl>
    </>
  );
}

type Failure = 'stale' | 'failed' | 'empty';

function SignPart({
  visit,
  ready,
  online,
  busy,
  after,
  onSign,
}: {
  visit: Visit;
  ready: boolean;
  online: boolean;
  busy: boolean;
  /** It came by itself after another was signed. */
  after: boolean;
  onSign: () => void;
}) {
  const text = useClinicalText();
  const [waiting, setWaiting] = useState(after);
  useEffect(() => {
    if (!after) return undefined;
    const timer = setTimeout(() => {
      setWaiting(false);
    }, SECOND_PRESS_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [after]);
  return (
    <>
      <p className="m-0 basis-full text-caption leading-body text-text-muted">
        {!online
          ? text('unsignedOffline')
          : ready
            ? signingWords(text, visit)
            : text('refusedSign')}
      </p>
      <Button
        variant="primary"
        startIcon="check"
        loading={busy}
        disabled={!online || !ready || waiting}
        onClick={onSign}
      >
        {text('sign')}
      </Button>
    </>
  );
}

export function ReviewDrawer({
  tenantId,
  item,
  place,
  after,
  onNext,
  onSigned,
  onChanged,
  onClose,
}: {
  tenantId: string;
  item: UnsignedVisit;
  /** Where the visit after this one stands in the list; null after the last. */
  place: { index: number; total: number } | null;
  /** Opened by signing the one before it. */
  after: boolean;
  onNext: () => void;
  onSigned: () => void;
  /** The list is older than the server's (signed or deleted elsewhere). */
  onChanged: () => void;
  onClose: () => void;
}) {
  const text = useClinicalText();
  const online = useOnline();
  const phone = useIsPhone();
  const { shell } = useShell();
  const read = useVisit(tenantId, item.visitId);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<Failure | null>(null);
  const visit = read.data;
  const gone = read.error instanceof VisitMissing || read.error instanceof VisitDenied;
  const complaint = visit?.sections.find((s) => s.linkId === COMPLAINT)?.text.trim() ?? '';
  const ready = visit !== undefined && (complaint !== '' || visit.diagnoses.length > 0);
  const words = { stale: 'staleText', failed: 'signFailed', empty: 'refusedSignText' } as const;

  const sign = async () => {
    if (!visit) return;
    setBusy(true);
    setFailure(null);
    const result = await clinicalResult(() =>
      shell.api.POST('/clinical/visits/{id}/sign', {
        params: { path: { id: visit.id } },
        body: { expectVersion: visit.version, expectServices: visit.servicesVersion },
      }),
    );
    if (result.kind === 'ok' || (result.kind === 'refused' && result.code === 'visit_signed')) {
      onSigned();
      return;
    }
    if (result.kind === 'refused' && result.status !== 429) {
      const reason = result.reasons.includes('empty_visit') ? 'empty' : 'stale';
      await read.refetch();
      setFailure(reason);
    } else setFailure('failed');
    setBusy(false);
  };

  return (
    <Drawer
      open
      side={phone ? 'bottom' : 'end'}
      size="wide"
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
    >
      <DrawerContent
        data-testid="review"
        title={text('reviewTitle', { name: item.patient.displayName })}
        description={
          visit === undefined
            ? `${item.visitType} · ${ageWords(text, item.ageHours)}`
            : text('reviewMeta', {
                date: dateOn(visit.createdAt, visit.timeZone),
                time: wallClock(visit.createdAt, visit.timeZone),
                type: visit.visitType.name,
                age: ageWords(text, item.ageHours),
              })
        }
        closeLabel={text('close')}
      >
        <div className="flex flex-1 flex-col gap-4">
          {failure !== null && (
            <Callout
              data-testid="review-problem"
              tone={failure === 'stale' ? 'warning' : 'danger'}
              title={text(failure === 'stale' ? 'staleTitle' : 'refusedSignTitle')}
            >
              {text(words[failure])}
            </Callout>
          )}
          {visit !== undefined && !gone && <VisitSummary visit={visit} />}
          {gone && (
            <Callout
              tone="warning"
              title={text('missingTitle')}
              action={
                <Button variant="secondary" size="sm" onClick={onChanged}>
                  {text('close')}
                </Button>
              }
            >
              {text('missingText')}
            </Callout>
          )}
          {read.isError && !gone && visit === undefined && (
            <Callout
              tone="danger"
              title={text('failedTitle')}
              action={
                <Button variant="secondary" size="sm" onClick={() => void read.refetch()}>
                  {text('retry')}
                </Button>
              }
            >
              {text('failedText')}
            </Callout>
          )}
          {read.isPending && (
            <SkeletonGroup label={text('loading')}>
              <SkeletonText lines={8} />
            </SkeletonGroup>
          )}
        </div>
        <div className="sticky bottom-0 -mx-6 -mb-6 flex flex-wrap items-center gap-3 border-t border-border-default bg-bg-surface px-6 py-4">
          {visit !== undefined && !gone && visit.signed === null && (
            <SignPart
              visit={visit}
              ready={ready}
              online={online}
              busy={busy}
              after={after}
              onSign={() => void sign()}
            />
          )}
          {visit?.state === 'signed' && <Badge tone="success">{text('stateSigned')}</Badge>}
          <Link
            to="/visits/$id"
            params={{ id: item.visitId }}
            className={buttonLinkClass('secondary')}
          >
            <Icon name="pencil" />
            {text('reviewEdit')}
          </Link>
          <span className="flex-1" />
          {place !== null && (
            <Button
              variant="ghost"
              endIcon="arrow-forward"
              disabled={busy || !online}
              onClick={onNext}
            >
              {text('reviewNext', place)}
            </Button>
          )}
        </div>
      </DrawerContent>
    </Drawer>
  );
}
