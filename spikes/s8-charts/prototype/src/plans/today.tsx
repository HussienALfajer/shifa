// «تم اليوم»: the treatment is done, and its price goes to the visit's invoice by itself.
import {
  Badge,
  Button,
  Callout,
  NumberInput,
  Radio,
  RadioGroup,
  Select,
  Tab,
  TabList,
  TabPanel,
  Tabs,
} from '@shifa/ui';
import { type ReactNode, useState } from 'react';
import { Ask, Box } from './ask.tsx';
import { Crumbs, Line, PatientHead } from './frame.tsx';
import { type Cur, money } from './model.ts';

export type TodayCase =
  | 'plan'
  | 'bare'
  | 'several'
  | 'unpriced'
  | 'count'
  | 'agreed'
  | 'unaccepted'
  | 'offline'
  | 'no-prices'
  | 'consent'
  | 'refused'
  | 'withdrawn'
  | 'old'
  | 'consent-offline';
interface Work {
  at: string;
  place: string;
  sign: string;
  plan?: string;
  price?: number;
  cur?: Cur;
  note?: string;
}
const CROWN: Work = {
  at: '46',
  place: 'الرحى الأولى السفلية اليمنى',
  sign: 'تاج زيركون',
  plan: 'في الخطة بسعر 108 دولار، قبله المريض',
  price: 108,
  cur: 'USD',
};
const FILL: Work = {
  at: '25',
  place: 'الضاحك الثاني العلوي الأيسر',
  sign: 'حشوة كومبوزيت، سطحان',
  note: 'ليست في خطة. سُجّلت في هذه الزيارة.',
};
const PULL: Work = {
  at: '18',
  place: 'الرحى الثالثة العلوية اليمنى',
  sign: 'قلع بسيط',
  plan: 'في الخطة بسعر 500 ل.ت، قبله المريض',
  price: 500,
  cur: 'TRY',
};
const WORK: Readonly<Record<TodayCase, Work>> = {
  plan: CROWN,
  bare: FILL,
  several: { ...FILL, sign: 'تاج، ولم يُسجَّل نوعه' },
  unpriced: { ...FILL, at: '11', place: 'الثنية العلوية اليمنى', sign: 'وجه خزفي' },
  count: {
    at: '35 إلى 37',
    place: 'السفلي الأيسر',
    sign: 'جسر زيركون، 3 وحدات',
    plan: 'في الخطة: 3 وحدات × 120 دولار، قبلها المريض',
    price: 480,
    cur: 'USD',
  },
  agreed: { ...CROWN, plan: 'محسوب في اتفاق التقسيط، الفاتورة 000412' },
  unaccepted: { ...CROWN, plan: 'في خطة معروضة بسعر 108 دولار، لم يردّ المريض بعد' },
  offline: CROWN,
  'no-prices': { ...CROWN, plan: 'في الخطة، قبله المريض' },
  consent: PULL,
  refused: PULL,
  withdrawn: PULL,
  old: PULL,
  'consent-offline': PULL,
};
const ASKS: Partial<Record<TodayCase, readonly [string, string]>> = {
  consent: ['لا موافقة موقّعة على قلع السن 18', 'توقيعها قبل القلع يحمي المريض ويحميك.'],
  refused: [
    'رفض المريض الموافقة على قلع السن 18',
    'سُجّل رفضه اليوم 10:05: «أريد أن أفكر». تأكد منه قبل أن تتابع.',
  ],
  withdrawn: [
    'سحب المريض موافقته على قلع السن 18',
    'وقّعها في 02/01/2027، وسحبها في 10/01/2027. تأكد منه قبل أن تتابع.',
  ],
  old: [
    'الموافقة على قلع السن 18 قديمة',
    'وُقّعت قبل أكثر من 6 أشهر، في 03/06/2026. الأفضل أن يوقّع من جديد.',
  ],
  'consent-offline': [
    'لا موافقة على قلع السن 18 في هذا الجهاز',
    'لا اتصال الآن، فقد تكون موقّعة على جهاز آخر. التوقيع على الشاشة يحتاج اتصالًا.',
  ],
};
interface Charge {
  name: string;
  price: number;
  cur: Cur;
}
function Confirm({ id, onDone }: { id: TodayCase; onDone: (c: Charge | undefined) => void }) {
  const [which, setWhich] = useState<string | null>(id === 'bare' ? 'f2' : null);
  const [units, setUnits] = useState<number | null>(4);
  const [other, setOther] = useState(false);
  if (id === 'count') {
    const n = units ?? 3;
    return (
      <Ask
        title="كم وحدة أنجزت؟"
        text="سجّلت على المخطط 4 وحدات، وقبل المريض 3."
        ok={`أضف ${money(n * 120, 'USD')} إلى الحساب`}
        off={!units}
        onClose={() => {
          onDone(undefined);
        }}
        onOk={() => {
          onDone({ name: `جسر زيركون، ${String(n)} وحدات`, price: n * 120, cur: 'USD' });
        }}
      >
        <NumberInput label="الوحدات" min={1} max={14} value={units} onValueChange={setUnits} />
        <Line icon="info">
          {n === 3
            ? 'كما قبلها المريض: 360 دولار.'
            : `سعر الوحدة كما قبله المريض: 120 دولار. الفرق عن الخطة ${money((n - 3) * 120, 'USD')}.`}
        </Line>
      </Ask>
    );
  }
  const list: Readonly<Record<string, Charge>> = {
    f1: { name: 'حشوة ضوئية، سطح واحد', price: 600, cur: 'TRY' },
    f2: { name: 'حشوة ضوئية، سطحان', price: 900, cur: 'TRY' },
    c1: { name: 'تاج زيركون', price: 120, cur: 'USD' },
    c2: { name: 'تاج خزف على معدن', price: 70, cur: 'USD' },
  };
  const offer = id === 'bare' ? ['f2'] : ['c1', 'c2'];
  const taken = which ? list[which] : undefined;
  return (
    <Ask
      title={`ما يُحسب على السن ${WORK[id].at}`}
      text={
        id === 'bare'
          ? 'أُنجز دون خطة. هذا العلاج يناسبه، بسعر اليوم.'
          : 'أكثر من علاج في قائمة العيادة يناسب هذا التاج. آخر ما اخترته أولًا.'
      }
      ok={
        which === 'free'
          ? 'أُنجز دون حساب'
          : taken
            ? `أضف ${money(taken.price, taken.cur)} إلى الحساب`
            : 'اختر علاجًا'
      }
      off={!which}
      onClose={() => {
        onDone(undefined);
      }}
      onOk={() => {
        onDone(taken ?? { name: '', price: 0, cur: 'USD' });
      }}
    >
      <RadioGroup label="العلاج" value={which} onValueChange={setWhich}>
        {[...offer.map((k) => [k, list[k]] as const)].map(([k, c]) =>
          c ? <Radio key={k} value={k}>{`${c.name}، ${money(c.price, c.cur)}`}</Radio> : null,
        )}
        <Radio value="free" description="يُسجَّل العلاج، ولا يدفع المريض شيئًا.">
          دون حساب
        </Radio>
      </RadioGroup>
      {other ? (
        <Select
          label="علاج آخر من القائمة"
          items={Object.entries(list).map(([k, c]) => ({
            value: k,
            label: `${c.name}، ${money(c.price, c.cur)}`,
          }))}
          value={which === 'free' ? null : which}
          onValueChange={setWhich}
        />
      ) : (
        <div>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setOther(true);
            }}
          >
            علاج آخر من القائمة
          </Button>
        </div>
      )}
    </Ask>
  );
}

