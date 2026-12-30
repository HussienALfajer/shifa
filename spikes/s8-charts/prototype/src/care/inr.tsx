// The INR: one value for the whole file, typed beside the question or on the page before the work.
import { Button, Callout, DatePicker, DecimalField, ToggleChip } from '@shifa/ui';
import { useState } from 'react';
import { hoursOf, type Inr, type InrWord, inrAge, inrOk, inrWord } from './model.ts';

type Tone = 'warning' | 'success';
const WORDS: Readonly<Record<InrWord, readonly [Tone, string, string]>> = {
  none: ['warning', 'لا قيمة مسجّلة. قِسها قبل أن تبدأ.', 'لا قيمة مسجّلة قبل العمل.'],
  old: [
    'warning',
    'مضى عليها أكثر من 72 ساعة. قِسها من جديد قبل أن تبدأ.',
    'مضى عليها أكثر من 72 ساعة حين تم العمل.',
  ],
  stable: [
    'warning',
    'مضى عليها أكثر من يوم. تكفي فقط لمريض قيمه مستقرة، وإلا فقِسها من جديد.',
    'مضى عليها أكثر من يوم حين تم العمل.',
  ],
  high: [
    'warning',
    'القيمة 4 أو أكثر: أجّل العمل. إن كان عاجلًا فأحل المريض، وأخبر من يصف له الوارفارين.',
    'القيمة 4 أو أكثر: تأكد أن النزف توقف قبل أن يغادر، وأخبر من يصف له الوارفارين.',
  ],
  fresh: ['success', 'القيمة أقل من 4، وعمرها يوم أو أقل.', 'القيمة أقل من 4، وعمرها يوم أو أقل.'],
};
/** What the button says when the value asks for a second thought. */
export const inrCaution = (inr: Inr | undefined, done: boolean): string | undefined => {
  const word = inrWord(inr);
  return word === 'none'
    ? 'لا قيمة INR مسجّلة'
    : word === 'old'
      ? 'قيمة INR أقدم من 72 ساعة'
      : word === 'stable'
        ? 'قيمة INR مضى عليها أكثر من يوم'
        : word === 'high'
          ? `قيمة INR هي ${inr?.value.toFixed(1) ?? ''}، ${done ? 'فتأكد أن النزف توقف' : 'والنصيحة أن يُؤجَّل العمل'}`
          : undefined;
};
const TODAY_ISO = '2027-01-05';
const daysSince = (iso: string) =>
  Math.round((Date.parse(TODAY_ISO) - Date.parse(iso)) / 86_400_000);

export function InrEntry({ inr, onInr }: { inr: Inr | undefined; onInr: (i: Inr) => void }) {
  const [text, setText] = useState('');
  const [when, setWhen] = useState<'today' | 'yesterday' | 'other'>('today');
  const [day, setDay] = useState<string | null>(null);
  const days = when === 'today' ? 0 : when === 'yesterday' ? 1 : day ? daysSince(day) : undefined;
  return (
    <div className="c-field c-long">
      <span className="text-caption text-text-muted">
        {inr ? (
          <>
            آخر قيمة INR: <bdi dir="ltr">{inr.value.toFixed(1)}</bdi>، {inrAge(inr)}
          </>
        ) : (
          'لا قيمة INR مسجّلة'
        )}
      </span>
      <div className="c-inline">
        <div className="c-short">
          <DecimalField
            label="قيمة INR جديدة"
            scale={1}
            min="0.8"
            max="15"
            value={text}
            onValueChange={setText}
          />
        </div>
        <div role="group" aria-label="متى قيست؟" className="c-field">
          <span className="text-caption text-text-muted">متى قيست؟</span>
          <div className="c-says">
            {(
              [
                ['today', 'اليوم'],
                ['yesterday', 'أمس'],
                ['other', 'يوم آخر'],
              ] as const
            ).map(([v, w]) => (
              <ToggleChip
                key={v}
                pressed={when === v}
                onClick={() => {
                  setWhen(v);
                }}
              >
                {w}
              </ToggleChip>
            ))}
          </div>
        </div>
        {when === 'other' ? (
          <div className="c-short">
            <DatePicker label="يوم القياس" max={TODAY_ISO} value={day} onValueChange={setDay} />
          </div>
        ) : null}
        <Button
          disabled={!inrOk(text) || days === undefined || days < 0}
          onClick={() => {
            onInr({ value: Number(text), hours: hoursOf(days ?? 0) });
            setText('');
          }}
        >
          سجّلها
        </Button>
      </div>
    </div>
  );
}
export function InrBox({
  inr,
  done,
  onInr,
}: {
  inr: Inr | undefined;
  /** The work is over: what could have been done before it is no longer advised. */
  done: boolean;
  onInr: (i: Inr) => void;
}) {
  const [tone, first, after] = WORDS[inrWord(inr)];
  return (
    <div className="c-inr border-border-default">
      <Callout tone={tone}>{done ? after : first}</Callout>
      <InrEntry inr={inr} onInr={onInr} />
    </div>
  );
}
