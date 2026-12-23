// «بانتظار التوقيع» at `/visits/unsigned` (slice A-07-12; drawing `A07Unsigned`; spec A-07 criteria 21, 42;
// gaps 8, 13, 14): a doctor's own list under «دوري»'s tabs, and the owner's counts by doctor. Who is
// both has both; anyone else is told whose the page is.
import {
  Button,
  Callout,
  Card,
  CardBody,
  EmptyState,
  SkeletonGroup,
  SkeletonText,
} from '@shifa/ui';
import type { ReactNode } from 'react';
import { AppFrame } from '../../account/app-frame.tsx';
import { useSignedIn } from '../../account/data.ts';
import { useOnline } from '../../appointments/book/use-booking.ts';
import { holds } from '../../patients/data.ts';
import { RealtimeProvider, useShellRealtimeToken } from '../../realtime/index.ts';
import { opensVisits } from '../data.ts';
import { useClinicalText } from '../text.ts';
import { ByDoctor } from './by-doctor.tsx';
import { useUnsigned, useUnsignedSignal } from './data.ts';
import { OwnList } from './own-list.tsx';
import { MineTabs } from './tabs.tsx';

/** Reads the list again when an addendum or another device changed it. */
function Heard({ onChange }: { onChange: () => void }) {
  useUnsignedSignal(true, onChange);
  return null;
}

export function UnsignedPage() {
  const text = useClinicalText();
  const fetchToken = useShellRealtimeToken();
  const session = useSignedIn();
  const online = useOnline();
  const tenantId = session?.tenantId ?? '';
  const mine = opensVisits(session);
  const owner = holds(session, 'clinical.setup.manage');
  const read = useUnsigned(tenantId, mine);
  const refetch = async () => {
    const answer = await read.refetch();
    return answer.isError ? null : (answer.data ?? null);
  };

  let own: ReactNode = null;
  if (mine) {
    if (read.data)
      own = <OwnList tenantId={tenantId} lists={read.data} online={online} refetch={refetch} />;
    else if (read.isError)
      own = (
        <Card>
          <CardBody>
            <EmptyState
              icon="warning"
              headingLevel={2}
              title={text('unsignedFailed')}
              description={text('failedText')}
              actions={
                <Button variant="primary" onClick={() => void read.refetch()}>
                  {text('retry')}
                </Button>
              }
            />
          </CardBody>
        </Card>
      );
    else
      own = (
        <Card>
          <CardBody>
            <SkeletonGroup label={text('unsignedLoading')}>
              <SkeletonText lines={6} />
            </SkeletonGroup>
          </CardBody>
        </Card>
      );
  }
  return (
    <AppFrame
      current={mine ? 'myQueue' : 'settings'}
      title={mine ? '' : text('unsignedOwnerTitle')}
      description={mine ? '' : text('unsignedOwnerText')}
    >
      {mine && (
        // The tabs stand over the title, as on «دوري».
        <>
          <MineTabs
            current="unsigned"
            unsigned={read.data?.overdue.length ?? null}
            addenda={read.data?.newAddenda.length ?? null}
          />
          <div className="flex min-w-0 flex-col gap-1">
            <h1 className="m-0 text-heading-md leading-heading font-semibold">
              {text('unsigned')}
            </h1>
            <p className="m-0 text-data leading-body text-text-muted">{text('unsignedText')}</p>
          </div>
        </>
      )}
      {mine && !online && (
        <Callout tone="warning" icon="wifi-slash" title={text('offlineTitle')}>
          {text('unsignedOffline')}
        </Callout>
      )}
      {mine && (
        <RealtimeProvider fetchToken={fetchToken} off={(session?.branchId ?? null) === null}>
          <Heard onChange={() => void read.refetch()} />
        </RealtimeProvider>
      )}
      {own}
      {owner && <ByDoctor tenantId={tenantId} />}
      {session !== undefined && !mine && !owner && (
        <Card>
          <CardBody>
            <EmptyState
              icon="info"
              headingLevel={2}
              title={text('unsignedDeniedTitle')}
              description={text('unsignedDeniedText')}
            />
          </CardBody>
        </Card>
      )}
    </AppFrame>
  );
}
