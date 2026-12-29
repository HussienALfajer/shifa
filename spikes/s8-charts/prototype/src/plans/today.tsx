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
import { Crumbs, Line, openCase, PatientHead } from './frame.tsx';
import { type Cur, money } from './model.ts';
import { ASKS, KEPT, STANDS, type TodayCase, WORK } from './today-data.ts';

interface Charge {
  name: string;
  price: number;
  cur: Cur;
}
function Confirm({ id, onDone }: { id: TodayCase; onDone: (c: Charge | undefined) => void }) {
  const [which, setWhich] = useState<string | null>(id === 'bare' ? 'f2' : null);
  const [units, setUnits] = useState<number | null>(4);
  const [other, setOther] = useState(false);
  if (id === 'count' || id === 'count-agreed') {
    const n = units ?? 3;
    const more = Math.max(n - 3, 0);
    const agreed = id === 'count-agreed';
    return (
      <Ask
        title="كم وحدة أنجزت؟"
        text="سجّلت على المخطط 4 وحدات، وقبل المريض 3."
        ok={
          agreed
            ? n > 3
              ? `أضف ${money(more * 120, 'USD')} إلى الحساب`
              : 'احفظ دون إضافة'
            : `أضف ${money(n * 120, 'USD')} إلى الحساب`
        }
        off={!units}
        onClose={() => {
          onDone(undefined);
        }}
        onOk={() => {
          onDone(
            agreed
              ? { name: `جسر زيركون، ${String(more)} وحدة زائدة`, price: more * 120, cur: 'USD' }
              : { name: `جسر زيركون، ${String(n)} وحدات`, price: n * 120, cur: 'USD' },
          );
        }}
      >
        <NumberInput label="الوحدات" min={1} max={14} value={units} onValueChange={setUnits} />
        <Line icon="info">
          {agreed && n < 3
            ? 'أُنجز أقل مما حُسب. تنتظر الوحدة الناقصة تخفيضًا في «حسابات تحتاج مراجعة».'
            : agreed && n > 3
              ? 'ثلاث وحدات محسوبة في الاتفاق. الزائدة وحدها سطر جديد بسعر الوحدة نفسه.'
              : n === 3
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

function Invoice({
  added,
  hidden,
  issued,
}: {
  added: Charge | undefined;
  hidden: boolean;
  issued: boolean;
}) {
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
    <Box
      title="حساب الزيارة"
      end={<Badge>{issued ? 'صدرت الفاتورة 000431' : 'لم يصدر بعد'}</Badge>}
    >
      <ul className="b2-rows">
        <li className="b2-row">
          <span className="b2-what">كشف أسنان</span>
          <bdi>350 ل.ت</bdi>
        </li>
        {added && added.price > 0 ? (
          <li className="b2-row" data-new="true">
            <span className="b2-what">
              {added.name}
              <small className="text-caption text-text-muted">
                {issued ? 'صدرت في الفاتورة' : 'أضيف الآن'}
              </small>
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
    id === 'issued' ? 'done' : first ? (ASKS[id] ? 'consent' : 'price') : 'todo',
  );
  const [added, setAdded] = useState<Charge | undefined>(
    id === 'issued' ? { name: 'تاج زيركون، 46', price: 108, cur: 'USD' } : undefined,
  );
  const [undone, setUndone] = useState(false);
  const [went, setWent] = useState(false);
  const ask = ASKS[id];
  const asksPrice = ['bare', 'several', 'count', 'count-agreed'].includes(id);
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
    issued: 'أُضيف 108 دولار، ثم أصدر الاستقبال فاتورة الزيارة.',
    ...(id === 'count-agreed' && added?.price === 0
      ? { 'count-agreed': 'لم يُضف شيء: ما أُنجز محسوب في اتفاق التقسيط.' }
      : {}),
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
                      <Badge tone="warning">{went ? KEPT[id] : (STANDS[id] ?? 'دون موافقة')}</Badge>
                    ) : null}
                  </span>
                </div>
                {step === 'done' ? (
                  <Button
                    startIcon="restart"
                    onClick={() => {
                      setStep('todo');
                      if (id === 'issued') setUndone(true);
                      else setAdded(undefined);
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
              {undone ? (
                <Callout tone="warning" title="تراجعت على المخطط وحده">
                  صدرت الفاتورة قبل التراجع، فبقي التاج فيها. ينتظر قرارًا في «حسابات تحتاج مراجعة».
                </Callout>
              ) : null}
            </Box>
            <Invoice added={added} hidden={id === 'no-prices'} issued={id === 'issued'} />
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
            openCase(id === 'consent-offline' ? 'consent-paper' : 'consent-new');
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
            {`المتابعة ممكنة دائمًا. يُحفظ مع العلاج: «${KEPT[id] ?? ''}»، واسمك والوقت.`}
          </Line>
        </Ask>
      ) : null}
    </div>
  );
}
