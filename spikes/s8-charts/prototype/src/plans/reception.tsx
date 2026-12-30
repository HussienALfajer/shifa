// Reception: the reduced plan, booking from it, and the answers that came from the app.
import {
  Badge,
  Button,
  Callout,
  Checkbox,
  DatePicker,
  EmptyState,
  FigureTile,
  FigureTiles,
} from '@shifa/ui';
import { useState } from 'react';
import { AnswerDialog } from './answer.tsx';
import { Ask, Pairs } from './ask.tsx';
import { Crumbs, Line, PatientHead } from './frame.tsx';
import { type Item, PLAN_WORD, PLANS, type Plan } from './model.ts';
import { OtherPlans } from './other-plans.tsx';
import { PaperDialog } from './paper.tsx';
import { answered } from './plan-asks.tsx';
import { Phases, Row } from './plan-rows.tsx';
import { SumCard } from './totals.tsx';

const SLOTS = ['09:00', '10:30', '12:00', '15:00', '16:30'];
/** Fewer hours are long enough for a longer visit. */
const fits = (minutes: number) =>
  SLOTS.filter((_, i) => minutes <= 60 || (minutes <= 150 ? i % 2 === 0 : i === 0));

function BookDialog({
  items,
  onBook,
  onClose,
}: {
  items: readonly Item[];
  onBook: (ids: readonly string[], at: string) => void;
  onClose: () => void;
}) {
  const free = items.filter((i) => i.state === 'accepted' && !i.booked);
  const [ids, setIds] = useState<readonly string[]>(free.slice(0, 1).map((i) => i.id));
  const [day, setDay] = useState<string | null>('2027-01-19');
  const [slot, setSlot] = useState<string | null>(null);
  const minutes = free.filter((i) => ids.includes(i.id)).reduce((n, i) => n + i.minutes, 0);
  const at = (day ?? '').split('-').reverse().join('/');
  return (
    <Ask
      title="حجز من الخطة"
      text="اختر ما يُنجز في الموعد. تفتح بعدها شاشة الحجز المعتادة وفيها الطبيب والفرع والمدة."
      ok={slot && day ? `احجز ${at} الساعة ${slot}` : 'اختر وقتًا'}
      off={ids.length === 0 || !slot || !day}
      onOk={() => {
        onBook(ids, `${at} الساعة ${slot ?? ''}`);
      }}
      onClose={onClose}
    >
      {free.map((i) => (
        <Checkbox
          key={i.id}
          checked={ids.includes(i.id)}
          description={`${String(i.minutes)} دقيقة`}
          onCheckedChange={(on) => {
            setIds(on ? [...ids, i.id] : ids.filter((x) => x !== i.id));
            setSlot(null);
          }}
        >
          {`${i.name}، ${i.at}`}
        </Checkbox>
      ))}
      <Pairs
        rows={[
          ['الطبيب', 'د. سمر العلي'],
          ['الفرع', 'فرع النيل'],
          ['مدة الموعد', `${String(minutes)} دقيقة`, true],
        ]}
      />
      <DatePicker
        label="اليوم"
        value={day}
        onValueChange={(v) => {
          setDay(v);
          setSlot(null);
        }}
      />
      {minutes > 0 ? (
        <div className="v-choices" role="group" aria-label="الأوقات التي تتسع للمدة">
          {fits(minutes).map((t) => (
            <Button
              key={t}
              size="sm"
              variant={slot === t ? 'primary' : 'secondary'}
              aria-pressed={slot === t}
              onClick={() => {
                setSlot(t);
              }}
            >
              {t}
            </Button>
          ))}
        </div>
      ) : null}
      <Line icon="info">رسالة التذكير تذكر الموعد والعيادة، ولا تذكر العلاج.</Line>
    </Ask>
  );
}

export type DeskCase =
  | 'begun'
  | 'part'
  | 'offered'
  | 'accepted'
  | 'no-show'
  | 'expired'
  | 'stopped'
  | 'none';
