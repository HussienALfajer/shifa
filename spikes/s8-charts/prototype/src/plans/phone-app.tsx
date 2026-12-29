// «خطة العلاج» in the patient's app: reading it, answering each treatment, and the last page. The
// app itself is Flutter; this is how it looks and behaves.
import { useState } from 'react';
import { DOCTOR, type Item, PLANS } from './model.ts';
import { Last } from './phone-last.tsx';
import { Band, CLINIC, Go, Message, Papers, Phone } from './phone-parts.tsx';
import { type Answer, PhonePlan } from './phone-plan.tsx';

export type AppCase =
  | 'file'
  | 'offered'
  | 'choice'
  | 'last'
  | 'lock'
  | 'sent'
  | 'accepted'
  | 'change'
  | 'part'
  | 'completed'
  | 'expired'
  | 'late'
  | 'again'
  | 'newer'
  | 'withdrawn'
  | 'stopped'
  | 'other'
  | 'child'
  | 'unproven'
  | 'loading'
  | 'offline'
  | 'lost'
  | 'error';
export type Answers = Readonly<Record<string, Answer>>;
type Step = 'list' | 'plan' | 'last' | 'lock' | 'sent' | 'late';

const itemsOf = (plan: string) => PLANS[plan]?.items ?? [];
const FROM: Partial<Record<AppCase, string>> = {
  accepted: 'accepted',
  change: 'accepted',
  part: 'part',
  completed: 'completed',
  expired: 'expired',
  stopped: 'stopped',
};
/** The newer offer: what was accepted stays, the crown costs less, and one treatment is new. */
const AGAIN: readonly Item[] = itemsOf('offered').map((i) =>
  i.id === 'root' || i.id === 'fill' ? { ...i, state: 'accepted' } : i,
);
/** A child of nine: two milk teeth and a cleaning. */
const CHILD: readonly Item[] = itemsOf('offered')
  .filter((i) => ['root', 'fill', 'clean'].includes(i.id))
  .map((i) =>
    i.id === 'root'
      ? { ...i, name: 'بتر لب لسن لبني', plain: 'علاج عصب سن لبني', at: '85', price: 30 }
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
  choice: ['plan', { root: 'yes', fill: 'yes', implant: 'yes', bridge: 'no' }],
  last: ['last', { ...SOME, crown: undefined }],
  lock: ['lock', SOME],
  sent: ['sent', SOME],
  late: ['late', SOME],
  lost: ['last', SOME],
};
const open = (i: Item) => ['accepted', 'declined'].includes(i.state) && !i.charged;

