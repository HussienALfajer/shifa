// «الخطط» (slice B-02-03; spec B-02a criteria 1–4; design/screens/dental-plans/none, loading, error, denied, several):
// the patient's treatment plans, in a visit and on their chart: the newest open one in front, the
// others one press away.
import {
  Badge,
  Button,
  Callout,
  Card,
  CardBody,
  EmptyState,
  Skeleton,
  SkeletonGroup,
} from '@shifa/ui';
import { useEffect, useRef, useState } from 'react';
import { useActiveClinic, useSignedIn } from '../../account/data.ts';
import { useOnline } from '../../appointments/book/use-booking.ts';
import type { Alert } from '../alerts.tsx';
import { PlanMoney } from '../charging/plan-money.tsx';
import type { TeethPage } from '../teeth/use-teeth.ts';
import { booksPlansOf } from './book-from-plan.tsx';
import type { PatientPlans } from './data.ts';
import type { PlanItem } from './draft.ts';
import { MakeDialog } from './make-dialog.tsx';
import { OtherPlans } from './other-plans.tsx';
import { type PlanPatient, usePlanWords } from './place.ts';
import { PlanView } from './plan-view.tsx';
import { usePlans } from './use-plans.ts';

/** Under it a guardian answers for the patient. */
export const ADULT = 18;

export interface PlansTabProps {
  tenantId: string;
  patient: PlanPatient;
  /** The plan its address names; null: the newest open one. */
  planId?: string | null;
  /** Whose prices a new plan has; null: not known yet. */
  branchId: string | null;
  /** The clinic's. */
  zone: string;
  isMinor: boolean;
  /** The teeth of a visit where this member records; null: a plan takes only what is planned. */
  teeth: TeethPage | null;
  alerts: readonly Alert[];
  /** The clinic has the dental pack no more: what was written stays to be read. */
  isOff: boolean;
  /** It is the tab in front. */
  active: boolean;
}

const WAITS: readonly PlanItem['state'][] = ['draft', 'offered', 'accepted', 'expired'];

/**
 * What was planned, is planned no more, was done or undone on the teeth since the plans were read;
 * empty: nothing.
 */
function sinceRead(teeth: TeethPage | null, data: PatientPlans | undefined): string {
  const mouth = teeth?.view.mouth ?? null;
  if (mouth === null || data === undefined) return '';
  const planned = new Set(
    mouth.records
      // What is done elsewhere is no plan's: the server does not list it.
      .filter((r) => r.ended === null && r.values.status === 'planned' && !r.values.referred)
      .map((r) => r.id),
  );
  const items = data.plans.flatMap((p) => [...p.items, ...(p.draftOf?.items ?? [])]);
  const isPlanned = (id: string) => planned.has(id);
  // A plan that still waits for what the teeth have as done, or has as done, or as gone, what waits
  // again.
  const moved = items
    .filter(({ state, recordIds }) =>
      state === 'done' || state === 'impossible'
        ? recordIds.every(isPlanned)
        : WAITS.includes(state) && recordIds.length > 0 && !recordIds.some(isPlanned),
    )
    .flatMap((i) => i.recordIds);
  const loose = [...data.free.flatMap((f) => f.recordIds), ...data.held.map((h) => h.recordId)];
  const known = new Set([...loose, ...items.flatMap((i) => i.recordIds)]);
  return [
    ...new Set([
      ...[...planned].filter((id) => !known.has(id)),
      ...loose.filter((id) => !planned.has(id)),
      ...moved,
    ]),
  ]
    .toSorted()
    .join();
}

