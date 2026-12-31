// Making a plan from what is planned on the teeth, and adding what is not on them.
import {
  Badge,
  Button,
  Callout,
  Checkbox,
  Combobox,
  EmptyState,
  Input,
  Radio,
  RadioGroup,
} from '@shifa/ui';
import { useState } from 'react';
import { Ask } from './ask.tsx';
import { Line } from './frame.tsx';
import { ITEMS, type Item, money } from './model.ts';
import { READY } from './ready.ts';

export function MakeDialog({
  held,
  onMake,
  onClose,
}: {
  /** Another open plan holds what is on the chart. */
  held: boolean;
  onMake: (items: readonly Item[], name: string) => void;
  onClose: () => void;
}) {
  const planned = ITEMS.filter((i) => i.fromChart);
  const [name, setName] = useState(held ? '' : 'خطة العلاج');
  const [picked, setPicked] = useState<readonly string[]>(held ? [] : planned.map((i) => i.id));
  const [pair, setPair] = useState(true);
  const [crown, setCrown] = useState('c1');
  const chosen = planned.filter((i) => picked.includes(i.id));
  const both = chosen.filter((i) => i.choice).length === 2;
  const make = () => {
    onMake(
      chosen.map((i) => {
        const one = { ...i };
        if (!both || !pair) {
          delete one.choice;
          delete one.recommended;
        }
        return i.id === 'crown' && crown === 'c2'
          ? { ...one, name: 'تاج خزف على معدن', price: 70 }
          : one;
      }),
      name,
    );
  };
  return (
    <Ask
      title="خطة جديدة"
      text="اختر ما يدخلها من العلاجات المخطط لها على الأسنان، وراجع السعر المقترح لكل منها."
      wide
      ok={chosen.length > 0 ? `أنشئ الخطة (${String(chosen.length)})` : 'أنشئها وأضف من القائمة'}
      off={name.trim() === ''}
      onOk={make}
      onClose={onClose}
    >
      <Input label="اسم الخطة" required value={name} onValueChange={setName} hint="يراه المريض." />
      <ul className="b2-rows">
        {planned.map((i) => (
          <li key={i.id} className="b2-row">
            <Checkbox
              checked={picked.includes(i.id)}
              disabled={held}
              onCheckedChange={(on) => {
                setPicked(on ? [...picked, i.id] : picked.filter((p) => p !== i.id));
              }}
            >
              <span className="sr-only">{`${i.name} ${i.at}`}</span>
            </Checkbox>
            <span className="b2-tooth" data-wide={i.at.length > 3}>
              {i.at}
            </span>
            <div className="b2-what">
              <b>{i.id === 'crown' ? 'تاج' : i.name}</b>
              <span className="text-caption text-text-muted">{i.place}</span>
              {i.id === 'crown' && !held ? (
                <RadioGroup
                  label="لم يُسجَّل نوع التاج على السن. أي علاج من القائمة؟"
                  value={crown}
                  onValueChange={setCrown}
                  orientation="horizontal"
                >
                  <Radio value="c1">تاج زيركون، 120 دولار</Radio>
                  <Radio value="c2">تاج خزف على معدن، 70 دولار</Radio>
                </RadioGroup>
              ) : null}
            </div>
            {held ? (
              <Badge>في «خطة العلاج»</Badge>
            ) : (
              <b>
                <bdi>
                  {money((i.id === 'crown' && crown === 'c2' ? 70 : i.price) * i.count, i.cur)}
                </bdi>
              </b>
            )}
          </li>
        ))}
        <li className="b2-row">
          <span className="b2-tooth">11</span>
          <div className="b2-what">
            <b>وجه خزفي</b>
            <span className="text-caption text-text-muted">الثنية العلوية اليمنى</span>
          </div>
          <Badge tone="warning">لا علاج مسعّر لهذا</Badge>
        </li>
      </ul>
      {both ? (
        <Checkbox
          checked={pair}
          onCheckedChange={setPair}
          description="يختار المريض واحدًا، ويُحسب في المجموع ما تقترحه أنت."
        >
          الزرعة 36 والجسر 35 إلى 37 حلّان بديلان للمكان نفسه
        </Checkbox>
      ) : null}
      {held ? (
        <Line icon="info">
          السن المخطط له يدخل خطة مفتوحة واحدة. ما ليس على الأسنان، كالتبييض والتقويم، تضيفه من
          القائمة.
        </Line>
      ) : (
        <Callout title="علاج واحد بلا سعر">
          يبقى مخططًا له على السن. يدخل الخطة حين يضيف صاحب العيادة سعره في «الأسعار والخدمات».
        </Callout>
      )}
    </Ask>
  );
}

