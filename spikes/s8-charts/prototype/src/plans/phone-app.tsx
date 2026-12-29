// «خطة العلاج» in the patient's app: reading it, answering each treatment, and the last page. The
// app itself is Flutter; this is how it looks and behaves.
import { useState } from 'react';
import { type Item, money, net, PLANS } from './model.ts';
import { Last } from './phone-last.tsx';
import { Band, Go, Message, Papers, Phone } from './phone-parts.tsx';
import { type Answer, type Answers, PhonePlan } from './phone-plan.tsx';
import { Code, Late, Lock, Sent, Shown, type What } from './phone-steps.tsx';

export type AppCase =
  | 'file'
  | 'offered'
  | 'choice'
  | 'last'
  | 'lock'
  | 'sent'
  | 'accepted'
  | 'change'
  | 'take-back'
  | 'part'
  | 'completed'
  | 'expired'
  | 'late'
  | 'late-expired'
  | 'again'
  | 'newer'
  | 'withdrawn'
  | 'stopped'
  | 'other'
  | 'child'
  | 'unproven'
  | 'code'
  | 'loading'
  | 'offline'
  | 'lost'
  | 'error';
type Step = 'list' | 'plan' | 'last' | 'lock' | 'sent' | 'late' | 'code';

const itemsOf = (plan: string) => PLANS[plan]?.items ?? [];
const FROM: Partial<Record<AppCase, string>> = {
  accepted: 'accepted',
  change: 'accepted',
  'take-back': 'part',
  part: 'part',
  completed: 'completed',
  expired: 'expired',
  stopped: 'stopped',
};
/** The newer offer: the crown costs less. */
const NEWER: readonly Item[] = itemsOf('offered').map((i) =>
  i.id === 'crown' ? { ...i, less: 13 } : i,
);
const was = (id: string) => itemsOf('offered').find((i) => i.id === id);
const CHANGED = (() => {
  const old = was('crown');
  const now = NEWER.find((i) => i.id === 'crown');
  return old && now ? `كان ${money(net(old), old.cur)}، صار ${money(net(now), now.cur)}` : '';
})();
/** A child of nine: two milk teeth and a cleaning. */
const CHILD: readonly Item[] = itemsOf('offered')
  .filter((i) => ['root', 'fill', 'clean'].includes(i.id))
  .map((i) =>
    i.id === 'root'
      ? { ...i, name: 'معالجة لب سن لبني', plain: 'علاج عصب سن لبني', at: '85', price: 30 }
      : i.id === 'fill'
        ? { ...i, at: '84' }
        : i,
  );
const SOME: Answers = {
  root: 'yes',
  fill: 'yes',
  clean: 'no',
  crown: 'yes',
  implant: 'yes',
  bridge: 'no',
};
const START: Partial<Record<AppCase, readonly [Step, Answers]>> = {
  file: ['list', {}],
  choice: ['plan', { root: 'yes', fill: 'yes', clean: 'no', implant: 'yes', bridge: 'no' }],
  last: ['last', { ...SOME, crown: undefined }],
  lock: ['lock', SOME],
  sent: ['sent', SOME],
  late: ['late', SOME],
  'late-expired': ['late', SOME],
  lost: ['last', SOME],
  code: ['code', {}],
  'take-back': ['last', { crown: 'no' }],
};
const first = (id: AppCase): readonly Item[] => {
  if (id === 'again')
    return NEWER.map((i) => (i.id === 'root' || i.id === 'fill' ? { ...i, state: 'accepted' } : i));
  if (id === 'child') return CHILD;
  const items = itemsOf(FROM[id] ?? 'offered');
  if (id === 'change') return items.map((i) => (i.id === 'crown' ? { ...i, state: 'offered' } : i));
  if (id === 'take-back')
    return items.map((i) => (i.id === 'crown' ? { ...i, state: 'offered' } : i));
  return items;
};
const READS: readonly AppCase[] = ['other', 'offline', 'newer', 'stopped', 'completed', 'expired'];

