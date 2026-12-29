// The dentist's questions around a plan: a discount, and offering it.
import { Callout, DecimalField, NumberInput, SegmentedControl, Select } from '@shifa/ui';
import { useState } from 'react';
import { Ask, Pairs } from './ask.tsx';
import { Line } from './frame.tsx';
import { type Cur, type Extra, full, type Item, money, SIGN, totals, waiting } from './model.ts';
import { Sums } from './totals.tsx';

const LIMIT = 10;
export function DiscountDialog({
  item,
  items,
  allowed,
  onSave,
  onClose,
}: {
  /** None: on a currency's total. */
  item: Item | undefined;
  items: readonly Item[];
  /** May go above the clinic's limit. */
  allowed: boolean;
  onSave: (amount: number, cur: Cur, percent: number | undefined) => void;
  onClose: () => void;
}) {
  const sums = totals(waiting(items));
  const [cur, setCur] = useState<Cur>(item?.cur ?? sums[0]?.cur ?? 'USD');
  const [how, setHow] = useState('percent');
  const [n, setN] = useState<number | null>(item?.off ?? 5);
  const [text, setText] = useState('');
  const [reason, setReason] = useState<string | null>(null);
  const base = item ? full(item) : (sums.find((s) => s.cur === cur)?.sum ?? 0);
  const amount =
    how === 'percent' ? Math.round(base * (n ?? 0)) / 100 : Math.min(Number(text || 0), base);
  const over = amount > (base * LIMIT) / 100;
  return (
    <Ask
      title={item ? `حسم على ${item.name} ${item.at}` : 'حسم على المجموع'}
      {...(item
        ? {}
        : { text: 'فوق حسم كل علاج. يُوزَّع على العلاجات عند تقديم العرض، ولا يمس ما قبله المريض.' })}
      ok="احفظ الحسم"
      off={over && (!allowed || !reason)}
      onOk={() => {
        onSave(amount, cur, how === 'percent' ? (n ?? 0) : undefined);
      }}
      onClose={onClose}
    >
      {!item && sums.length > 1 ? (
        <SegmentedControl
          aria-label="على أي مجموع"
          items={sums.map((s) => ({ value: s.cur, label: `مجموع ${SIGN[s.cur]}` }))}
          value={cur}
          onValueChange={(v) => {
            setCur(v as Cur);
          }}
        />
      ) : null}
      <SegmentedControl
        aria-label="نوع الحسم"
        items={[
          { value: 'percent', label: 'نسبة' },
          { value: 'amount', label: 'مبلغ' },
        ]}
        value={how}
        onValueChange={setHow}
      />
      {how === 'percent' ? (
        <NumberInput label="الحسم" unit="%" min={0} max={100} value={n} onValueChange={setN} />
      ) : (
        <DecimalField
          label="الحسم"
          unit={SIGN[cur]}
          scale={2}
          value={text}
          onValueChange={setText}
        />
      )}
      <Pairs
        rows={[
          ['قبل الحسم', money(base, cur)],
          ['الحسم', `− ${money(amount, cur)}`],
          ['بعده', money(base - amount, cur), true],
        ]}
      />
      {over && allowed ? (
        <>
          <Callout tone="warning" title={`حد الحسم في العيادة ${String(LIMIT)}%`}>
            ما فوقه يحتاج إذنًا وسببًا. لك هذا الإذن.
          </Callout>
          <Select
            label="السبب"
            required
            items={['حالة إنسانية', 'قريب أو من طاقم العيادة', 'سبب آخر'].map((v) => ({
              value: v,
              label: v,
            }))}
            value={reason}
            onValueChange={setReason}
          />
        </>
      ) : null}
      {over && !allowed ? (
        <Callout tone="danger" title={`حد الحسم المسموح لك ${String(LIMIT)}%`}>
          {`أعلى حسم هنا ${money((base * LIMIT) / 100, cur)}. ما فوقه يضعه صاحب العيادة أو من يحق له.`}
        </Callout>
      ) : null}
    </Ask>
  );
}

const lastDay = (days: number) => {
  const at = new Date(Date.UTC(2026, 11, 29 + days));
  return `${String(at.getUTCDate()).padStart(2, '0')}/${String(at.getUTCMonth() + 1).padStart(2, '0')}/${String(at.getUTCFullYear())}`;
};
export function OfferDialog({
  items,
  extra,
  again,
  onOffer,
  onClose,
}: {
  items: readonly Item[];
  extra: Extra | undefined;
  again: boolean;
  onOffer: (until: string) => void;
  onClose: () => void;
}) {
  const [days, setDays] = useState<number | null>(30);
  const open = waiting(items);
  return (
    <Ask
      title={again ? 'عرض جديد بأسعار اليوم' : 'تقديم العرض للمريض'}
      text="تُحفظ الخطة بأسعارها ويأخذ العرض رقمًا. ما يقبله المريض يثبت سعره بعملته حتى تنتهي الخطة."
      ok="قدّم العرض"
      off={!days}
      no="ليس الآن"
      onOk={() => {
        onOffer(lastDay(days ?? 30));
      }}
      onClose={onClose}
    >
      <Sums items={open} {...(extra ? { extra } : {})} />
      {again ? (
        <Callout title="تغيّر سعر واحد منذ العرض السابق">
          زرعة مع تاجها: كانت 450 دولار، وصارت 480 دولار.
        </Callout>
      ) : null}
      {items.some((i) => i.state === 'accepted') ? (
        <Line icon="info">هذا ما يُسأل عنه المريض الآن. ما قبله من قبل باقٍ كما هو.</Line>
      ) : null}
      <NumberInput
        label="صالح مدة"
        unit="يومًا"
        min={1}
        max={365}
        value={days}
        onValueChange={setDays}
        hint={days ? `آخر يوم ${lastDay(days)}. المدة المعتادة في العيادة 30 يومًا.` : undefined}
      />
    </Ask>
  );
}
