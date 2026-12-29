// «اتفاق تقسيط»: the accepted treatments charged at once, and the days they are paid on.
import { Button, Callout, Checkbox, DatePicker, DecimalField, NumberInput } from '@shifa/ui';
import { useState } from 'react';
import { INVOICES } from './agreement-numbers.ts';
import { Box } from './ask.tsx';
import { Crumbs, Line, openCase, PatientHead } from './frame.tsx';
import { type Cur, money, SIGN } from './model.ts';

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
/** The same day some months later, or the last day of a shorter month. */
const day = (from: string, months: number) => {
  const [y = 2027, m = 1, d = 5] = from.split('-').map(Number);
  const last = new Date(Date.UTC(y, m + months, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + months, Math.min(d, last))).toISOString().slice(0, 10);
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
  onOk: (ok: boolean, down: number) => void;
}) {
  const [down, setDown] = useState(String(cur === 'USD' ? Math.min(218, sum) : Math.min(400, sum)));
  const [n, setN] = useState<number | null>(4);
  const [over, setOver] = useState<Readonly<Record<number, string>>>(bad ? { 0: '80' } : {});
  const [dates, setDates] = useState<Readonly<Record<number, string>>>({});
  const tooMuch = Number(down || 0) > sum;
  const rest = Math.max(sum - Number(down || 0), 0);
  const rows = parts(rest, n ?? 1).map((p, i) => over[i] ?? String(p));
  const total = Number(down || 0) + rows.reduce((a, b) => a + Number(b || 0), 0);
  const gap = Math.round((sum - total) * 100) / 100;
  const tell = (next: Readonly<Record<number, string>>, d: string, count: number) => {
    const all = parts(Math.max(sum - Number(d || 0), 0), count).map((p, i) => Number(next[i] ?? p));
    onOk(Math.abs(sum - Number(d || 0) - all.reduce((a, b) => a + b, 0)) < 0.005, Number(d || 0));
  };
  return (
    <Box title={`فاتورة ${SIGN[cur]}`} end={<b className="b2-big">{money(sum, cur)}</b>}>
      <div className="b2-pair">
        <DecimalField
          label="الدفعة الأولى، اليوم"
          unit={SIGN[cur]}
          scale={2}
          value={down}
          error={tooMuch ? `أكثر من الفاتورة، وهي ${money(sum, cur)}` : undefined}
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
            <DatePicker
              label={`القسط ${String(i + 1)}`}
              value={dates[i] ?? day(from, i + 1)}
              onValueChange={(v) => {
                if (v) setDates({ ...dates, [i]: v });
              }}
            />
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
      {tooMuch ? null : gap === 0 ? (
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
  const [downs, setDowns] = useState<Partial<Record<Cur, number>>>({});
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
  /** What the form starts with, until it is changed. */
  const downOf = (s: { cur: Cur; sum: number }) =>
    downs[s.cur] ?? Math.min(s.cur === 'USD' ? 218 : 400, s.sum);
  const first = sums.filter((s) => downOf(s) > 0).map((s) => money(downOf(s), s.cur));
  if (done)
    return (
      <div className="v-visit">
        {head}
        <Callout
          tone="success"
          title={`تم الاتفاق، وصدرت ${sums.length > 1 ? 'فاتورتان' : 'فاتورة واحدة'}`}
        >
          {`${sums.map((s) => `${INVOICES[s.cur]} بمبلغ ${money(s.sum, s.cur)}`).join('، و')}. لا يُحسب شيء من هذه العلاجات مرة ثانية حين يُنجز.`}
        </Callout>
        <Box title="ما بقي الآن">
          <Line icon="wallet-money">
            {first.length > 0
              ? `خذ الدفعة الأولى: ${first.join(' و')}.`
              : 'لا دفعة أولى. القسط الأول بعد شهر.'}
          </Line>
          <div className="v-acts">
            {first.length > 0 ? (
              <Button variant="primary" size="lg" startIcon="wallet-money">
                سجّل الدفعة الأولى
              </Button>
            ) : null}
            <Button startIcon="printer">اطبع الاتفاق</Button>
            <Button
              variant="ghost"
              onClick={() => {
                openCase('account');
              }}
            >
              عد إلى الخطة
            </Button>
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
              onOk={(ok, down) => {
                setDowns({ ...downs, [s.cur]: down });
                setBad({ ...bad, [s.cur]: !ok });
              }}
            />
          ))}
          {sums.length === 0 ? <Callout>اختر علاجًا واحدًا على الأقل.</Callout> : null}
          <Box title="إصدار الاتفاق">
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
            <Line icon="info">يدخل المبلغ كله في إيرادات اليوم، لا في أيام الأقساط.</Line>
            <Line icon="info">الفاتورة الصادرة لا تُحذف. إن توقف العلاج تُخفَّض بما لم يُنجز.</Line>
          </Box>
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
                  setDowns({});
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
          </Box>
        </div>
      </div>
    </div>
  );
}