export function PlansTab({
  tenantId,
  patient,
  planId = null,
  branchId,
  zone,
  isMinor,
  teeth,
  alerts,
  isOff,
  active,
}: PlansTabProps) {
  const words = usePlanWords(patient);
  const { text } = words;
  const online = useOnline();
  const page = usePlans({ tenantId, patientId: patient.id, branchId }, true, words, planId);
  const session = useSignedIn();
  const branches = useActiveClinic(session)?.branches ?? [];
  const [open, setOpen] = useState<'make' | 'others' | null>(null);
  const { data, plan, plans, reread, busy } = page;
  const failed = text(teeth === null ? 'plansFailedChart' : 'plansFailedText');

  // Back from the teeth with something else planned there: read once more, for the same teeth once, and
  // never under a question: what the patient signs, or the dentist adds to, stays as it was opened.
  const since = sinceRead(teeth, data);
  const isBehind = page.isBehind || since !== '';
  const [isAsking, setAsking] = useState(false);
  // An agreement or a stop is asked in the place of the plan: it stays the one in front.
  const planOn = plan?.id;
  const { choose } = page;
  const [isMoney, setMoney] = useState(false);
  const onMoney = (is: boolean) => {
    if (is && planOn !== undefined) choose(planOn);
    setMoney(is);
  };
  const isQuiet = !isAsking && !isMoney && open === null && busy === null;
  const asked = useRef('');
  const saver = teeth?.saver;
  useEffect(() => {
    // The same teeth may be behind once more after they were not.
    if (since === '') asked.current = '';
    if (!active || since === '' || asked.current === since || !isQuiet || !online) return;
    asked.current = since;
    void (async () => {
      if ((await saver?.flush()) === 'saved') await reread();
    })();
  });

  const openMake = async () => {
    if (isBehind && (await reread()) === null) {
      page.tell({ tone: 'danger', title: text('plansFailedTitle'), words: failed });
      return;
    }
    setOpen('make');
  };
  const close = () => {
    setOpen(null);
  };
  const off = isOff && (
    <Callout tone="info" title={text('offTitle')}>
      {text('offText')}
    </Callout>
  );
  if (page.state === 'denied')
    return (
      <EmptyState
        headingLevel={2}
        icon="eye-slash"
        title={text('deniedTitle')}
        description={text('deniedText')}
      />
    );
  if (page.state === 'failed')
    return (
      <div data-testid="plans">
        <Callout
          tone="danger"
          title={text('plansFailedTitle')}
          action={
            <Button size="sm" onClick={() => void reread()}>
              {text('retry')}
            </Button>
          }
        >
          {failed}
        </Callout>
      </div>
    );
  if (data === undefined)
    return (
      <SkeletonGroup label={text('loadingPlans')} className="flex flex-col gap-4">
        <Skeleton shape="block" className="h-(--shifa-size-dialog)" />
      </SkeletonGroup>
    );
  const { mayWrite } = data;
  const isOver = plan?.state === 'completed' || plan?.state === 'stopped';
  const branch = branches.length > 1 ? branches.find((b) => b.id === plan?.branchId)?.name : null;
  const make = (word: 'newPlan' | 'anotherPlan') => (
    <Button
      startIcon="plus"
      variant={word === 'newPlan' ? 'primary' : 'secondary'}
      size={word === 'newPlan' ? 'md' : 'sm'}
      disabled={!online || busy !== null || isMoney}
      onClick={() => void openMake()}
    >
      {text(word)}
    </Button>
  );
  return (
    <div data-testid="plans" className="flex min-w-0 flex-col gap-4">
      {plan !== null && (
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <div className="flex min-w-0 flex-wrap items-baseline gap-x-3">
            <h2 className="m-0 min-w-0 text-heading-sm leading-heading font-semibold">
              {plan.name}
            </h2>
            <span className="text-caption leading-body text-text-muted">
              {[plan.dentist.name, ...(branch ? [branch] : [])].join(' · ')}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {(!mayWrite || (!page.writer && !isOver)) && (
              <Badge icon="eye">{text('readOnly')}</Badge>
            )}
            {plans.length > 1 && (
              <Button
                size="sm"
                disabled={isMoney}
                onClick={() => {
                  setOpen('others');
                }}
              >
                {text('patientPlans', { count: plans.length })}
              </Button>
            )}
            {mayWrite && make('anotherPlan')}
          </div>
        </div>
      )}
      {off}
      {!online && (
        <Callout tone="warning" icon="wifi-slash" title={text('offlineTitle')}>
          {text('offlineText')}
        </Callout>
      )}
      {plan === null ? (
        <Card>
          <CardBody>
            <EmptyState
              icon="list"
              headingLevel={2}
              title={text('noPlanTitle')}
              description={
                mayWrite ? text('noPlanText', { count: data.free.length }) : text('noPlanRead')
              }
              actions={mayWrite ? make('newPlan') : undefined}
            />
          </CardBody>
        </Card>
      ) : (
        <PlanMoney
          key={plan.id}
          {...{ plan, words, tenantId, zone, online, isOff }}
          sex={patient.sex}
          isReading={busy !== null}
          disabled={busy !== null || page.conflict !== null}
          hasAccount={plan.offer !== null}
          reread={async () => (await reread()) !== null}
          onMoney={onMoney}
        >
          {(money) => (
            <PlanView
              {...{ page, plan, data, words, tenantId, zone, isMinor, teeth, alerts, failed }}
              {...{ patient, online, isBehind, money }}
              books={!isOff && booksPlansOf(session, plan.branchId)}
              onAsking={setAsking}
            />
          )}
        </PlanMoney>
      )}
      {open === 'make' && branchId !== null && (
        <MakeDialog
          {...{ page, data, branchId, words, online }}
          mouth={teeth?.view.mouth ?? null}
          onClose={close}
        />
      )}
      {open === 'others' && plan !== null && (
        <OtherPlans
          plans={plans}
          openId={plan.id}
          words={words}
          onOpen={(id) => {
            page.choose(id);
            close();
          }}
          onClose={close}
        />
      )}
    </div>
  );
}
