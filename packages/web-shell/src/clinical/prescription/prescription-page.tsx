// «الوصفة» at `/visits/:id/prescriptions/:prescriptionId` (slice A-08-06; `A08Prescription`; spec A-08
// criterion 5): the draft and its visit, read once per opening (each read is audited), live from
// the visit's own channel; and one page for each way it can fail: no permission, not there, issued
// meanwhile, no answer.
import {
  Button,
  Card,
  CardBody,
  EmptyState,
  type IconName,
  RecordHeader,
  SkeletonGroup,
  SkeletonText,
} from '@shifa/ui';
import { useQueryClient } from '@tanstack/react-query';
import { Link, useParams } from '@tanstack/react-router';
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { AppFrame } from '../../account/app-frame.tsx';
import { useSignedIn } from '../../account/data.ts';
import { buttonLinkClass } from '../../admin/button-link.tsx';
import { RealtimeProvider, useShellRealtimeToken } from '../../realtime/index.ts';
import { useVisit, VisitDenied, VisitMissing, visitKey } from '../data.ts';
import { DocumentViewer } from '../documents/viewer.tsx';
import { NoDraft, usePrescription } from './data.ts';
import { useRxText } from './text.ts';
import { PrescriptionView } from './view.tsx';

export function PrescriptionPage() {
  const params: Record<string, string | undefined> = useParams({ strict: false });
  const id = params['prescriptionId'] ?? '';
  return <OnePrescription key={id} visitId={params['id'] ?? ''} id={id} />;
}

function Loading() {
  const text = useRxText();
  const card = (lines: number) => (
    <Card>
      <CardBody>
        <SkeletonText lines={lines} />
      </CardBody>
    </Card>
  );
  return (
    <SkeletonGroup label={text('loading')} className="flex flex-col gap-5">
      <RecordHeader title="" loading loadingLabel={text('loading')} compact />
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-3">
        <div className="lg:col-span-2">{card(8)}</div>
        {card(4)}
      </div>
    </SkeletonGroup>
  );
}

const GONE = {
  denied: { icon: 'eye-slash', title: 'deniedTitle', text: 'deniedText' },
  missing: { icon: 'magnifying-glass', title: 'missingTitle', text: 'missingText' },
  issued: { icon: 'check-circle', title: 'issuedTitle', text: 'issuedText' },
} as const satisfies Record<NoDraft['why'], { icon: IconName; title: string; text: string }>;

function Whole({
  icon,
  title,
  text,
  action,
}: {
  icon: IconName;
  title: string;
  text: string;
  action: ReactNode;
}) {
  return (
    <Card>
      <CardBody>
        <EmptyState
          icon={icon}
          size="page"
          headingLevel={1}
          title={title}
          description={text}
          actions={action}
        />
      </CardBody>
    </Card>
  );
}

const goneOf = (...errors: (Error | null)[]): NoDraft['why'] | null => {
  for (const error of errors) {
    if (error instanceof NoDraft) return error.why;
    if (error instanceof VisitDenied) return 'denied';
    if (error instanceof VisitMissing) return 'missing';
  }
  return null;
};

/** How long the signs of one change are gathered into one read. */
const GATHER_MS = 300;

function OnePrescription({ visitId, id }: { visitId: string; id: string }) {
  const text = useRxText();
  const session = useSignedIn();
  const tenantId = session?.tenantId ?? '';
  const draft = usePrescription(tenantId, id);
  const visit = useVisit(tenantId, visitId);
  const fetchToken = useShellRealtimeToken(visitId);
  const { refetch } = draft;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reread = useCallback(() => {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      timer.current = null;
      void refetch();
    }, GATHER_MS);
  }, [refetch]);
  useEffect(
    () => () => {
      if (timer.current !== null) clearTimeout(timer.current);
    },
    [],
  );
  // What was written, issued or deleted here is on the visit's own card: it is read again there.
  const queryClient = useQueryClient();
  useEffect(
    () => () => {
      void queryClient.invalidateQueries({ queryKey: visitKey(tenantId, visitId) });
    },
    [queryClient, tenantId, visitId],
  );
  const gone = goneOf(draft.error, visit.error);
  const back = (
    <Link to="/visits/$id" params={{ id: visitId }} className={buttonLinkClass('secondary')}>
      {text('backToVisit')}
    </Link>
  );
  let body: ReactNode;
  // A draft of another visit is not this address's.
  const page = draft.data?.prescription.visitId === visitId ? draft.data : undefined;
  // Issued meanwhile: its document is one press away.
  const issued = draft.error instanceof NoDraft ? draft.error.documentId : null;
  const [opened, setOpened] = useState(false);
  const pageOf = (why: NoDraft['why']) => (
    <>
      <Whole
        icon={GONE[why].icon}
        title={text(GONE[why].title)}
        text={text(GONE[why].text)}
        action={
          why === 'denied' ? undefined : (
            <>
              {issued !== null && (
                <Button
                  variant="primary"
                  startIcon="eye"
                  onClick={() => {
                    setOpened(true);
                  }}
                >
                  {text('issuedOpen')}
                </Button>
              )}
              {back}
            </>
          )
        }
      />
      {opened && issued !== null && (
        <DocumentViewer
          tenantId={tenantId}
          id={issued}
          openVisits={visit.data?.allowed.includes('write_prescription') === true ? [visitId] : []}
          onChanged={() => undefined}
          onClose={() => {
            setOpened(false);
          }}
        />
      )}
    </>
  );
  // The clinical content leaves the screen with the right to see it; a draft issued or deleted
  // elsewhere leaves it once nothing typed here would go with it.
  if (gone === 'denied') body = pageOf('denied');
  else if (page !== undefined && visit.data !== undefined)
    body = (
      <PrescriptionView
        tenantId={tenantId}
        page={page}
        readAt={draft.dataUpdatedAt}
        visit={visit.data}
        reread={reread}
        onAllergy={() => {
          void refetch();
        }}
        gone={gone === null ? null : pageOf(gone)}
      />
    );
  else if (gone !== null) body = pageOf(gone);
  else if (draft.data !== undefined && page === undefined) body = pageOf('missing');
  else if (draft.isError || visit.isError)
    body = (
      <Whole
        icon="warning"
        title={text('failedTitle')}
        text={text('failedText')}
        action={
          <Button
            variant="primary"
            onClick={() => {
              if (draft.isError) void draft.refetch();
              if (visit.isError) void visit.refetch();
            }}
          >
            {text('retry')}
          </Button>
        }
      />
    );
  else body = <Loading />;

  const own = visit.data?.own === true && visit.data.appointment !== null;
  return (
    <AppFrame current={own ? 'myQueue' : 'patients'} title="" description="">
      <RealtimeProvider fetchToken={fetchToken} off={(session?.branchId ?? null) === null}>
        {body}
      </RealtimeProvider>
    </AppFrame>
  );
}
