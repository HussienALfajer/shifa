// Stopping a plan, or taking a treatment off it: what is cancelled, what the invoice becomes, and
// what happens to money paid too much.
import { Badge, Button, Callout, Checkbox, Input, Radio, RadioGroup, Select } from '@shifa/ui';
import { useState } from 'react';
import { Ask, Box, Pairs } from './ask.tsx';
import { Crumbs, Line, PatientHead } from './frame.tsx';
import { type Item, money, numbered } from './model.ts';

const INVOICE = numbered('2027-000412');
const TOTAL = 618;
const PAID = 418;
const OFF = [
  { id: 'crown', name: 'تاج زيركون، 46', price: 108 },
  { id: 'implant', name: 'زرعة مع تاجها، 36', price: 450 },
] as const;
const DATES = [
  { on: '05/01/2027', sum: 218 },
  { on: '05/02/2027', sum: 100 },
  { on: '05/03/2027', sum: 100 },
  { on: '05/04/2027', sum: 100 },
  { on: '05/05/2027', sum: 100 },
];
/** The schedule cut from its last day back, until it adds up to what stays. */
function cut(stays: number) {
  let room = stays;
  return DATES.map((d) => {
    const now = Math.min(d.sum, room);
    room -= now;
    return { ...d, now };
  });
}
const REASONS = ['سافر المريض', 'غيّر المريض رأيه', 'العلاج لم يعد ممكنًا', 'سبب آخر'].map((r) => ({
  value: r,
  label: r,
}));

/** The reason a plan of which nothing was charged is stopped for. */
export function StopLight({
  count,
  begun,
  onStop,
  onClose,
}: {
  count: number;
  /** B-03b: a treatment of the plan that has begun. */
  begun?: Item | undefined;
  onStop: (reason: string) => void;
  onClose: () => void;
}) {
  const [reason, setReason] = useState<string | null>(null);
  return (
    <Ask
      title="إيقاف الخطة"
      text="لم يُحسب شيء من هذه الخطة بعد، فلا فاتورة تتغيّر."
      ok="أوقف الخطة"
      danger
      off={!reason}
      onOk={() => {
        onStop(reason ?? '');
      }}
      onClose={onClose}
    >
      {begun ? (
        <Callout tone="warning" title={`بدأت ${begun.name}، ${begun.at}`}>
          {`عُملت منها ${begun.begun?.times ?? ''} ولم تكتمل، ولم يُحسب منها شيء. إن دفع المريض على الحساب رُدّ إليه ما دفعه، ما لم تُضف أجر ما أُنجز. يبقى السن ظاهرًا «بدأ ولم يكتمل».`}
        </Callout>
      ) : null}
      <Line icon="info">
        {`تُلغى علاجاتها (${String(count)})، وتبقى الخطة للقراءة. تبقى الأسنان «مخطط لها» على المخطط.`}
      </Line>
      <Select label="السبب" required items={REASONS} value={reason} onValueChange={setReason} />
    </Ask>
  );
}

