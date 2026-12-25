// What «طلبات الحجز» says above the list after an answer (slice A-11a-05; `A11Requests` states
// `accepted`, `declined`, `clash`, `gone`, `joined`): who was first when a colleague answered, and that
// the time ended when nobody did.
import { Callout } from '@shifa/ui';
import type { ReactNode } from 'react';
import { useAppointmentText } from '../appointments/text.ts';
import type { ComparedOutcome } from './compare-dialog.tsx';
import type { OnlineRequest, RequestHandled } from './data.ts';
import { agoOf, type Clock, useRequestText, whenOf } from './text.ts';

export type Said =
  | { kind: 'accepted'; request: OnlineRequest }
  | { kind: 'declined'; request: OnlineRequest }
  | { kind: 'compared'; outcome: ComparedOutcome }
  | {
      kind: 'refused';
      request: OnlineRequest;
      code: string;
      handled?: RequestHandled | undefined;
    };

export function SaidCallout({ said, clock }: { said: Said | null; clock: Clock }) {
  const text = useRequestText();
  const days = useAppointmentText();
  if (said === null) return null;
  if (said.kind === 'compared') {
    const { outcome } = said;
    return outcome.kind === 'joined' ? (
      <Callout tone="success" title={text('joinedTitle', { number: outcome.fileNumber })}>
        {text('joinedWaitsText')}
      </Callout>
    ) : (
      <Callout tone="success" title={text('keptTitle')}>
        {text('keptText')}
      </Callout>
    );
  }
  const { request } = said;
  const name = request.person.name ?? text('nameHidden');
  const move = request.kind === 'move';
  if (said.kind === 'accepted') {
    const when = whenOf(text, days, request, clock);
    return (
      <Callout tone="success" title={text('acceptedTitle', { name })}>
        {text('acceptedText', { when, doctor: request.doctor.name })}
      </Callout>
    );
  }
  if (said.kind === 'declined') {
    return (
      <Callout tone="success" title={text('declinedTitle', { name })}>
        {text(move ? 'declinedMoveText' : 'declinedText')}
      </Callout>
    );
  }
  const refused = (
    tone: 'info' | 'warning' | 'danger',
    icon: 'user' | 'clock' | 'warning' | 'wifi-slash',
    title: string,
    children: ReactNode,
  ) => (
    <Callout
      tone={tone}
      icon={icon}
      title={title}
      data-testid="request-refused"
      data-code={said.code}
    >
      {children}
    </Callout>
  );
  switch (said.code) {
    case 'request_handled': {
      const by = said.handled;
      if (by === undefined) {
        return refused('info', 'user', text('clashTitleNoName'), text('staleText'));
      }
      let title = text('clashTitleNoName');
      if (by.outcome === 'cancelled') title = text('clashTitlePatient');
      else if (by.byName !== null) title = text('clashTitle', { name: by.byName });
      const ago = agoOf(text, by.at, clock.now);
      return refused('info', 'user', title, text('clashText', { outcome: by.outcome, ago }));
    }
    case 'request_expired':
      return refused(
        'warning',
        'clock',
        text('goneTitle', { name }),
        text(move ? 'goneMoveText' : 'goneText'),
      );
    case 'original_closed':
      return refused(
        'warning',
        'warning',
        text('originalClosedTitle', { name }),
        text('originalClosedText'),
      );
    case 'stale':
      return refused('info', 'warning', text('staleTitle'), text('staleText'));
    case 'network':
      return refused('danger', 'wifi-slash', text('lostTitle'), text('lostText'));
    default:
      return refused('danger', 'warning', text('refusedTitle'), text('refusedText'));
  }
}
