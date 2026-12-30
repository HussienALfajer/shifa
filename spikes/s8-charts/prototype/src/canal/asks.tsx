// The questions of a root canal: a value that was wrong, a canal that was none, stopping, finishing.
import { Badge, Button, Radio, RadioGroup, Textarea } from '@shifa/ui';
import { useState } from 'react';
import { Ask, Pairs } from '../plans/ask.tsx';
import { Line } from '../plans/frame.tsx';
import { Chips } from './field.tsx';
import {
  type Canal,
  live,
  missing,
  mm,
  nameOf,
  noLength,
  oddLength,
  unfilled,
  valueOf,
  type Work,
} from './model.ts';

/** A reason, picked or typed. */
export function Why({
  title,
  text,
  ok,
  offered,
  danger = false,
  onOk,
  onClose,
}: {
  title: string;
  text: string;
  ok: string;
  offered: readonly string[];
  danger?: boolean;
  onOk: (why: string) => void;
  onClose: () => void;
}) {
  const [why, setWhy] = useState('');
  return (
    <Ask
      title={title}
      text={text}
      ok={ok}
      danger={danger}
      off={why.trim().length < 3}
      onOk={() => {
        onOk(why.trim());
      }}
      onClose={onClose}
    >
      <Chips label="السبب" options={offered} value={why} onValue={setWhy} />
      <Textarea
        label="أو اكتبه"
        rows={2}
        maxLength={200}
        value={offered.includes(why) ? '' : why}
        onValueChange={setWhy}
      />
    </Ask>
  );
}

const LEFT = ['حشوة مؤقتة', 'حشوة دائمة', 'دواء وحشوة مؤقتة', 'تُرك مفتوحًا'];
export function Stop({
  tooth,
  onStop,
  onClose,
}: {
  tooth: string;
  onStop: (stop: { why: string; left: string }) => void;
  onClose: () => void;
}) {
  const [why, setWhy] = useState('');
  const [left, setLeft] = useState('');
  return (
    <Ask
      title={`إيقاف سحب عصب السن ${tooth}`}
      text="يبقى السن ظاهرًا «بدأ ولم يكتمل»، ويستطيع أي طبيب أن يتابعه لاحقًا."
      ok="أوقف العلاج"
      danger
      off={why.trim().length < 3 || left === ''}
      onOk={() => {
        onStop({ why: why.trim(), left });
      }}
      onClose={onClose}
    >
      <Chips
        label="لماذا؟"
        options={['قرر المريض ألا يكمل', 'سيكمله طبيب آخر', 'لا يمكن إكماله']}
        value={why}
        onValue={setWhy}
      />
      <Textarea label="تفصيل السبب" rows={2} maxLength={200} value={why} onValueChange={setWhy} />
      <Chips label="على ماذا تركت السن؟" options={LEFT} value={left} onValue={setLeft} />
      <Line icon="info">لا يُحسب شيء وحده. إن أردت أجر ما أنجزته فأضف خدمة إلى حساب الزيارة.</Line>
    </Ask>
  );
}

/** How the treatment is priced, before it is finished. */
export type Money = 'plan' | 'none' | 'agreed';
const names = (cs: readonly Canal[]) => cs.map(nameOf).join('، ');
export function Finish({
  tooth,
  work,
  money,
  onFinish,
  onClose,
}: {
  tooth: string;
  work: Work;
  money: Money;
  /** `free`: the dentist chose to charge nothing. */
  onFinish: (free: boolean) => void;
  onClose: () => void;
}) {
  const [bill, setBill] = useState<string | null>(
    money === 'none' && work.bill !== 'before' ? null : 'yes',
  );
  const paid = work.bill === 'before';
  const left = unfilled(work);
  const lost = missing(work);
  const bare = noLength(work);
  const odd = oddLength(work);
  const ready = left.length === 0 && live(work).length > 0;
  const act =
    paid || money === 'agreed' || bill === 'free' ? 'اكتمل' : 'اكتمل، وأضف 60 دولارًا إلى الحساب';
  return (
    <Ask
      title={ready ? `اكتمل سحب عصب السن ${tooth}؟` : `بقي ما لم يُحشَ في السن ${tooth}`}
      ok={ready ? act : `${act} رغم ذلك`}
      off={bill === null}
      no={ready ? 'إلغاء' : 'رجوع إلى القنوات'}
      onOk={() => {
        onFinish(bill === 'free');
      }}
      onClose={onClose}
    >
      {live(work).length === 0 ? (
        <Line icon="warning" tone="warn">
          لم تُسجَّل أي قناة. يُحفظ «اكتمل دون قنوات مسجّلة» مع اسمك.
        </Line>
      ) : null}
      {left.length > 0 ? (
        <Line icon="warning" tone="warn">
          {`لم تُحشَ: ${names(left)}. إن تابعت حُفظ ذلك مع اسمك والوقت.`}
        </Line>
      ) : null}
      {lost.length > 0 ? <Line icon="info">{`مسدودة أو لم توجد: ${names(lost)}.`}</Line> : null}
      {bare.length > 0 ? (
        <Line icon="warning" tone="warn">{`حُشيت دون طول مكتوب: ${names(bare)}.`}</Line>
      ) : null}
      {odd.length > 0 ? (
        <Line icon="warning" tone="warn">
          {`طول خارج المعتاد: ${odd.map((c) => `${nameOf(c)} ${mm(valueOf(c, 'length'))}`).join('، ')}.`}
        </Line>
      ) : null}
      {money === 'none' && !paid ? (
        <RadioGroup label="ما يُحسب، بسعر اليوم" value={bill} onValueChange={setBill}>
          <Radio value="yes">معالجة لبّية لرحى، 60 دولارًا</Radio>
          <Radio value="free" description="يُسجَّل العلاج، ولا يدفع المريض شيئًا.">
            دون حساب
          </Radio>
        </RadioGroup>
      ) : (
        <Pairs
          rows={[
            ['العلاج', `معالجة لبّية لرحى، ${tooth}`],
            [
              'ما يُضاف الآن',
              paid
                ? 'لا شيء: حُسب حين اكتمل أول مرة'
                : money === 'agreed'
                  ? 'لا شيء: محسوب في اتفاق التقسيط'
                  : 'سعر الخطة، 60 دولارًا',
              true,
            ],
          ]}
        />
      )}
    </Ask>
  );
}

/** Two dentists wrote on one canal: both values, and one press. */
export function Clash({ onPick }: { onPick: (mine: boolean) => void }) {
  return (
    <section
      className="c-group border-status-warning-border bg-status-warning-bg"
      aria-label="قيمتان لقناة واحدة"
    >
      <b>كتب د. باسل الخطيب طول القناة الإنسية الدهليزية قبل لحظات، وكتبت أنت غيره</b>
      <p>
        لم يضع شيء. اختر ما يبقى، والآخر يبقى مقروءًا تحته باسم من كتبه. بقية القنوات محفوظة كلها.
      </p>
      <div className="v-acts">
        <Button
          onClick={() => {
            onPick(true);
          }}
        >
          ما كتبته أنت: ⁦20.0⁩ مم
        </Button>
        <Button
          onClick={() => {
            onPick(false);
          }}
        >
          ما كتبه د. باسل: ⁦19.0⁩ مم
        </Button>
      </div>
      <span className="b2-tags">
        <Badge tone="warning">ينتظر اختيارك</Badge>
      </span>
    </section>
  );
}
