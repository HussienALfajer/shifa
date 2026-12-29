// «الخطط»: the dentist's plan of a patient, in every state it can be in.
import { Badge, Button, Callout, EmptyState, Tab, TabList, TabPanel, Tabs } from '@shifa/ui';
import { type ReactNode, useState } from 'react';
import { Crumbs, Line, PatientHead } from './frame.tsx';
import { NoPlan } from './make.tsx';
import { DOCTOR, type Item, money, PLAN_WORD, type Plan } from './model.ts';
import { OtherPlans } from './other-plans.tsx';
import { PlanAsks, type Shows } from './plan-asks.tsx';
import { begin, HELP, type PlanCase } from './plan-cases.ts';
import { Notices } from './plan-notices.tsx';
import { Add, Phases, Row, type RowActs } from './plan-rows.tsx';
import { InApp } from './plan-send.tsx';
import { SumCard } from './totals.tsx';

const CLOSED: Partial<Record<PlanCase, ReactNode>> = {
  loading: (
    <div className="v-loading" role="status">
      <span className="sr-only">تُفتح الخطة</span>
      <i />
      <i />
    </div>
  ),
  error: (
    <Callout
      tone="danger"
      title="تعذّر فتح الخطط"
      action={<Button size="sm">إعادة المحاولة</Button>}
    >
      لم تتغير خطة ولا سعر. بقية الزيارة تعمل.
    </Callout>
  ),
  denied: (
    <Callout title="لا يحق لك رؤية خطط العلاج">
      يراها من يحق له قراءة الملاحظات الطبية. يغيّر ذلك صاحب العيادة من شاشة الفريق.
    </Callout>
  ),
};

