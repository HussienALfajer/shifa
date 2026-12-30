// «جراحة أخرى»: a treatment of the price list that the chart has no item for, or one in words; always
// with its tooth or its place.
import { Button, Input, Radio, RadioGroup, Select } from '@shifa/ui';
import { useState } from 'react';
import { Box } from '../plans/ask.tsx';
import { Line } from '../plans/frame.tsx';

const LIST = [
  { id: 'drain', name: 'تصريف خراج', price: '400 ل.ت' },
  { id: 'apex', name: 'قطع ذروة الجذر', price: '70 دولارًا' },
] as const;
const PLACES = ['السن 46', 'السن 36', 'السن 11', 'باطن الخد، يمين', 'اللثة، تحت يمين', 'سقف الحلق'];
export interface Chosen {
  name: string;
  place: string;
  price?: string;
}
export function OtherSurgery({ onGo, onBack }: { onGo: (c: Chosen) => void; onBack: () => void }) {
  const [which, setWhich] = useState<string | null>(null);
  const [words, setWords] = useState('');
  const [place, setPlace] = useState<string | null>(null);
  const found = LIST.find((l) => l.id === which);
  const name = found?.name ?? words.trim();
  return (
    <>
      <div className="b2-between">
        <h2 className="b2-title">جراحة أخرى</h2>
        <Button variant="ghost" startIcon="arrow-back" onClick={onBack}>
          رجوع إلى الأسنان
        </Button>
      </div>
      <div className="c-one">
        <Box title="ماذا ستعمل، وأين؟">
          <RadioGroup label="العمل" value={which} onValueChange={setWhich}>
            {LIST.map((l) => (
              <Radio key={l.id} value={l.id} description={`في قائمة العيادة، ${l.price}`}>
                {l.name}
              </Radio>
            ))}
            <Radio value="words" description="مثل خزعة. لا سعر لها، وتحتاج الموافقة العامة.">
              أكتبها بالكلمات
            </Radio>
          </RadioGroup>
          {which === 'words' ? (
            <Input
              label="اسم العمل"
              required
              maxLength={80}
              value={words}
              onValueChange={setWords}
            />
          ) : null}
          <Select
            label="السن أو المكان"
            required
            items={PLACES.map((v) => ({ value: v, label: v }))}
            value={place}
            onValueChange={setPlace}
          />
          <Line icon="info">
            القلع لا يبدأ من هنا، بل من السن نفسه على المخطط، حتى لا يُكتب رقم سن خطأ.
          </Line>
        </Box>
      </div>
      <section aria-label="متابعة" className="v-bar border-border-default bg-bg-surface">
        <Button
          variant="primary"
          size="lg"
          disabled={name === '' || which === null || place === null}
          onClick={() => {
            onGo({ name, place: place ?? '', ...(found ? { price: found.price } : {}) });
          }}
        >
          تابع إلى ما قبل العمل
        </Button>
        <span className="text-caption text-text-muted">بعدها المخاطر والموافقة، ثم الملاحظة.</span>
      </section>
    </>
  );
}