export function PhoneApp({ id, big }: { id: AppCase; big: boolean }) {
  const [items, setItems] = useState(
    id === 'again' ? AGAIN : id === 'child' ? CHILD : itemsOf(FROM[id] ?? 'offered'),
  );
  const [step, setStep] = useState<Step>(START[id]?.[0] ?? 'plan');
  const [answers, setAnswers] = useState<Answers>(START[id]?.[1] ?? {});
  const [before, setBefore] = useState<readonly Item[] | null>(null);
  const [online, setOnline] = useState(id !== 'lost' && id !== 'offline');
  const [proven, setProven] = useState(id !== 'unproven');
  const until = PLANS['offered']?.until ?? '';

  const answer = (item: Item, a: Answer) => {
    const same = answers[item.id] === a;
    const next: Record<string, Answer> = { ...answers, [item.id]: same ? undefined : a };
    if (item.choice && a === 'yes')
      for (const o of items)
        if (o.choice === item.choice && o.id !== item.id) next[o.id] = same ? undefined : 'no';
    setAnswers(next);
  };
  const change = () => {
    setBefore(items);
    setAnswers(
      Object.fromEntries(
        items.filter(open).map((i) => [i.id, i.state === 'accepted' ? 'yes' : 'no'] as const),
      ),
    );
    setItems(items.map((i) => (open(i) ? { ...i, state: 'offered' } : i)));
  };
  const [begun, setBegun] = useState(false);
  if (id === 'change' && !begun) {
    setBegun(true);
    change();
  }
  const save = () => {
    setItems(
      items.map((i) => {
        const a = answers[i.id];
        return i.state === 'offered' && a
          ? { ...i, state: a === 'yes' ? 'accepted' : 'declined' }
          : i;
      }),
    );
    setBefore(null);
    setAnswers({});
    setStep('sent');
  };

  const asks = items.filter((i) => i.state === 'offered');
  /** Two choices for one place are one question. */
  const places = [...new Set(asks.map((i) => i.choice ?? i.id))];
  const told = places.filter((p) => asks.some((i) => (i.choice ?? i.id) === p && answers[i.id]));
  const may = id !== 'other' && id !== 'offline' && id !== 'newer' && proven && asks.length > 0;
  const title = id === 'child' ? 'خطة علاج طفلي' : id === 'other' ? 'خطة علاج أبي' : 'خطة العلاج';
  const toList = () => {
    setStep('list');
  };
  const toPlan = () => {
    setStep('plan');
  };

  if (step === 'list')
    return (
      <Phone title="ملفي الطبي" big={big}>
        <Papers
          who={id === 'child' ? 'طفلي' : 'الكل'}
          mark={may ? 'تنتظر ردك' : id === 'expired' ? 'انتهى العرض' : 'فتحتها'}
          gone={id === 'withdrawn'}
          onOpen={toPlan}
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
        child={id === 'child'}
        big={big}
        online={online}
        onOnline={() => {
          setOnline(true);
        }}
        onBack={toPlan}
        onSave={() => {
          setStep('lock');
        }}
      />
    );
  if (step === 'lock')
    return (
      <Phone
        title="تأكيد ردك"
        big={big}
        onBack={() => {
          setStep('last');
        }}
        foot={<Go onClick={save}>أكّد ببصمتك أو قفل هاتفك</Go>}
      >
        <Message icon="user" title="نتأكد أنك أنت">
          طلبتَ قفل ملفك الطبي، فنسألك مرة أخرى قبل إرسال ردك. لم يُرسل شيء بعد.
        </Message>
      </Phone>
    );
  if (step === 'late')
    return (
      <Phone
        title="خطة العلاج"
        big={big}
        onBack={toList}
        foot={
          <Go
            onClick={() => {
              setItems(AGAIN);
              setAnswers({});
              setStep('plan');
            }}
          >
            اعرض الأحدث
          </Go>
        }
      >
        <Message icon="info" title="لم يُحفظ ردك">
          أرسل طبيبك عرضًا أحدث وأنت تقرأ هذا. راجعه ثم أرسل ردك من جديد.
        </Message>
      </Phone>
    );
  if (step === 'sent')
    return (
      <Phone title="خطة العلاج" big={big} foot={<Go onClick={toPlan}>اعرض خطتي</Go>}>
        <Message icon="check-circle" title="وصل ردك إلى العيادة">
          لم يُحجز لك موعد ولم يُطلب منك دفع شيء. إن أردت البدء فاحجز من «مواعيدي» أو اتصل بالعيادة.
        </Message>
      </Phone>
    );

  const shown = (
    <Shown
      id={id}
      items={items}
      until={until}
      changing={before !== null}
      latest={items === AGAIN}
    />
  );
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
        لم يصل الرد من الخادم. ملفك محفوظ.
      </Message>
    ) : (
      <>
        {shown}
        {proven ? null : (
          <Band tone="warning">
            <p>تقرأ الخطة الآن. لترد عليها أثبت أن هذا الرقم لك برمز يصلك على واتساب.</p>
            <Go
              onClick={() => {
                setProven(true);
              }}
            >
              أرسل لي الرمز
            </Go>
          </Band>
        )}
        <PhonePlan
          items={items}
          all={id === 'stopped'}
          answers={answers}
          {...(may ? { onAnswer: answer } : {})}
          {...(items === AGAIN ? { marks: { crown: 'تغيّر سعره', clean: 'جديد' } } : {})}
        />
        <p className="pa-quiet">
          الأسعار بعملتها كما كتبتها العيادة. عندك سؤال؟ اسأل طبيبك قبل أن ترد.
        </p>
      </>
    );
  const own = !['other', 'offline', 'newer', 'stopped', 'completed'].includes(id) && proven;
  const foot = may ? (
    <>
      <p>
        {told.length === 0
          ? 'رد على ما تريد. ما تتركه يبقى معروضًا عليك.'
          : `رددت على ${String(told.length)} من ${String(places.length)}`}
      </p>
      <Go
        disabled={told.length === 0}
        onClick={() => {
          setStep('last');
        }}
      >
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
  ) : own && items.some(open) ? (
    <Go soft onClick={change}>
      غيّر ردي
    </Go>
  ) : undefined;
  return (
    <Phone
      title={title}
      big={big}
      onBack={toList}
      foot={['loading', 'withdrawn', 'error'].includes(id) ? undefined : foot}
    >
      {body}
    </Phone>
  );
}

function Shown({
  id,
  items,
  until,
  changing,
  latest,
}: {
  id: AppCase;
  items: readonly Item[];
  until: string;
  changing: boolean;
  latest: boolean;
}) {
  const offered = items.some((i) => i.state === 'offered');
  const band = (() => {
    if (id === 'offline')
      return <Band>لا اتصال. ترى ما حُفظ على هاتفك اليوم 09:12. الرد يحتاج اتصالًا.</Band>;
    if (id === 'other') return <Band>هذه خطة أبيك. تقرؤها، والرد عليها له وحده من هاتفه.</Band>;
    if (id === 'child') return <Band>أنت ترد عن طفلك لأنه دون 18 سنة.</Band>;
    if (id === 'expired')
      return (
        <Band tone="warning">
          انتهى هذا العرض يوم 10/12/2026، فلم يعد يمكن قبوله. اطلب من العيادة عرضًا جديدًا إن كنت تريد
          العلاج.
        </Band>
      );
    if (id === 'newer')
      return (
        <Band tone="warning">
          غيّرت العيادة هذا العرض، فلم يعد يمكن الرد عليه. اطلب العرض الجديد من العيادة.
        </Band>
      );
    if (id === 'stopped')
      return (
        <Band tone="warning">أوقفت العيادة هذه الخطة يوم 20/01/2027. ما أُنجز منها باقٍ هنا.</Band>
      );
    if (id === 'completed') return <Band tone="success">أُنجز كل ما قبلته في هذه الخطة.</Band>;
    if (latest)
      return <Band>هذا أحدث عرض من طبيبك. ما قبلته من قبل باقٍ بسعره، ونسألك عن الباقي فقط.</Band>;
    if (changing) return <Band>غيّر ما تريد ثم أرسل. لا يتغير شيء قبل أن ترسل.</Band>;
    if (offered) return null;
    return <Band tone="success">وصل ردك إلى العيادة. يمكنك تغييره ما دام العلاج لم يبدأ.</Band>;
  })();
  return (
    <>
      <p className="pa-quiet">{`${DOCTOR} · ${CLINIC}`}</p>
      {offered && id !== 'newer' ? (
        <p>
          {items.some((i) => i.state === 'accepted') ? 'ما لم ترد عليه صالح حتى' : 'صالحة حتى'}{' '}
          <b>{until}</b>
        </p>
      ) : null}
      {band}
    </>
  );
}
