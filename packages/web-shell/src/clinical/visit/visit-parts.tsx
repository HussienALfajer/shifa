// Where the open visit is, and why it was not signed.
import { Callout, Tab, TabList, Tabs } from '@shifa/ui';
import { Link } from '@tanstack/react-router';
import { useEffect, useRef } from 'react';
import { Crumbs } from '../crumbs.tsx';
import type { Visit } from '../data.ts';
import { usePlansText } from '../plans/words.ts';
import type { DentalText } from '../teeth/text.ts';
import { dateOn, useClinicalText } from '../text.ts';
import { PROBLEM_WORD, type SignProblem } from './use-signing.ts';
import type { VisitTab } from './use-teeth-of.ts';

export function VisitCrumbs({ visit, canOpen }: { visit: Visit; canOpen: boolean }) {
  const text = useClinicalText();
  const name = visit.patient.displayName;
  // One's own draft of today came from the queue; every other visit is reached from its chart.
  if (visit.own && visit.state === 'draft' && visit.appointment !== null)
    return (
      <Crumbs
        items={[
          <Link key="queue" to="/queue/mine">
            {text('myQueue')}
          </Link>,
          text('visit'),
          name,
        ]}
      />
    );
  return (
    <Crumbs
      items={[
        canOpen ? (
          <Link key="chart" to="/patients/$id" params={{ id: visit.patient.id }}>
            {name}
          </Link>
        ) : (
          name
        ),
        text('visitOf', { date: dateOn(visit.createdAt, visit.timeZone) }),
      ]}
    />
  );
}

/** Mounted by each refused press: the page goes to it, the button that was pressed is far below. */
export function SignNotice({ problem }: { problem: SignProblem }) {
  const text = useClinicalText();
  const place = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // An empty visit goes to the chief complaint instead (the note card).
    if (problem !== 'empty') place.current?.scrollIntoView({ block: 'center' });
  }, [problem]);
  const stale = problem === 'stale';
  return (
    <div ref={place}>
      <Callout
        data-testid="sign-problem"
        tone={stale ? 'warning' : 'danger'}
        title={text(stale ? 'staleTitle' : 'refusedSignTitle')}
      >
        {text(PROBLEM_WORD[problem])}
      </Callout>
    </div>
  );
}

/** The parts of a dental visit: the note, the teeth, the plans. */
export function VisitTabs({
  tab,
  onTab,
  text,
}: {
  tab: VisitTab;
  onTab: (to: VisitTab) => void;
  text: DentalText;
}) {
  const plans = usePlansText();
  return (
    <Tabs
      value={tab}
      onValueChange={(to) => {
        onTab(to === 'teeth' || to === 'plans' ? to : 'note');
      }}
    >
      <TabList aria-label={text('tabs')}>
        <Tab value="note">{text('tabNote')}</Tab>
        <Tab value="teeth">{text('tabTeeth')}</Tab>
        <Tab value="plans">{plans('tabPlans')}</Tab>
      </TabList>
    </Tabs>
  );
}
