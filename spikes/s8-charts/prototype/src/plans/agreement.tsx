// «اتفاق تقسيط»: the accepted treatments charged at once, and the days they are paid on.
import {
  Badge,
  Button,
  Callout,
  Checkbox,
  DatePicker,
  DecimalField,
  NumberInput,
  Tab,
  TabList,
  TabPanel,
  Tabs,
} from '@shifa/ui';
import { useState } from 'react';
import { Box } from './ask.tsx';
import { Crumbs, Line, PatientHead } from './frame.tsx';
import { type Cur, money, numbered, SIGN } from './model.ts';

interface Work {
  id: string;
  name: string;
  price: number;
  cur: Cur;
}
const ALL: readonly Work[] = [
  { id: 'root', name: 'معالجة لبّية لرحى، 46', price: 60, cur: 'USD' },
  { id: 'crown', name: 'تاج زيركون، 46', price: 108, cur: 'USD' },
  { id: 'implant', name: 'زرعة مع تاجها، 36', price: 450, cur: 'USD' },
  { id: 'fill', name: 'حشوة ضوئية، سطحان، 15', price: 900, cur: 'TRY' },
  { id: 'clean', name: 'تنظيف وتقليح، الفم كله', price: 700, cur: 'TRY' },
];
const NUMBER: Readonly<Record<Cur, string>> = {
  USD: numbered('2027-000412'),
  TRY: numbered('2027-000413'),
  SYP: numbered('2027-000414'),
};
const day = (from: string, months: number) => {
  const [y = 2027, m = 1, d = 5] = from.split('-').map(Number);
  const at = new Date(Date.UTC(y, m - 1 + months, d));
  return `${String(at.getUTCDate()).padStart(2, '0')}/${String(at.getUTCMonth() + 1).padStart(2, '0')}/${String(at.getUTCFullYear())}`;
};
/** Even parts; what is left over goes to the last one. */
const parts = (sum: number, n: number) => {
  const one = Math.floor(sum / n);
  return Array.from({ length: n }, (_, i) => (i === n - 1 ? sum - one * (n - 1) : one));
};

function Schedule({
  cur,
  sum,
  from,
  bad,
  onOk,
}: {
  cur: Cur;
  sum: number;
  from: string;
  bad: boolean;
  onOk: (ok: boolean) => void;
}) {
  const [down, setDown] = useState(String(cur === 'USD' ? Math.min(218, sum) : Math.min(400, sum)));
  const [n, setN] = useState<number | null>(4);
  const [over, setOver] = useState<Readonly<Record<number, string>>>(bad ? { 0: '80' } : {});
  const rest = Math.max(sum - Number(down || 0), 0);
  const rows = parts(rest, n ?? 1).map((p, i) => over[i] ?? String(p));
  const total = Number(down || 0) + rows.reduce((a, b) => a + Number(b || 0), 0);
  const gap = Math.round((sum - total) * 100) / 100;
  const tell = (next: Readonly<Record<number, string>>, d: string, count: number) => {
    const all = parts(Math.max(sum - Number(d || 0), 0), count).map((p, i) => Number(next[i] ?? p));
    onOk(Math.abs(sum - Number(d || 0) - all.reduce((a, b) => a + b, 0)) < 0.005);
  };
  return (
    <Box title={`فاتورة ${SIGN[cur]}`} end={<b className="b2-big">{money(sum, cur)}</b>}>
      <div className="b2-pair">
        <DecimalField
          label="الدفعة الأولى، اليوم"
          unit={SIGN[cur]}
          scale={2}
          value={down}
          onValueChange={(v) => {
            setDown(v);
            setOver({});
            tell({}, v, n ?? 1);
          }}
        />
        <NumberInput
          label="عدد الأقساط بعدها"
          min={1}
          max={24}
          value={n}
          onValueChange={(v) => {
            setN(v);
            setOver({});
            tell({}, down, v ?? 1);
          }}
        />
      </div>
      <ul className="b2-rows">
        {rows.map((r, i) => (
          <li key={String(i)} className="b2-row">
            <span className="b2-what">{`القسط ${String(i + 1)}، ${day(from, i + 1)}`}</span>
            <DecimalField
              aria-label={`مبلغ القسط ${String(i + 1)} بعملة ${SIGN[cur]}`}
              unit={SIGN[cur]}
              size="sm"
              scale={2}
              value={r}
              onValueChange={(v) => {
                const next = { ...over, [i]: v };
                setOver(next);
                tell(next, down, n ?? 1);
              }}
              className="b2-short"
            />
          </li>
        ))}
      </ul>
      {gap === 0 ? (
        <Line icon="check" tone="good">{`المجموع ${money(total, cur)}، كما في الفاتورة`}</Line>
      ) : (
        <Callout
          tone="danger"
          title={gap > 0 ? `ينقص الأقساط ${money(gap, cur)}` : `تزيد الأقساط ${money(-gap, cur)}`}
          action={
            <Button
              size="sm"
              onClick={() => {
                setOver({});
                tell({}, down, n ?? 1);
              }}
            >
              وزّعها بالتساوي
            </Button>
          }
        >
          {`يجب أن يساوي مجموعها ${money(sum, cur)}.`}
        </Callout>
      )}
    </Box>
  );
}

