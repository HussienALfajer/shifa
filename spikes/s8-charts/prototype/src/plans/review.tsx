// «حسابات تحتاج مراجعة»: where the chart and the invoices disagree, until someone ends each row.
import {
  Badge,
  Button,
  DecimalField,
  EmptyState,
  Radio,
  RadioGroup,
  SegmentedControl,
  Textarea,
} from '@shifa/ui';
import { useState } from 'react';
import { Ask, Pairs } from './ask.tsx';
import { Crumbs, Line } from './frame.tsx';
import { type Cur, money } from './model.ts';

interface Case {
  id: string;
  who: string;
  what: string;
  why: string;
  mark: string;
  add?: string;
  cut?: string;
  /** The invoice before its reduction. */
  bill?: { no: string; sum: number; paid: number; less: number; cur: Cur };
  keep: string;
}
const CASES: readonly Case[] = [
  {
    id: 'done',
    who: 'مريض تجريبي · ملف 1042',
    what: 'تاج زيركون، 46',
    why: 'أُنجز 12/01/2027، وأخرجته لين من الفاتورة قبل إصدارها.',
    mark: 'أُنجز ولم يُحسب',
    add: 'أضف 108 دولار إلى الحساب',
    keep: 'أبقه دون حساب',
  },
  {
    id: 'price',
    who: 'ليان تجريبية · ملف 1077',
    what: 'وجه خزفي، 11',
    why: 'أُنجز 11/01/2027، ولا سعر له في قائمة العيادة.',
    mark: 'بلا سعر',
    add: 'ضع سعره وأضفه',
    keep: 'أبقه دون حساب',
  },
  {
    id: 'undone',
    who: 'سلمى تجريبية · ملف 1090',
    what: 'حشوة ضوئية، سطحان، 26',
    why: 'أُلغي إنجازها بعد صدور الفاتورة 000398 بمبلغ 900 ل.ت.',
    mark: 'محسوب ولم يُنجز',
    cut: 'خفّض الفاتورة 900 ل.ت',
    bill: { no: '000398', sum: 1250, paid: 1250, less: 900, cur: 'TRY' },
    keep: 'أبق الحساب كما هو',
  },
  {
    id: 'pulled',
    who: 'سامر تجريبي · ملف 1015',
    what: 'معالجة لبّية لرحى، 46',
    why: 'قُلع السن 10/01/2027، والعلاج محسوب في اتفاق تقسيط بمبلغ 60 دولار.',
    mark: 'لم يعد ممكنًا',
    cut: 'خفّض الفاتورة 60 دولار',
    bill: { no: '000405', sum: 510, paid: 210, less: 60, cur: 'USD' },
    keep: 'أبق الحساب كما هو',
  },
];
export function Review({ id }: { id: 'usual' | 'empty' | 'limited' }) {
  const [left, setLeft] = useState<readonly string[]>(id === 'empty' ? [] : CASES.map((c) => c.id));
  const [ask, setAsk] = useState<{ row: Case; how: 'keep' | 'price' | 'cut' }>();
  const [text, setText] = useState('');
  const [price, setPrice] = useState('');
  const [cur, setCur] = useState('USD');
  const [last, setLast] = useState('');
  const [back, setBack] = useState<string | null>(null);
  const end = (row: Case, how: string) => {
    setLeft(left.filter((x) => x !== row.id));
    setLast(`${row.what}: ${how}`);
    setAsk(undefined);
    setText('');
    setBack(null);
  };
  const bill = ask?.how === 'cut' ? ask.row.bill : undefined;
  const now = bill ? bill.sum - bill.less : 0;
  const excess = bill ? Math.max(bill.paid - now, 0) : 0;
  const rows = CASES.filter((c) => left.includes(c.id));
  return (
    <div className="v-visit">
      <Crumbs way={['الحسابات', 'حسابات تحتاج مراجعة']} />
      <h1 className="b2-title">حسابات تحتاج مراجعة</h1>
      <p className="text-caption text-text-muted">
        ما أُنجز على الأسنان ولم يطابق الفواتير. يبقى كل سطر هنا حتى تنهيه أنت.
      </p>
      {rows.length === 0 ? (
        <EmptyState
          icon="check-circle"
          title="كل ما أُنجز محسوب"
          description="يظهر هنا علاج أُنجز ولم يُحسب، أو حُسب ولم يُنجز."
        />
      ) : (
        <ul className="b2-rows b2-boxed bg-bg-surface border-border-default">
          {rows.map((c) => (
            <li key={c.id} className="b2-row">
              <div className="b2-what">
                <span className="b2-tags">
                  <b>{c.what}</b>
                  <Badge tone="warning">{c.mark}</Badge>
                </span>
                <span>{c.why}</span>
                <span className="text-caption text-text-muted">{c.who}</span>
              </div>
              <div className="v-acts">
                {c.add ? (
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => {
                      if (c.id === 'price') setAsk({ row: c, how: 'price' });
                      else end(c, 'أُضيف إلى فاتورة جديدة');
                    }}
                  >
                    {c.add}
                  </Button>
                ) : null}
                {c.cut && id !== 'limited' ? (
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => {
                      setAsk({ row: c, how: 'cut' });
                    }}
                  >
                    {c.cut}
                  </Button>
                ) : null}
                {c.cut && id === 'limited' ? (
                  <span className="text-caption text-text-muted">
                    يخفّضها المحاسب أو صاحب العيادة
                  </span>
                ) : null}
                <Button
                  size="sm"
                  onClick={() => {
                    setAsk({ row: c, how: 'keep' });
                  }}
                >
                  {c.keep}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {last ? (
        <p role="status">
          <Line icon="check" tone="good">
            {last}
          </Line>
        </p>
      ) : null}
      {ask?.how === 'keep' ? (
        <Ask
          title={ask.row.keep}
          text={`${ask.row.what}. ${ask.row.why}`}
          ok="احفظ"
          off={text.trim() === ''}
          onOk={() => {
            end(ask.row, `بقي كما هو. السبب: ${text}`);
          }}
          onClose={() => {
            setAsk(undefined);
          }}
        >
          <Textarea label="السبب" required maxLength={200} value={text} onValueChange={setText} />
        </Ask>
      ) : null}
      {ask && bill ? (
        <Ask
          title={`تخفيض الفاتورة ${bill.no}`}
          text={`${ask.row.what}. لا يمكن التراجع عن التخفيض بعد تأكيده.`}
          ok={`خفّضها ${money(bill.less, bill.cur)}`}
          danger
          off={text.trim() === '' || (excess > 0 && !back)}
          onOk={() => {
            end(
              ask.row,
              `خُفّضت الفاتورة ${money(bill.less, bill.cur)}${excess > 0 ? (back === 'cash' ? '، ورُدّت إلى المريض نقدًا' : '، وبقيت رصيدًا للمريض') : ''}`,
            );
          }}
          onClose={() => {
            setAsk(undefined);
            setText('');
            setBack(null);
          }}
        >
          <Pairs
            rows={[
              ['المجموع الآن', money(bill.sum, bill.cur)],
              ['المجموع بعده', money(now, bill.cur), true],
              ['دفع المريض', money(bill.paid, bill.cur)],
              excess > 0
                ? ['زيادة للمريض', money(excess, bill.cur), true]
                : ['يبقى عليه', money(now - bill.paid, bill.cur), true],
            ]}
          />
          {excess > 0 ? (
            <RadioGroup label="ماذا نفعل بالزيادة؟" value={back} onValueChange={setBack}>
              <Radio value="cash">تُردّ إليه الآن نقدًا</Radio>
              <Radio value="keep">تبقى رصيدًا له في العيادة</Radio>
            </RadioGroup>
          ) : null}
          <Textarea label="السبب" required maxLength={200} value={text} onValueChange={setText} />
        </Ask>
      ) : null}
      {ask?.how === 'price' ? (
        <Ask
          title={`سعر ${ask.row.what}`}
          text="لهذا المريض، هذه المرة. ليصير السعر دائمًا ضعه في «الأسعار والخدمات»."
          ok="أضفه إلى الحساب"
          off={price === ''}
          onOk={() => {
            end(ask.row, 'أُضيف إلى فاتورة جديدة');
          }}
          onClose={() => {
            setAsk(undefined);
          }}
        >
          <DecimalField label="السعر" scale={2} value={price} onValueChange={setPrice} />
          <SegmentedControl
            aria-label="العملة"
            items={[
              { value: 'USD', label: 'دولار' },
              { value: 'TRY', label: 'ل.ت' },
              { value: 'SYP', label: 'ل.س' },
            ]}
            value={cur}
            onValueChange={setCur}
          />
        </Ask>
      ) : null}
    </div>
  );
}