const TOOTH = /^([1-4][1-8]|[5-8][1-5])$/;
/** Teeth of one arch from right to left, so that a bridge may cross the middle. */
const place = (t: string) => {
  const q = Number(t[0]);
  const n = Number(t[1]);
  return q === 1 || q === 4 ? -n : n - 1;
};
const arch = (t: string) => (['1', '2', '5', '6'].includes(t[0] ?? '') ? 'up' : 'down');

export function AddDialog({
  instead,
  outside,
  onAdd,
  onClose,
}: {
  /** The treatment this one is another choice for. */
  instead: Item | undefined;
  /** The plan is open outside a visit: nothing new goes on a tooth. */
  outside: boolean;
  onAdd: (i: Item) => void;
  onClose: () => void;
}) {
  const [id, setId] = useState<string | null>(null);
  const [tooth, setTooth] = useState(instead?.at.length === 2 ? instead.at : '');
  const [to, setTo] = useState('');
  const list = READY.filter((r) => !r.off);
  const found = list.find((r) => r.id === id);
  const bridge = found?.id === 'b1';
  const needs = found !== undefined && found.per !== 'الفم';
  const bad = tooth !== '' && !TOOTH.test(tooth);
  const units =
    bridge && TOOTH.test(tooth) && TOOTH.test(to) && arch(tooth) === arch(to)
      ? Math.abs(place(to) - place(tooth)) + 1
      : 0;
  const stop = needs && outside;
  return (
    <Ask
      title={instead ? `بديل عن ${instead.name} ${instead.at}` : 'إضافة علاج إلى الخطة'}
      text={
        instead
          ? 'يرى المريض الحلّين ويختار واحدًا. حتى 3 حلول للمكان الواحد.'
          : 'من قائمة العيادة المسعّرة.'
      }
      ok={instead ? 'أضف البديل' : 'أضفه'}
      off={!found || stop || (needs && (bad || tooth === '' || (bridge && units < 2)))}
      onOk={() => {
        if (!found) return;
        onAdd({
          id: `new-${found.id}-${tooth}`,
          name: found.name,
          plain: found.name,
          at: !needs ? 'الفم كله' : bridge ? `${tooth} إلى ${to}` : tooth,
          place: '',
          count: bridge ? units : 1,
          ...(bridge ? { unit: 'وحدات' } : {}),
          price: found.price ?? 0,
          cur: found.cur ?? 'USD',
          phase: instead?.phase ?? 0,
          state: 'draft',
          fromChart: needs,
          minutes: found.minutes,
        });
      }}
      onClose={onClose}
    >
      <Combobox
        label="العلاج"
        items={list.map((r) => ({
          value: r.id,
          label: r.name,
          description: `${r.group} · ${money(r.price ?? 0, r.cur ?? 'USD')} لكل ${r.per}`,
        }))}
        value={id}
        onValueChange={setId}
        emptyMessage="لا علاج مسعّر بهذا الاسم"
        placeholder="ابحث بالاسم"
      />
      {stop ? (
        <Callout tone="warning" title="هذا العلاج على سن، ويُسجَّل في زيارة">
          ابدأ زيارة للمريض، أو أضف ما هو مخطط له على أسنانه من قبل.
        </Callout>
      ) : needs ? (
        <div className="b2-pair">
          <Input
            label={bridge ? 'من السن' : 'رقم السن'}
            inputMode="numeric"
            dir="ltr"
            value={tooth}
            onValueChange={setTooth}
            error={bad ? 'لا سن بهذا الرقم. مثال: 16' : undefined}
            hint="يُسجَّل أيضًا مخططًا له على السن."
          />
          {bridge ? (
            <Input
              label="إلى السن"
              inputMode="numeric"
              dir="ltr"
              value={to}
              onValueChange={setTo}
              error={
                to.length === 2 && tooth.length === 2 && units < 2
                  ? 'اختر سنين من الفك نفسه'
                  : undefined
              }
              hint={
                units > 1
                  ? `${String(units)} وحدات × ${money(found.price ?? 0, found.cur ?? 'USD')} = ${money(units * (found.price ?? 0), found.cur ?? 'USD')}`
                  : 'السن الأخير الذي يستند إليه الجسر.'
              }
            />
          ) : null}
        </div>
      ) : null}
    </Ask>
  );
}
export const NoPlan = ({ onMake, reads }: { onMake: () => void; reads: boolean }) => (
  <EmptyState
    icon="list"
    title="لا خطة علاج بعد"
    description={
      reads
        ? 'يكتب الخطة طبيب الأسنان.'
        : 'على الأسنان خمسة علاجات مخطط لها. اجعلها خطة بأسعارها يراها المريض ويقبلها.'
    }
    actions={
      reads ? undefined : (
        <Button variant="primary" startIcon="plus" onClick={onMake}>
          خطة جديدة
        </Button>
      )
    }
  />
);