function Invoice({ added, hidden }: { added: Charge | undefined; hidden: boolean }) {
  const usd = added?.cur === 'USD' ? added.price : 0;
  const tl = 350 + (added?.cur === 'TRY' ? added.price : 0);
  if (hidden)
    return (
      <Box title="حساب الزيارة">
        <p className="text-caption text-text-muted">
          يُضاف ما تنجزه إلى الحساب وحده. الأسعار لا تظهر لك.
        </p>
      </Box>
    );
  return (
    <Box title="حساب الزيارة" end={<Badge>لم يصدر بعد</Badge>}>
      <ul className="b2-rows">
        <li className="b2-row">
          <span className="b2-what">كشف أسنان</span>
          <bdi>350 ل.ت</bdi>
        </li>
        {added && added.price > 0 ? (
          <li className="b2-row" data-new="true">
            <span className="b2-what">
              {added.name}
              <small className="text-caption text-text-muted">أضيف الآن</small>
            </span>
            <bdi>{money(added.price, added.cur)}</bdi>
          </li>
        ) : null}
      </ul>
      <dl className="b2-sums" data-big="true">
        {[
          ...(usd > 0 ? [['بالدولار', money(usd, 'USD')]] : []),
          ['بالليرة التركية', money(tl, 'TRY')],
        ].map(([k, v]) => (
          <div key={k}>
            <dt className="text-caption text-text-muted">{k}</dt>
            <dd>
              <b>
                <bdi>{v}</bdi>
              </b>
            </dd>
          </div>
        ))}
      </dl>
      {usd > 0 ? <Line icon="info">لكل عملة فاتورتها.</Line> : null}
    </Box>
  );
}