export function PhoneApp({ id, big }: { id: AppCase; big: boolean }) {
  const [items, setItems] = useState(() => first(id));
  const [step, setStep] = useState<Step>(START[id]?.[0] ?? 'plan');
  const [answers, setAnswers] = useState<Answers>(
    START[id]?.[1] ?? (id === 'change' ? { crown: 'yes' } : {}),
  );
  /** The plan as it stood before an answer already sent was opened again. */
  const [before, setBefore] = useState<readonly Item[] | null>(() =>
    id === 'change' || id === 'take-back' ? itemsOf(FROM[id] ?? '') : null,
  );
  const [online, setOnline] = useState(id !== 'lost');
  const [proven, setProven] = useState(id !== 'unproven' && id !== 'code');
  const [seen, setSeen] = useState<'again' | 'late' | null>(id === 'again' ? 'again' : null);
  const [what, setWhat] = useState<What>({ some: true, back: null });
  const until = seen ? '05/02/2027' : (PLANS['offered']?.until ?? '');
  const child = id === 'child';

  const answer = (item: Item, a: Answer) => {
    const same = answers[item.id] === a;
    const next: Record<string, Answer> = { ...answers, [item.id]: same ? undefined : a };
    if (item.choice)
      for (const o of items)
        if (o.choice === item.choice && o.id !== item.id) next[o.id] = same ? undefined : 'no';
    setAnswers(next);
  };
  const none = (of: readonly Item[]) => {
    const all = of.every((i) => answers[i.id] === 'no');
    setAnswers({
      ...answers,
      ...Object.fromEntries(of.map((i) => [i.id, all ? undefined : 'no'] as const)),
    });
  };
  const change = (item: Item) => {
    const opens = (i: Item) => i.id === item.id || (item.choice && i.choice === item.choice);
    setBefore(before ?? items);
    setAnswers({
      ...answers,
      ...Object.fromEntries(
        items.filter(opens).map((i) => [i.id, i.state === 'accepted' ? 'yes' : 'no'] as const),
      ),
    });
    setItems(items.map((i) => (opens(i) ? { ...i, state: 'offered' } : i)));
  };
  const save = () => {
    const back = items.find(
      (i) => answers[i.id] === 'no' && before?.find((b) => b.id === i.id)?.booked,
    );
    const now = items.map((i): Item => {
      const a = i.state === 'offered' ? answers[i.id] : undefined;
      if (!a) return i;
      return { ...i, state: a === 'yes' ? 'accepted' : 'declined' };
    });
    setWhat({ some: now.some((i) => i.state === 'accepted'), back: back?.booked ?? null });
    setItems(now);
    setBefore(null);
    setAnswers({});
    setStep('sent');
  };

  const asks = items.filter((i) => i.state === 'offered');
  /** Several solutions for one place are one question. */
  const places = [...new Set(asks.map((i) => i.choice ?? i.id))];
  const told = places.filter((p) => asks.some((i) => (i.choice ?? i.id) === p && answers[i.id]));
  const own = !READS.includes(id) && proven;
  const may = own && asks.length > 0;
  const title = child ? 'خطة علاج طفلي' : id === 'other' ? 'خطة علاج أبي' : 'خطة العلاج';
  const to = (next: Step) => () => {
    setStep(next);
  };

  if (step === 'list')
    return (
      <Phone title="ملفي الطبي" big={big}>
        <Papers
          who={child ? 'طفلي' : 'الكل'}
          mark={may ? 'تنتظر ردك' : id === 'expired' ? 'انتهى العرض' : 'فتحتها'}
          gone={id === 'withdrawn'}
          onOpen={to('plan')}
        />
      </Phone>
    );
  if (step === 'last')
    return (
      <Last
        items={items}
        answers={answers}
        before={before}
        until={until}
        child={child}
        big={big}
        online={online}
        onBack={to('plan')}
        onSave={() => {
          setOnline(true);
          save();
        }}
      />
    );
  if (step === 'lock') return <Lock big={big} onBack={to('last')} onOk={save} />;
  if (step === 'code')
    return (
      <Code
        big={big}
        onBack={to('plan')}
        onOk={() => {
          setProven(true);
          setStep('plan');
        }}
      />
    );
  if (step === 'late')
    return (
      <Late
        big={big}
        expired={id === 'late-expired'}
        until={until}
        onBack={to('list')}
        onNew={() => {
          setItems(NEWER);
          setAnswers({ ...answers, crown: undefined });
          setSeen('late');
          setStep('plan');
        }}
      />
    );
  if (step === 'sent') return <Sent big={big} title={title} what={what} onPlan={to('plan')} />;

  const body =
    id === 'loading' ? (
      <div className="pa-wait" role="status">
        <span className="sr-only">تُفتح خطة العلاج</span>
        <i />
        <i />
        <i />
      </div>
    ) : id === 'withdrawn' ? (
      <Message icon="eye" title="لم تعد هذه الخطة متاحة">
        سحبتها العيادة. إن أردت أن تعرف السبب فاسأل طبيبك.
      </Message>
    ) : id === 'error' ? (
      <Message
        icon="warning"
        title="تعذّر فتح الخطة"
        go={<Go onClick={() => undefined}>أعد المحاولة</Go>}
      >
        تحقق من الاتصال ثم أعد المحاولة. ملفك محفوظ.
      </Message>
    ) : (
      <>
        <Shown id={id} items={items} until={until} changing={before !== null} seen={seen} />
        {proven ? null : (
          <Band tone="warning">
            <p>تقرأ الخطة الآن. لترد عليها أثبت أن هذا الرقم لك برمز يصلك على واتساب.</p>
            <Go onClick={to('code')}>أرسل لي الرمز</Go>
          </Band>
        )}
        <PhonePlan
          items={items}
          all={id === 'stopped'}
          answers={answers}
          onAnswer={may ? answer : undefined}
          onNone={may ? none : undefined}
          onChange={own ? change : undefined}
          marks={
            seen === 'again'
              ? { crown: CHANGED, clean: 'جديد' }
              : seen === 'late'
                ? { crown: CHANGED }
                : {}
          }
        />
        <p className="pa-quiet">
          {`الأسعار بعملتها كما كتبتها العيادة.${may ? ' عندك سؤال؟ اسأل طبيبك قبل أن ترد.' : ''}`}
        </p>
      </>
    );
  const foot = may ? (
    <>
      <p>
        {told.length === 0
          ? 'رد على ما تريد. ما تتركه يبقى معروضًا عليك.'
          : `رددت على ${String(told.length)} من ${String(places.length)}، ولم تُرسل بعد`}
      </p>
      <Go disabled={told.length === 0} onClick={to('last')}>
        راجع ردك وأرسله
      </Go>
      {before ? (
        <Go
          soft
          onClick={() => {
            setItems(before);
            setBefore(null);
            setAnswers({});
          }}
        >
          اترك ردي كما كان
        </Go>
      ) : null}
    </>
  ) : undefined;
  return (
    <Phone
      title={title}
      big={big}
      onBack={to('list')}
      foot={['loading', 'withdrawn', 'error'].includes(id) ? undefined : foot}
    >
      {body}
    </Phone>
  );
}
