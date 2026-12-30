// «في تطبيق المريض» of a plan (slice B-02-05; spec B-02a criterion 16; design/screens/dental-plans/send, newer,
// no-account): what the patient has of it, whether they opened or answered it, and sending the latest
// offer or taking it back. A new offer does not go by itself, and the server says who may do either.
import { Badge, type BadgeTone, Button, Card, CardBody, CardHeader } from '@shifa/ui';
import { addDays, dayIn, fullDate, todayIn, wallClock } from '../../appointments/time.ts';
import { isShown } from '../../patient-app/release/badges.tsx';
import type { Plan } from './draft.ts';
import type { PlansText } from './words.ts';

export type AppAsk = 'send' | 'withdraw';
type State = 'none' | 'kept' | 'sent' | 'opened' | 'answered' | 'newer' | 'withdrawn';

/** What the patient said, from their phone, of the offer they have. */
const answeredInApp = ({ app, answers }: Plan) =>
  answers.find((a) => a.how === 'app' && a.offerNumber === app.sentOffer);

function stateOf(plan: Plan): State {
  const { app, offer } = plan;
  if (!isShown(app)) return app.version === 0 ? 'none' : 'withdrawn';
  if (app.sentOffer !== offer?.number) return 'newer';
  if (app.state === 'waiting_account') return 'kept';
  if (answeredInApp(plan) !== undefined) return 'answered';
  return app.openedAt === null ? 'sent' : 'opened';
}

const BADGE = {
  none: null,
  kept: ['badgeKept', 'neutral'],
  sent: ['badgeSent', 'info'],
  opened: ['badgeOpened', 'success'],
  answered: ['badgeAnswered', 'success'],
  newer: ['badgeNewer', 'warning'],
  withdrawn: ['badgeWithdrawn', 'neutral'],
} as const satisfies Record<State, readonly [string, BadgeTone] | null>;

export function AppBadge({ plan, text }: { plan: Plan; text: PlansText }) {
  const look = BADGE[stateOf(plan)];
  return look && <Badge tone={look[1]}>{text(look[0])}</Badge>;
}

function stateWords(text: PlansText, plan: Plan, zone: string): string {
  const { app, dentist, items } = plan;
  const dayOf = (at: string) => {
    const [day, today] = [dayIn(at, zone), todayIn(zone)];
    if (day === today) return text('appToday');
    return day === addDays(today, -1) ? text('appYesterday') : fullDate(day);
  };
  const when = app.at === null ? '' : dayOf(app.at);
  switch (stateOf(plan)) {
    case 'none':
      if (app.allowed.includes('show')) return text('appNotSent');
      return text(dentist.active ? 'appNotSentRead' : 'appNotSentLeft');
    case 'kept':
      return text('appKept');
    case 'sent':
      return text('appSent', { when });
    case 'opened': {
      if (!items.some((i) => i.state === 'offered')) return text('appOpened', { when });
      // Some of it answered at the clinic, or nothing yet.
      const isAnswered = items.some((i) => i.state === 'accepted' || i.state === 'declined');
      return text(isAnswered ? 'appOpenedWaits' : 'appOpenedNone', { when });
    }
    case 'answered': {
      const at = answeredInApp(plan)?.at ?? '';
      return text('appAnswered', { date: fullDate(dayIn(at, zone)), time: wallClock(at, zone) });
    }
    case 'newer':
      return text(app.state === 'waiting_account' ? 'appNewerKept' : 'appNewer');
    case 'withdrawn':
      return text('appWithdrawn');
  }
}

/** How it stands, and what can be done about it; the same beside the plan and in a signed visit. */
export function InApp({
  plan,
  zone,
  text,
  disabled,
  onAsk,
}: {
  plan: Plan;
  zone: string;
  text: PlansText;
  /** Waiting for an answer, or without a connection. */
  disabled: boolean;
  /** Undefined: nothing is done from here now. */
  onAsk: ((what: AppAsk) => void) | undefined;
}) {
  const { allowed } = plan.app;
  const press = (what: AppAsk) => () => onAsk?.(what);
  return (
    <>
      <p className="m-0 text-caption leading-body text-text-muted">
        {stateWords(text, plan, zone)}
      </p>
      {onAsk !== undefined && allowed.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {allowed.includes('show') && (
            <Button size="sm" disabled={disabled} onClick={press('send')}>
              {text(stateOf(plan) === 'newer' ? 'sendNew' : 'sendIt')}
            </Button>
          )}
          {allowed.includes('hide') && (
            <Button size="sm" variant="ghost" disabled={disabled} onClick={press('withdraw')}>
              {text('withdrawIt')}
            </Button>
          )}
        </div>
      )}
    </>
  );
}

export function AppCard(props: Parameters<typeof InApp>[0]) {
  const { plan, text } = props;
  return (
    <Card>
      <section data-testid="plan-in-app" className="contents">
        <CardHeader
          title={text('appTitle')}
          headingLevel={3}
          actions={<AppBadge plan={plan} text={text} />}
        />
        <CardBody className="gap-3">
          <InApp {...props} />
        </CardBody>
      </section>
    </Card>
  );
}