export function Agreement({ id }: { id: 'one' | 'two' | 'gap' | 'done' }) {
  const [picked, setPicked] = useState<readonly string[]>(
    (id === 'one' ? ALL.filter((a) => a.cur === 'USD') : ALL).map((a) => a.id),
  );
  const [from, setFrom] = useState<string | null>('2027-01-05');
  const [bad, setBad] = useState<Partial<Record<Cur, boolean>>>(id === 'gap' ? { USD: true } : {});
  const [done, setDone] = useState(id === 'done');
  const of = ALL.filter((a) => picked.includes(a.id));
  const sums = (['USD', 'TRY'] as const).flatMap((cur) => {
    const sum = of.filter((a) => a.cur === cur).reduce((x, a) => x + a.price, 0);
    return sum > 0 ? [{ cur, sum }] : [];
  });
  const head = (
    <>
      <Crumbs way={['المرضى', 'مريض تجريبي', 'خطة العلاج', 'اتفاق تقسيط']} />
      <PatientHead alerts={false} />
    </>
  );
  if (done)
    return (
      <div className="v-visit">
        {head}
        <Callout tone="success" title="تم الاتفاق، وصدرت فاتورتان">
          {`${NUMBER.USD} بمبلغ 618 دولار، و${NUMBER.TRY} بمبلغ 1,600 ل.ت. لا يُحسب شيء من هذه العلاجات مرة ثانية حين يُنجز.`}
        </Callout>
        <Box title="ما بقي الآن">
          <Line icon="wallet-money">خذ الدفعة الأولى: 218 دولار و400 ل.ت.</Line>
          <div className="v-acts">
            <Button variant="primary" size="lg" startIcon="wallet-money">
              سجّل الدفعة الأولى
            </Button>
            <Button startIcon="printer">اطبع الاتفاق</Button>
            <Button variant="ghost">عد إلى الخطة</Button>
          </div>
        </Box>
      </div>
    );
  return (
    <div className="v-visit">
      {head}
      <h1 className="b2-title">اتفاق تقسيط</h1>
      <p className="text-caption text-text-muted">
        تُحسب العلاجات المختارة كلها اليوم في فاتورة، وتُدفع على مواعيد. لا فائدة ولا زيادة.
      </p>
      <div className="b2-plan">
        <div className="b2-stack">
          {sums.map((s) => (
            <Schedule
              key={`${s.cur}${String(s.sum)}`}
              {...s}
              from={from ?? '2027-01-05'}
              bad={bad[s.cur] === true}
              onOk={(ok) => {
                setBad({ ...bad, [s.cur]: !ok });
              }}
            />
          ))}
          {sums.length === 0 ? <Callout>اختر علاجًا واحدًا على الأقل.</Callout> : null}
        </div>
        <div className="b2-stack">
          <Box title="العلاجات المقبولة">
            {ALL.map((a) => (
              <Checkbox
                key={a.id}
                checked={picked.includes(a.id)}
                description={money(a.price, a.cur)}
                onCheckedChange={(on) => {
                  setPicked(on ? [...picked, a.id] : picked.filter((p) => p !== a.id));
                  setBad({});
                }}
              >
                {a.name}
              </Checkbox>
            ))}
            <DatePicker
              label="يوم الاتفاق"
              value={from}
              onValueChange={setFrom}
              hint="القسط الأول بعده بشهر، في اليوم نفسه."
            />
            <Button
              variant="primary"
              size="lg"
              disabled={sums.length === 0 || sums.some((s) => bad[s.cur])}
              onClick={() => {
                setDone(true);
              }}
            >
              {sums.length > 1 ? 'أصدر الفاتورتين' : 'أصدر الفاتورة'}
            </Button>
            <Line icon="info">الفاتورة الصادرة لا تُحذف. إن توقف العلاج تُخفَّض بما لم يُنجز.</Line>
          </Box>
        </div>
      </div>
    </div>
  );
}