export function Stop({
  id,
}: {
  id: 'plan' | 'one' | 'light' | 'denied' | 'done' | 'clash' | 'mixed' | 'no-refund';
}) {
  const [off, setOff] = useState<readonly string[]>(
    id === 'one' ? ['crown'] : OFF.map((o) => o.id),
  );
  const [reason, setReason] = useState<string | null>(
    ['plan', 'mixed', 'no-refund'].includes(id) ? 'سافر المريض' : null,
  );
  const [other, setOther] = useState('');
  const [back, setBack] = useState<string | null>(id === 'done' ? 'cash' : null);
  const [sure, setSure] = useState(false);
  const [done, setDone] = useState(id === 'done');
  const [clash, setClash] = useState(id === 'clash');
  const [loose, setLoose] = useState(id === 'mixed');
  /** The payment of a moment ago counts once the new amounts are shown. */
  const paid = id === 'clash' && !clash ? PAID + 100 : PAID;
  const less = OFF.filter((o) => off.includes(o.id)).reduce((n, o) => n + o.price, 0);
  const now = TOTAL - less;
  const excess = Math.max(paid - now, 0);
  const all = off.length === OFF.length;
  const said = reason !== null && (reason !== 'سبب آخر' || other.trim() !== '');
  const head = (
    <>
      <Crumbs way={['المرضى', 'مريض تجريبي', 'خطة العلاج', 'إيقاف']} />
      <PatientHead alerts={false} />
    </>
  );
  if (id === 'light')
    return (
      <div className="v-visit">
        {head}
        <StopLight count={5} onStop={() => undefined} onClose={() => undefined} />
      </div>
    );
  if (id === 'denied')
    return (
      <div className="v-visit">
        {head}
        <Callout title="في هذه الخطة علاجات محسوبة، ولا يحق لك تخفيض الفاتورة">
          يوقفها صاحب العيادة أو المحاسب. لم يتغيّر شيء. ما لم يُحسب منها يستطيع الطبيب إلغاءه.
        </Callout>
      </div>
    );
  if (done)
    return (
      <div className="v-visit">
        {head}
        <Callout tone="success" title={all ? 'توقفت الخطة' : 'خرج العلاج من الخطة'}>
          {`خُفّضت الفاتورة ${INVOICE} بمبلغ ${money(less, 'USD')}، بالتخفيض رقم ${numbered('2027-000019')}.${loose ? ' وأُلغيت حشوة السن 25، ولم تكن محسوبة.' : ''}`}
        </Callout>
        <Box
          title={`الفاتورة ${INVOICE}`}
          end={
            <Badge tone={now > paid ? 'warning' : 'success'}>
              {now > paid ? 'مدفوعة جزئيًا' : 'مدفوعة'}
            </Badge>
          }
        >
          <p className="text-caption text-text-muted">خطة العلاج، د. سمر العلي · 05/01/2027</p>
          <ul className="b2-rows">
            {[
              ['معالجة لبّية لرحى، 46', '60 دولار', false],
              ['تاج زيركون، 46', '108 دولار', off.includes('crown')],
              ['زرعة مع تاجها، 36', '450 دولار', off.includes('implant')],
            ].map(([n, p, gone]) => (
              <li key={String(n)} className="b2-row" data-gone={gone === true}>
                <span className="b2-what">
                  <b>{n}</b>
                  {gone ? (
                    <small className="text-caption text-text-muted">
                      {`أُخرج بالتخفيض ${numbered('2027-000019')}`}
                    </small>
                  ) : null}
                </span>
                <span className="b2-price">
                  <b>
                    <bdi>{p}</bdi>
                  </b>
                </span>
              </li>
            ))}
          </ul>
          <Pairs
            rows={[
              ['المجموع عند الإصدار', money(TOTAL, 'USD')],
              ['التخفيض، 20/03/2027', `− ${money(less, 'USD')}`],
              ['المجموع الآن', money(now, 'USD'), true],
              ['دُفع', money(paid, 'USD')],
              ...(excess > 0
                ? ([
                    [
                      back === 'keep' ? 'بقي رصيدًا له في العيادة' : 'رُدّ إلى المريض نقدًا',
                      money(excess, 'USD'),
                    ],
                  ] as const)
                : ([['بقي على المريض', money(now - paid, 'USD')]] as const)),
            ]}
          />
          <div className="v-acts">
            <Button startIcon="printer">اطبع التخفيض</Button>
          </div>
        </Box>
      </div>
    );
  return (
    <div className="v-visit">
      {head}
      <h1 className="b2-title">{all ? 'إيقاف الخطة' : 'إخراج علاج من الخطة'}</h1>
      {clash ? (
        <Callout
          tone="warning"
          title="سُجّلت دفعة على هذه الفاتورة قبل لحظات"
          action={
            <Button
              size="sm"
              onClick={() => {
                setClash(false);
              }}
            >
              اعرض المبالغ الجديدة
            </Button>
          }
        >
          لم يتوقف شيء. راجع المبالغ بعد الدفعة ثم أكّد من جديد.
        </Callout>
      ) : null}
      <div className="b2-plan" data-last="true">
        <div className="b2-stack">
          <Box title="1. ما يخرج من الخطة">
            <Checkbox
              checked={false}
              disabled
              description="60 دولار · أُنجزت 05/01/2027، فتبقى محسوبة"
            >
              معالجة لبّية لرحى، 46
            </Checkbox>
            {OFF.map((o) => (
              <Checkbox
                key={o.id}
                checked={off.includes(o.id)}
                description={`${money(o.price, 'USD')} · ${off.includes(o.id) ? 'يخرج من الخطة والفاتورة' : 'يبقى'}`}
                onCheckedChange={(on) => {
                  setOff(on ? [...off, o.id] : off.filter((x) => x !== o.id));
                  setBack(null);
                }}
              >
                {o.name}
              </Checkbox>
            ))}
            {id === 'mixed' ? (
              <Checkbox
                checked={loose}
                onCheckedChange={setLoose}
                description={`900 ل.ت · قبلها المريض لاحقًا ولم تُحسب، ${loose ? 'فتُلغى فورًا دون تخفيض' : 'تبقى'}`}
              >
                حشوة ضوئية، سطحان، 25
              </Checkbox>
            ) : null}
            <Line icon="info">علّم كل علاج لن يُنجز.</Line>
          </Box>
          <Box title="2. السبب">
            <Select
              label="لماذا؟"
              required
              items={REASONS}
              value={reason}
              onValueChange={setReason}
            />
            {reason === 'سبب آخر' ? (
              <Input label="اكتب السبب" value={other} onValueChange={setOther} required />
            ) : null}
          </Box>
          {excess > 0 ? (
            <Box title={`3. دفع المريض ${money(excess, 'USD')} زيادة`}>
              <RadioGroup label="ماذا نفعل بها؟" value={back} onValueChange={setBack}>
                <Radio
                  value="cash"
                  disabled={id === 'no-refund'}
                  description={
                    id === 'no-refund'
                      ? 'لا يحق لك رد المال. يردّه صاحب العيادة أو المحاسب.'
                      : 'من صندوق اليوم، ويُطبع إيصال بها.'
                  }
                >
                  {`تُردّ إليه الآن: ${money(excess, 'USD')}`}
                </Radio>
                <Radio value="keep" description="تُستعمل في فاتورة قادمة، أو تُردّ لاحقًا.">
                  تبقى رصيدًا له في العيادة
                </Radio>
              </RadioGroup>
            </Box>
          ) : less > 0 ? (
            <Box title="3. الأقساط بعد التخفيض">
              <ul className="b2-rows">
                {cut(now).map((d, i) => (
                  <li key={d.on} className="b2-row" data-gone={d.now === 0}>
                    <span className="b2-what">
                      <b>{i === 0 ? `الدفعة الأولى، ${d.on}` : `القسط ${String(i)}، ${d.on}`}</b>
                    </span>
                    {i < 3 ? <Badge tone="success">مدفوع</Badge> : null}
                    <span className="b2-price">
                      {d.now !== d.sum && d.now > 0 ? (
                        <s className="text-caption text-text-muted">{money(d.sum, 'USD')}</s>
                      ) : null}
                      <b>
                        <bdi>{money(d.now || d.sum, 'USD')}</bdi>
                      </b>
                    </span>
                  </li>
                ))}
              </ul>
              <Line icon="info">يُحذف من آخر الأقساط، ولا يتغيّر موعد.</Line>
            </Box>
          ) : null}
        </div>
        <Box title={`الفاتورة ${INVOICE}`}>
          <Pairs
            rows={[
              ['المجموع الآن', money(TOTAL, 'USD')],
              ['التخفيض', `− ${money(less, 'USD')}`],
              ['المجموع بعده', money(now, 'USD'), true],
              ['دفع المريض', money(paid, 'USD')],
              excess > 0
                ? ['زيادة للمريض', money(excess, 'USD'), true]
                : ['يبقى عليه', money(now - paid, 'USD'), true],
            ]}
          />
          <Line icon="info">فاتورة الليرة التركية لا تتغيّر: أُنجز كل ما فيها ودُفع، 1,600 ل.ت.</Line>
          <Line icon="info">تبقى الفاتورة برقمها وتاريخها ودفعاتها، ويُكتب التخفيض معها.</Line>
          <Button
            variant="danger"
            size="lg"
            disabled={less === 0 || !said || (excess > 0 && !back) || clash}
            onClick={() => {
              setSure(true);
            }}
          >
            {all ? 'أوقف الخطة' : 'أخرج العلاج'}
          </Button>
        </Box>
      </div>
      {sure ? (
        <Ask
          title={`تخفيض الفاتورة بمبلغ ${money(less, 'USD')}؟`}
          text={
            back === 'cash'
              ? `ويُردّ إلى المريض ${money(excess, 'USD')} نقدًا. لا يمكن التراجع عن التخفيض بعد تأكيده.`
              : back === 'keep'
                ? `ويبقى للمريض ${money(excess, 'USD')} رصيدًا في العيادة. لا يمكن التراجع عن التخفيض بعد تأكيده.`
                : 'لا يمكن التراجع عن التخفيض بعد تأكيده.'
          }
          ok="أكّد التخفيض"
          danger
          onOk={() => {
            setDone(true);
          }}
          onClose={() => {
            setSure(false);
          }}
        />
      ) : null}
    </div>
  );
}