export function PlanScreen({ id, first }: { id: PlanCase; first?: Shows }) {
  const [plan, setPlan] = useState(() => begin(id));
  const [show, setShow] = useState<Shows | undefined>(first);
  const [on, setOn] = useState<Item>();
  /** The plan as it was before an edit that is not offered yet. */
  const [before, setBefore] = useState<Plan>();
  const [clash, setClash] = useState(id === 'conflict');
  const reads = ['read', 'none-read', 'no-prices'].includes(id);
  const prices = id !== 'no-prices';
  const edits = before !== undefined;
  const items = plan?.items ?? [];
  const put = (next: readonly Item[]) => {
    if (plan) setPlan({ ...plan, items: next });
  };
  const ask = (what: Shows, item?: Item) => {
    setOn(item);
    setShow(what);
  };
  const acts: RowActs = {
    onDiscount: (i) => {
      ask('off', i);
    },
    onInstead: (i) => {
      ask('add', i);
    },
    onAgain: (i) => {
      put(items.map((o) => (o.id === i.id ? { ...o, state: 'draft' } : o)));
    },
    onPhase: (i, by) => {
      put(
        items.map((o) =>
          o.id === i.id || (i.choice && o.choice === i.choice) ? { ...o, phase: o.phase + by } : o,
        ),
      );
    },
    onRemove: (i) => {
      put(items.filter((o) => o.id !== i.id));
    },
    onRecommend: (i) => {
      put(items.map((o) => (o.choice === i.choice ? { ...o, recommended: o.id === i.id } : o)));
    },
  };
  const draft = !reads && !clash && (plan?.state === 'draft' || edits);
  const waits = !edits && items.some((i) => i.state === 'offered');
  const live = plan && ['offered', 'accepted', 'part'].includes(plan.state);
  const news = items.some((i) => ['draft', 'offered'].includes(i.state));
  const extra = Object.entries(plan?.extra ?? {}).filter(([, v]) => v > 0);

  const buttons = plan ? (
    <div className="b2-acts">
      {draft ? (
        <Button
          variant="primary"
          size="lg"
          disabled={!news}
          onClick={() => {
            ask('offer');
          }}
        >
          {edits ? 'قدّم العرض الجديد' : 'قدّم العرض للمريض'}
        </Button>
      ) : null}
      {live && waits ? (
        <Button
          variant="primary"
          size="lg"
          onClick={() => {
            ask('answer');
          }}
        >
          سجّل رد المريض
        </Button>
      ) : null}
      {plan.state === 'expired' ? (
        <Button
          variant="primary"
          size="lg"
          onClick={() => {
            ask('offer');
          }}
        >
          قدّم عرضًا جديدًا
        </Button>
      ) : null}
      {(live || plan.state === 'declined') && !edits ? (
        <Button
          onClick={() => {
            setBefore(plan);
          }}
        >
          عدّل الخطة
        </Button>
      ) : null}
      {draft || plan.state === 'draft' || plan.state === 'stopped' ? null : (
        <Button
          startIcon="printer"
          onClick={() => {
            ask('paper');
          }}
        >
          اطبع العرض
        </Button>
      )}
      {live && !edits && !items.some((i) => i.charged) ? (
        <Button
          variant="ghost"
          onClick={() => {
            ask('stop');
          }}
        >
          أوقف الخطة
        </Button>
      ) : null}
    </div>
  ) : null;

  const body = plan ? (
    <>
      <Notices
        id={id}
        plan={plan}
        clash={clash}
        edits={edits}
        onNewer={() => {
          setClash(false);
        }}
        onUndo={() => {
          setPlan(before);
          setBefore(undefined);
        }}
      />
      <div className="b2-plan">
        <div className="b2-stack">
          {items.length === 0 ? (
            <EmptyState
              icon="list"
              title="لا علاج في هذه الخطة بعد"
              description="أضف ما ليس على الأسنان، كالتبييض والتقويم، من قائمة العيادة."
            />
          ) : null}
          <Phases
            items={items}
            row={(i) => (
              <Row
                key={i.id}
                item={i}
                prices={prices}
                acts={
                  draft && ['draft', 'offered', 'declined'].includes(i.state) ? acts : undefined
                }
              />
            )}
          />
          {draft ? (
            <div className="v-acts">
              <Add
                onAdd={() => {
                  ask('add');
                }}
              />
              <Button
                disabled={!news}
                onClick={() => {
                  ask('off');
                }}
              >
                حسم على المجموع
              </Button>
            </div>
          ) : null}
        </div>
        <div className="b2-stack">
          <SumCard
            title={plan.number ? `العرض ${plan.number}` : 'المجموع'}
            badge={PLAN_WORD[plan.state]}
            items={items}
            extra={plan.extra}
            prices={prices}
          >
            {prices
              ? extra.map(([cur, v]) => (
                  <Line key={cur} icon="minus">
                    {`منه حسم على المجموع: ${money(v, cur as Item['cur'])}`}
                  </Line>
                ))
              : null}
            {live && plan.until ? (
              <Line icon="calendar">
                {waits ? `العرض صالح حتى ${plan.until}` : 'أسعار ما قُبل ثابتة حتى تنتهي الخطة'}
              </Line>
            ) : null}
            {plan.answered ? <Line icon="check">{plan.answered}</Line> : null}
            {plan.state === 'draft' ? <Line icon="info">{HELP.draft}</Line> : null}
            {reads || clash ? null : buttons}
          </SumCard>
          {live && !reads && !edits ? (
            <InApp
              state={plan.sent}
              onSend={() => {
                ask('send');
              }}
              onWithdraw={() => {
                setPlan({ ...plan, sent: 'withdrawn' });
              }}
            />
          ) : null}
        </div>
      </div>
    </>
  ) : (
    <NoPlan
      reads={reads}
      onMake={() => {
        ask('make');
      }}
    />
  );

  return (
    <div className="v-visit">
      <Crumbs
        way={
          id === 'outside'
            ? ['المرضى', 'مريض تجريبي', 'الأسنان']
            : ['دوري', 'الزيارة', 'مريض تجريبي']
        }
      />
      <PatientHead child={id === 'minor'} />
      <Tabs value="plans">
        <div className="v-tabs">
          <TabList aria-label="أقسام الزيارة">
            {id === 'outside' ? null : <Tab value="note">الملاحظة</Tab>}
            <Tab value="teeth">الأسنان</Tab>
            <Tab value="plans">الخطط</Tab>
          </TabList>
          {reads ? <Badge icon="eye">للقراءة فقط</Badge> : null}
        </div>
        <TabPanel value="plans" className="pt-0">
          <div className="b2-stack">
            {plan && !CLOSED[id] ? (
              <div className="b2-between">
                <h2>
                  {plan.name ?? (id === 'several' ? 'خطة الفم كله' : 'خطة العلاج')}
                  <small className="text-caption text-text-muted">{` ${DOCTOR} · فرع النيل`}</small>
                </h2>
                <div className="v-acts">
                  {id === 'several' ? <OtherPlans /> : null}
                  {reads ? null : (
                    <Button
                      size="sm"
                      startIcon="plus"
                      onClick={() => {
                        ask('make');
                      }}
                    >
                      خطة أخرى
                    </Button>
                  )}
                </div>
              </div>
            ) : null}
            {CLOSED[id] ?? body}
          </div>
        </TabPanel>
      </Tabs>
      <PlanAsks
        show={show}
        on={on}
        plan={plan}
        minor={id === 'minor'}
        account={id !== 'no-account'}
        limited={id === 'limit'}
        outside={id === 'outside'}
        onPlan={setPlan}
        onOffered={() => {
          setBefore(undefined);
        }}
        onClose={() => {
          setShow(undefined);
          setOn(undefined);
        }}
      />
    </div>
  );
}
