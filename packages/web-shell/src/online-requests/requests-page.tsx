// «طلبات الحجز» (slice A-11a-05), as the owner approved `A11Requests` on 2026-12-24: the bookings from
// the internet that wait for the clinic, soonest end first, each accepted in one press or refused with
// one of four reasons. A colleague who was first is named and the list is read again; a chart like an
// older one is compared first, and the request keeps waiting.
import { Button, Callout, Card, EmptyState } from '@shifa/ui';
import { useState } from 'react';
import { AppFrame } from '../account/app-frame.tsx';
import { useSignedIn } from '../account/data.ts';
import { DEFAULT_ZONE, useOnline } from '../appointments/book/use-booking.ts';
import { useWorkingBranch } from '../appointments/branch.ts';
import { useAppointmentText } from '../appointments/text.ts';
import { PageDenied, PageFailed, PageLoading } from '../clinical/printing/page-parts.tsx';
import { isSupport } from '../guard.ts';
import { useCommand } from '../messaging/data.ts';
import { useNow } from '../messaging/reception-frame.tsx';
import { holds } from '../patients/data.ts';
import { useShell } from '../providers.tsx';
import { CompareDialog } from './compare-dialog.tsx';
import { type DeclineReason, type OnlineRequest, useRequests, useReread } from './data.ts';
import { DeclineDialog } from './decline-dialog.tsx';
import { RequestRow } from './request-row.tsx';
import { type Said, SaidCallout } from './said.tsx';
import { useRequestText, whenOf } from './text.ts';

/** The answers, one at a time; whatever came back, the list is then read again. */
function useAnswer(tenantId: string, say: (said: Said) => void) {
  const { shell } = useShell();
  const reread = useReread(tenantId);
  const { busy, send } = useCommand();
  const [answering, setAnswering] = useState<string | null>(null);
  async function answer(request: OnlineRequest, reason: DeclineReason | null): Promise<void> {
    const path = { params: { path: { appointmentId: request.appointmentId } } };
    const expectedUpdatedAt = request.updatedAt;
    setAnswering(request.appointmentId);
    const outcome = await send(
      (commandId) =>
        reason === null
          ? shell.api.POST('/booking/requests/{appointmentId}/accept', {
              ...path,
              body: { commandId, expectedUpdatedAt },
            })
          : shell.api.POST('/booking/requests/{appointmentId}/decline', {
              ...path,
              body: { commandId, expectedUpdatedAt, reason },
            }),
      `${request.appointmentId} ${reason ?? 'accept'} ${expectedUpdatedAt}`,
    );
    if (outcome.kind === 'ok') {
      say(reason === null ? { kind: 'accepted', request } : { kind: 'declined', request });
    } else {
      if (outcome.code === 'busy') return;
      say({ kind: 'refused', request, code: outcome.code, handled: outcome.handled });
      if (outcome.code === 'network') return;
    }
    await reread();
  }
  return { answer, busy: busy ? answering : null };
}

function Requests({ tenantId, readOnly }: { tenantId: string; readOnly: boolean }) {
  const text = useRequestText();
  const days = useAppointmentText();
  const list = useRequests(tenantId, useWorkingBranch());
  const online = useOnline();
  const now = useNow();
  const [said, say] = useState<Said | null>(null);
  const [declining, setDeclining] = useState<OnlineRequest | null>(null);
  const [comparing, setComparing] = useState<OnlineRequest | null>(null);
  const { answer, busy } = useAnswer(tenantId, say);
  const clock = { zone: DEFAULT_ZONE, now };
  const requests = list.data?.pages.flatMap((page) => page.items);

  let body = <PageLoading />;
  if (requests === undefined) {
    if (list.isError) {
      body = <PageFailed title={text('failedTitle')} retry={() => void list.refetch()} />;
    }
  } else if (requests.length === 0) {
    body = (
      <EmptyState
        icon="calendar"
        headingLevel={2}
        title={text('emptyTitle')}
        description={text('emptyText')}
      />
    );
  } else {
    body = (
      <Card className="gap-0 overflow-hidden p-0">
        <ul
          aria-label={text('listLabel')}
          className="m-0 flex list-none flex-col divide-y divide-border-default p-0"
        >
          {requests.map((request) => (
            <RequestRow
              key={request.appointmentId}
              request={request}
              clock={clock}
              locked={readOnly || !online || (busy !== null && busy !== request.appointmentId)}
              busy={busy === request.appointmentId && declining === null}
              onAccept={() => void answer(request, null)}
              onDecline={() => {
                setDeclining(request);
              }}
              onCompare={() => {
                setComparing(request);
              }}
            />
          ))}
        </ul>
      </Card>
    );
  }

  return (
    <>
      {readOnly && (
        <Callout tone="info" title={text('supportTitle')}>
          {text('supportText')}
        </Callout>
      )}
      {!online && (
        <Callout tone="warning" icon="wifi-slash" title={text('offlineTitle')}>
          {text('offlineText')}
        </Callout>
      )}
      <SaidCallout said={said} clock={clock} />
      {body}
      {list.hasNextPage && (
        <Button
          className="self-start"
          loading={list.isFetchingNextPage}
          onClick={() => void list.fetchNextPage()}
        >
          {text('more')}
        </Button>
      )}
      {declining !== null && (
        <DeclineDialog
          about={text('declineAbout', {
            name: declining.person.name ?? text('nameHidden'),
            when: whenOf(text, days, declining, clock),
          })}
          move={declining.kind === 'move'}
          busy={busy !== null}
          onDecline={(reason) => {
            void answer(declining, reason).then(() => {
              setDeclining(null);
            });
          }}
          onClose={() => {
            setDeclining(null);
          }}
        />
      )}
      {comparing !== null && (
        <CompareDialog
          tenantId={tenantId}
          patientId={comparing.person.patientId}
          onClose={() => {
            setComparing(null);
          }}
          onDone={(outcome) => {
            setComparing(null);
            say({ kind: 'compared', outcome });
          }}
        />
      )}
    </>
  );
}

export function OnlineRequestsPage() {
  const text = useRequestText();
  const session = useSignedIn();
  const support = isSupport(session);
  const open = holds(session, 'booking.requests.decide') || support;
  return (
    <AppFrame current="requests" title={text('title')} description={text('text')}>
      {open ? (
        <Requests tenantId={session?.tenantId ?? ''} readOnly={support} />
      ) : (
        <PageDenied title={text('deniedTitle')} text={text('deniedText')} />
      )}
    </AppFrame>
  );
}