const SIDES = [
  {
    cur: 'USD' as Cur,
    agreed: 618,
    done: 60,
    charged: 618,
    paid: 418,
    left: 200,
    ahead: 358,
    late: '100 دولار منذ 05/04/2027',
  },
  {
    cur: 'TRY' as Cur,
    agreed: 1600,
    done: 1600,
    charged: 1600,
    paid: 1600,
    left: 0,
    ahead: 0,
    late: '',
  },
];
/** What the plan costs, what is done of it, and what was paid. */
export function Account({ id }: { id: 'usual' | 'late' | 'empty' }) {
  return (
    <div className="v-visit">
      <Crumbs way={['المرضى', 'مريض تجريبي', 'خطة العلاج']} />
      <PatientHead
        alerts={false}
        {...(id === 'late' ? { late: 'قسط متأخر: 100 دولار منذ 05/04/2027' } : {})}
      />
      <Tabs defaultValue="money">
        <div className="v-tabs">
          <TabList aria-label="أقسام الخطة">
            <Tab value="work">العلاجات</Tab>
            <Tab value="money">الحساب</Tab>
          </TabList>
        </div>
        <TabPanel value="work" className="pt-0">
          <p className="text-caption text-text-muted">كما في المجموعة الأولى من الرسوم.</p>
        </TabPanel>
        <TabPanel value="money" className="pt-0">
          <div className="b2-stack">
            {SIDES.map((s) => {
              const none = id === 'empty';
              const rows = [
                ['المتفق عليه', money(s.agreed, s.cur)],
                ['قيمة ما أُنجز', money(none ? 0 : s.done, s.cur)],
                ['صدرت به فواتير', money(none ? 0 : s.charged, s.cur)],
                ['دُفع', money(none ? 0 : s.paid, s.cur)],
                ['بقي على المريض', money(none ? 0 : s.left, s.cur)],
              ] as const;
              return (
                <Box
                  key={s.cur}
                  title={s.cur === 'USD' ? 'بالدولار' : 'بالليرة التركية'}
                  end={
                    id === 'late' && s.late ? (
                      <Badge tone="danger">متأخر</Badge>
                    ) : !none && s.left === 0 ? (
                      <Badge tone="success">مدفوع كله</Badge>
                    ) : undefined
                  }
                >
                  <dl className="b2-account">
                    {rows.map(([k, v], i) => (
                      <div key={k} data-strong={i === 4}>
                        <dt>{k}</dt>
                        <dd>
                          <bdi>{v}</bdi>
                        </dd>
                      </div>
                    ))}
                  </dl>
                  {!none && s.ahead > 0 ? (
                    <Line icon="info">
                      {`مدفوع مقدمًا ${money(s.ahead, s.cur)}: دفعها المريض عن علاج لم يُنجز بعد.`}
                    </Line>
                  ) : null}
                </Box>
              );
            })}
            {id === 'empty' ? (
              <Callout title="لا فاتورة لهذه الخطة بعد">
                يُحسب كل علاج يوم يُنجز. إن أراد المريض التقسيط فاعقد اتفاقًا على الخطة كلها.
              </Callout>
            ) : (
              <Box title="فواتير هذه الخطة">
                <ul className="b2-rows">
                  <li className="b2-row">
                    <span className="b2-what">
                      <b>{`${NUMBER.USD} · 618 دولار`}</b>
                      <span className="text-caption text-text-muted">
                        اتفاق تقسيط، خطة العلاج، 05/01/2027 · القسط التالي 05/04/2027
                      </span>
                    </span>
                    <Button size="sm">افتحها</Button>
                  </li>
                  <li className="b2-row">
                    <span className="b2-what">
                      <b>{`${NUMBER.TRY} · 1,600 ل.ت`}</b>
                      <span className="text-caption text-text-muted">
                        اتفاق تقسيط، خطة العلاج، 05/01/2027 · مدفوعة
                      </span>
                    </span>
                    <Button size="sm">افتحها</Button>
                  </li>
                </ul>
              </Box>
            )}
            <div className="v-acts">
              {id === 'empty' ? (
                <Button variant="primary" startIcon="wallet-money">
                  اتفاق تقسيط
                </Button>
              ) : (
                <>
                  <Button variant="primary" startIcon="wallet-money">
                    سجّل دفعة
                  </Button>
                  <Button>أوقف الخطة أو أخرج علاجًا</Button>
                </>
              )}
            </div>
          </div>
        </TabPanel>
      </Tabs>
    </div>
  );
}
