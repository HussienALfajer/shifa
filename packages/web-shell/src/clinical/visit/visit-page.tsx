// «الزيارة» at `/visits/:id` (slice A-07-11; `A07Visit`; spec A-07 criteria 1, 28, 29, 41): read once per
// opening (each read is audited), live from the visit's own channel, and one page for each way it
// can fail: not there or not this member's to see, no permission for clinical content, no answer.
import {
  Button,
  Card,
  CardBody,
  EmptyState,
  RecordHeader,
  SkeletonGroup,
  SkeletonText,
} from '@shifa/ui';
import { useNavigate, useParams } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { AppFrame } from '../../account/app-frame.tsx';
import { useSignedIn } from '../../account/data.ts';
import { useBelowDesktop } from '../../auth/media.ts';
import { holds } from '../../patients/data.ts';
import { RealtimeProvider, useShellRealtimeToken } from '../../realtime/index.ts';
import { useVisit, VisitDenied, VisitMissing } from '../data.ts';
import { KeptText } from '../device/kept-text.tsx';
import { useClinicalText } from '../text.ts';
import { VisitView } from './visit-view.tsx';

export function VisitPage() {
  const params: Record<string, string | undefined> = useParams({ strict: false });
  const id = params['id'] ?? '';
  // The next patient's visit starts afresh: nothing of the last one kept.
  return <OneVisit key={id} id={id} />;
}

function Whole({ children }: { children: ReactNode }) {
  return (
    <Card>
      <CardBody>{children}</CardBody>
    </Card>
  );
}

function Loading() {
  const text = useClinicalText();
  const compact = useBelowDesktop();
  return (
    <SkeletonGroup label={text('loading')} className="flex flex-col gap-5">
      <RecordHeader title="" loading loadingLabel={text('loading')} compact={compact} />
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardBody>
            <SkeletonText lines={8} />
          </CardBody>
        </Card>
        <Card>
          <CardBody>
            <SkeletonText lines={6} />
          </CardBody>
        </Card>
      </div>
    </SkeletonGroup>
  );
}

function OneVisit({ id }: { id: string }) {
  const text = useClinicalText();
  const navigate = useNavigate();
  const session = useSignedIn();
  const tenantId = session?.tenantId ?? '';
  const visit = useVisit(tenantId, id);
  const fetchToken = useShellRealtimeToken(id);
  const refetch = async () => {
    const read = await visit.refetch();
    return read.isError ? null : (read.data ?? null);
  };

  // Told at a later read too: the clinical content leaves the screen with the right to see it.
  let gone: ReactNode = null;
  if (visit.error instanceof VisitDenied)
    gone = (
      <Whole>
        <EmptyState
          icon="eye-slash"
          size="page"
          headingLevel={1}
          title={text('deniedTitle')}
          description={text('deniedText')}
        />
      </Whole>
    );
  else if (visit.error instanceof VisitMissing)
    gone = (
      <Whole>
        <EmptyState
          icon="magnifying-glass"
          size="page"
          headingLevel={1}
          title={text('missingTitle')}
          description={text('missingText')}
          actions={
            holds(session, 'patients.view') && (
              <Button variant="primary" onClick={() => void navigate({ to: '/patients' })}>
                {text('backToPatients')}
              </Button>
            )
          }
        />
      </Whole>
    );

  let body: ReactNode;
  if (visit.data)
    body = <VisitView tenantId={tenantId} visit={visit.data} refetch={refetch} gone={gone} />;
  else if (gone !== null)
    body = (
      <div className="flex flex-col gap-5">
        {gone}
        <KeptText visitId={id} />
      </div>
    );
  else if (visit.isError)
    body = (
      <Whole>
        <EmptyState
          icon="warning"
          size="page"
          headingLevel={1}
          title={text('failedTitle')}
          description={text('failedText')}
          actions={
            <Button variant="primary" onClick={() => void visit.refetch()}>
              {text('retry')}
            </Button>
          }
        />
      </Whole>
    );
  else body = <Loading />;

  const own = visit.data?.own === true && visit.data.appointment !== null;
  return (
    <AppFrame current={own ? 'myQueue' : 'patients'} title="" description="" sticks>
      <RealtimeProvider fetchToken={fetchToken} off={(session?.branchId ?? null) === null}>
        {body}
      </RealtimeProvider>
    </AppFrame>
  );
}