export function Today({ id, first }: { id: TodayCase; first?: 'ask' }) {
  const work = WORK[id];
  const [step, setStep] = useState<'todo' | 'price' | 'consent' | 'done'>(
    first ? (ASKS[id] ? 'consent' : 'price') : 'todo',
  );
  const [added, setAdded] = useState<Charge>();
  const [went, setWent] = useState(false);
  const ask = ASKS[id];
  const asksPrice = ['bare', 'several', 'count'].includes(id);
  const finish = () => {
    if (work.price && !['agreed', 'no-prices', 'offline'].includes(id))
      setAdded({ name: `${work.sign}، ${work.at}`, price: work.price, cur: work.cur ?? 'USD' });
    setStep('done');
  };
  const says: Partial<Record<TodayCase, ReactNode>> = {
    agreed: 'لا يُضاف شيء: حُسب في اتفاق التقسيط.',
    offline: 'حُفظ على هذا الجهاز. يُضاف إلى الحساب حين يعود الاتصال، مرة واحدة.',
    unpriced: 'لا علاج مسعّر لهذا في قائمة العيادة. ينتظر سعرًا في «حسابات تحتاج مراجعة».',
    'no-prices': 'أُضيف إلى الحساب.',
  };
  return (
    <div className="v-visit">
      <Crumbs way={['دوري', 'الزيارة', 'مريض تجريبي']} />
      <PatientHead />
      <Tabs value="teeth">
        <div className="v-tabs">
          <TabList aria-label="أقسام الزيارة">
            <Tab value="note">الملاحظة</Tab>
            <Tab value="teeth">الأسنان</Tab>
            <Tab value="plans">الخطط</Tab>
          </TabList>
          {id === 'offline' || id === 'consent-offline' ? (
            <Badge tone="warning" icon="wifi-slash">
              لا اتصال
            </Badge>
          ) : null}
        </div>
        <TabPanel value="teeth" className="pt-0">
          <div className="b2-plan">
            <Box title={work.at.length > 3 ? `الأسنان ${work.at}` : `السن ${work.at}`}>
              <p className="text-caption text-text-muted">{work.place}</p>
              <div className="b2-row">
                <div className="b2-what">
                  <b>{work.sign}</b>
                  <span className="text-caption text-text-muted">{work.plan ?? work.note}</span>
                  <span className="b2-tags">
                    {step === 'done' ? (
                      <Badge tone="success">أُنجز اليوم</Badge>
                    ) : (
                      <Badge tone="info">مخطط له</Badge>
                    )}
                    {step === 'done' && id === 'unaccepted' ? (
                      <Badge tone="warning">أُنجز دون قبول مسجّل</Badge>
                    ) : null}
                    {went || (ask && step !== 'done') ? (
                      <Badge tone="warning">{went ? 'أُنجز دون موافقة' : 'دون موافقة'}</Badge>
                    ) : null}
                  </span>
                </div>
                {step === 'done' ? (
                  <Button
                    startIcon="restart"
                    onClick={() => {
                      setStep('todo');
                      setAdded(undefined);
                      setWent(false);
                    }}
                  >
                    تراجع
                  </Button>
                ) : (
                  <Button
                    variant="primary"
                    size="lg"
                    startIcon="check"
                    onClick={() => {
                      if (ask) setStep('consent');
                      else if (asksPrice) setStep('price');
                      else finish();
                    }}
                  >
                    تم اليوم
                  </Button>
                )}
              </div>
              {step === 'done' ? (
                <Callout tone={id === 'unpriced' || id === 'offline' ? 'warning' : 'success'}>
                  {says[id] ??
                    (added && added.price > 0
                      ? `أُضيف ${money(added.price, added.cur)} إلى حساب الزيارة. يمكنك التراجع حتى توقّع الزيارة.`
                      : 'أُنجز دون حساب. لا يدفع المريض عنه شيئًا.')}
                </Callout>
              ) : null}
            </Box>
            <Invoice added={added} hidden={id === 'no-prices'} />
          </div>
        </TabPanel>
      </Tabs>
      {step === 'price' ? (
        <Confirm
          id={id}
          onDone={(c) => {
            if (c) {
              setAdded(c);
              setStep('done');
            } else setStep('todo');
          }}
        />
      ) : null}
      {step === 'consent' && ask ? (
        <Ask
          title={ask[0]}
          text={ask[1]}
          ok={id === 'consent-offline' ? 'اطبع موافقة فارغة' : 'وقّع الآن'}
          no="متابعة دون موافقة"
          onOk={() => {
            setStep('todo');
          }}
          onNo={() => {
            setWent(true);
            finish();
          }}
          onClose={() => {
            setStep('todo');
          }}
        >
          <Line icon="info">
            المتابعة ممكنة دائمًا. يُحفظ مع العلاج أنه أُنجز دون موافقة، واسمك والوقت.
          </Line>
        </Ask>
      ) : null}
    </div>
  );
}