export function ReceptionPlan({ id, first }: { id: DeskCase; first?: 'book' }) {
  const [plan, setPlan] = useState<Plan | undefined>(() => {
    const found = PLANS[id === 'no-show' ? 'part' : id];
    if (!found || id !== 'no-show') return found;
    return {
      ...found,
      items: found.items.map((i) => (i.id === 'crown' ? { ...i, booked: '' } : i)),
    };
  });
  const [show, setShow] = useState<'book' | 'answer' | 'paper' | undefined>(first);
  const close = () => {
    setShow(undefined);
  };
  const head = (
    <>
      <Crumbs way={['المرضى', 'مريض تجريبي', 'خطة العلاج']} />
      <PatientHead alerts={false} />
    </>
  );
  if (!plan)
    return (
      <div className="v-visit">
        {head}
        <EmptyState
          icon="list"
          title="لا عرض لهذا المريض بعد"
          description="تظهر الخطة هنا حين يقدّم الطبيب عرضها."
        />
      </div>
    );
  const { items } = plan;
  const waits = items.some((i) => i.state === 'offered');
  const books = items.some((i) => i.state === 'accepted' && !i.booked);
  return (
    <div className="v-visit">
      {head}
      <div className="b2-between">
        <h2 className="b2-title">خطة العلاج</h2>
        {id === 'part' ? <OtherPlans drafts={false} /> : null}
      </div>
      {id === 'no-show' ? (
        <Callout tone="warning" title="لم يحضر المريض موعد 12/01/2027">
          عاد «تاج زيركون 46» إلى ما يحتاج حجزًا.
        </Callout>
      ) : null}
      {id === 'expired' ? (
        <Callout tone="warning" title="انتهى العرض في 10/12/2026 ولم يردّ المريض">
          إن أراد العلاج فاطلب من د. سمر العلي عرضًا جديدًا بأسعار اليوم.
        </Callout>
      ) : null}
      <div className="b2-plan">
        <div className="b2-stack">
          <Phases items={items} row={(i) => <Row key={i.id} item={i} prices clinical={false} />} />
        </div>
        <SumCard
          title={`العرض ${plan.number ?? ''}`}
          badge={PLAN_WORD[plan.state]}
          items={items}
          prices
        >
          {waits ? <Line icon="calendar">{`العرض صالح حتى ${plan.until ?? ''}`}</Line> : null}
          {plan.answered ? <Line icon="check">{plan.answered}</Line> : null}
          <Line icon="user">د. سمر العلي</Line>
          <div className="b2-acts">
            {books ? (
              <Button
                variant="primary"
                size="lg"
                startIcon="calendar-plus"
                onClick={() => {
                  setShow('book');
                }}
              >
                احجز من الخطة
              </Button>
            ) : null}
            {waits ? (
              <Button
                size="lg"
                variant={books ? 'secondary' : 'primary'}
                onClick={() => {
                  setShow('answer');
                }}
              >
                سجّل رد المريض
              </Button>
            ) : null}
            {items.some((i) => i.state === 'accepted') ? (
              <Button startIcon="wallet-money">اتفاق تقسيط</Button>
            ) : null}
            {['offered', 'part', 'accepted'].includes(plan.state) ? (
              <Button
                startIcon="printer"
                onClick={() => {
                  setShow('paper');
                }}
              >
                اطبع العرض
              </Button>
            ) : null}
          </div>
        </SumCard>
      </div>
      {show === 'book' ? (
        <BookDialog
          items={items}
          onClose={close}
          onBook={(ids, at) => {
            setPlan({
              ...plan,
              items: items.map((i) => (ids.includes(i.id) ? { ...i, booked: at } : i)),
            });
            close();
          }}
        />
      ) : null}
      {show === 'answer' ? (
        <AnswerDialog
          items={items}
          until={plan.until ?? ''}
          onClose={close}
          onSave={(yes, refuse) => {
            setPlan(answered(plan, yes, refuse));
            close();
          }}
        />
      ) : null}
      {show === 'paper' ? <PaperDialog plan={plan} onClose={close} /> : null}
    </div>
  );
}

const ANSWERS = [
  {
    id: 'back',
    file: '1077',
    phone: '0940 012 101',
    who: 'ليان تجريبية',
    what: 'تراجعت عن «جسر زيركون، 35 إلى 37»، ولها موعد غدًا 10:00',
    at: 'اليوم 08:12',
    booked: true,
  },
  {
    id: 'yes',
    file: '1042',
    phone: '0940 012 102',
    who: 'مريض تجريبي',
    what: 'قبل الخطة كلها: 5 علاجات',
    at: 'أمس 18:40',
    booked: false,
  },
  {
    id: 'part',
    file: '1090',
    phone: '0940 012 103',
    who: 'سلمى تجريبية',
    what: 'قبل والدها 2 من 4، ورفض 2',
    at: 'أمس 21:05',
    booked: false,
  },
] as const;
/** B-03b 16: a "no" to a treatment that has begun comes before every other answer. */
const BEGUN = {
  id: 'begun',
  file: '1063',
  phone: '0940 012 104',
  who: 'ريم تجريبية',
  what: 'رفضت «معالجة لبّية لرحى، 46»، وقد بدأت عند د. باسل الخطيب',
  at: 'اليوم 07:50',
  booked: false,
} as const;
export function AppAnswers({ empty, begun = false }: { empty: boolean; begun?: boolean }) {
  const all = begun ? [BEGUN, ...ANSWERS] : ANSWERS;
  const [left, setLeft] = useState<readonly string[]>(empty ? [] : all.map((a) => a.id));
  const rows = all.filter((a) => left.includes(a.id));
  const [gone, setGone] = useState('');
  return (
    <div className="v-visit">
      <Crumbs way={['الرئيسية', 'ردود جديدة من التطبيق']} />
      <h1 className="b2-title">ردود جديدة من التطبيق</h1>
      <p className="text-caption text-text-muted">
        ردّ مرضى على خططهم من هواتفهم. اتصل بهم للحجز أو للاتفاق على الدفع. لا يُحجز شيء ولا يُحسب
        وحده.
      </p>
      {rows.length === 0 ? (
        <EmptyState
          icon="check-circle"
          title="لا ردود تنتظر"
          description="يظهر هنا كل قبول أو رفض يصل من تطبيق المريض."
        />
      ) : (
        <ul className="b2-rows b2-boxed bg-bg-surface border-border-default">
          {rows.map((a) => (
            <li key={a.id} className="b2-row">
              <div className="b2-what">
                <b>
                  {a.who} <small className="text-caption text-text-muted">{`ملف ${a.file}`}</small>
                </b>
                <span>{a.what}</span>
                <span className="b2-tags">
                  <span className="text-caption text-text-muted">{a.at}</span>
                  <a className="text-caption" href={`tel:${a.phone.replaceAll(' ', '')}`} dir="ltr">
                    {a.phone}
                  </a>
                  {a.id === 'begun' ? <Badge tone="warning">بدأت ولم تكتمل</Badge> : null}
                  {a.booked ? (
                    <Badge tone="warning" icon="calendar">
                      الموعد باقٍ حتى تلغيه
                    </Badge>
                  ) : null}
                </span>
              </div>
              <div className="v-acts">
                <Button size="sm">{a.booked ? 'افتح الموعد' : 'افتح الخطة'}</Button>
                <Button
                  size="sm"
                  variant="ghost"
                  startIcon="check"
                  onClick={() => {
                    setGone(a.who);
                    setLeft(left.filter((x) => x !== a.id));
                  }}
                >
                  تمت متابعته
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {gone ? (
        <p role="status" className="text-caption text-text-muted">
          {`خرج رد ${gone} من القائمة، ويبقى محفوظًا في خطته.`}
        </p>
      ) : null}
    </div>
  );
}

/** Where reception meets the answers first: the count on the home page. */
export function DeskHome() {
  return (
    <div className="v-visit">
      <Crumbs way={['الرئيسية']} />
      <h1 className="b2-title">الرئيسية</h1>
      <FigureTiles>
        <FigureTile label="مواعيد اليوم" value="14" />
        <FigureTile
          label="ردود جديدة من التطبيق"
          value="3"
          captions={['أولها تراجع عن علاج موعده غدًا']}
          onOpen={() => {
            location.hash = '#case=answers';
            location.reload();
          }}
        />
        <FigureTile
          label="حسابات تحتاج مراجعة"
          value="4"
          onOpen={() => {
            location.hash = '#case=review-desk';
            location.reload();
          }}
        />
      </FigureTiles>
    </div>
  );
}
