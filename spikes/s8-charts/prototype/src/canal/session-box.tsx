// This session: what is the same for every canal, what was used, and what waits for the next time.
import { Input, Textarea } from '@shifa/ui';
import { TODAY } from '../care/model.ts';
import { Box } from '../plans/ask.tsx';
import { Line } from '../plans/frame.tsx';
import { DRUGS, FILLS, SEALERS } from './canal-row.tsx';
import { Chips } from './field.tsx';
import {
  type Canal,
  type FieldId,
  live,
  newest,
  type Session,
  sessionWords,
  valueOf,
  type Work,
  written,
} from './model.ts';

/** One press for all the canals of a state, where the canals agree. */
function ForAll({
  work,
  field,
  label,
  options,
  state,
  onWork,
}: {
  work: Work;
  field: FieldId;
  label: string;
  options: readonly string[];
  state: 'medicated' | 'filled';
  onWork: (w: Work) => void;
}) {
  const of = live(work).filter((c) => valueOf(c, 'state') === state);
  if (of.length === 0) return null;
  const said = new Set(of.map((c) => valueOf(c, field)));
  const value = said.size === 1 ? ([...said][0] ?? '') : '';
  const old = of.every((c) => newest(c, field) !== undefined && newest(c, field)?.day !== TODAY);
  const put = (c: Canal, v: string) => (of.includes(c) ? written(c, field, v) : c);
  return (
    <Chips
      label={`${label}، للقنوات ${state === 'filled' ? 'المحشوة' : 'التي فيها دواء'} (${String(of.length)})`}
      quiet={said.size > 1 ? 'يختلف بين القنوات' : old ? 'من الجلسة السابقة' : undefined}
      options={options}
      value={value}
      onValue={(v) => {
        onWork({ ...work, canals: work.canals.map((c) => put(c, v)) });
      }}
    />
  );
}

export function SessionBox({
  work,
  readOnly,
  onWork,
}: {
  work: Work;
  readOnly: boolean;
  onWork: (w: Work, typing?: string) => void;
}) {
  const s = work.now;
  const put = (over: Partial<Session>, typing?: string) => {
    onWork({ ...work, now: { ...s, ...over } }, typing);
  };
  if (readOnly) {
    const words = sessionWords(s);
    return (
      <Box title="هذه الجلسة">
        {words.length === 0 ? (
          <p className="text-text-muted">لم يُكتب شيء عن الجلسة.</p>
        ) : (
          <ul className="b2-rows">
            {words.map((w) => (
              <li key={w} className="b2-row">
                {w}
              </li>
            ))}
          </ul>
        )}
      </Box>
    );
  }
  return (
    <Box title="هذه الجلسة">
      <ForAll
        work={work}
        field="drug"
        label="الدواء داخل القناة"
        options={DRUGS}
        state="medicated"
        onWork={onWork}
      />
      <ForAll
        work={work}
        field="fill"
        label="طريقة الحشو"
        options={FILLS}
        state="filled"
        onWork={onWork}
      />
      <ForAll
        work={work}
        field="sealer"
        label="المعجون"
        options={SEALERS}
        state="filled"
        onWork={onWork}
      />
      <Input
        label="التخدير"
        maxLength={120}
        value={s.numb}
        onValueChange={(numb) => {
          put({ numb }, 'numb');
        }}
      />
      <Chips
        label="الحاجز المطاطي"
        options={['نعم', 'لا']}
        value={s.dam}
        onValue={(dam) => {
          put({ dam });
        }}
      />
      <Chips
        label="محلول الغسل"
        options={['هيبوكلوريت', 'EDTA', 'كلورهيكسيدين', 'مصل فيزيولوجي']}
        many
        value={s.wash}
        onValue={(wash) => {
          put({ wash });
        }}
      />
      <Chips
        label="الإغلاق بعد الجلسة"
        options={['حشوة مؤقتة', 'حشوة دائمة', 'تُرك مفتوحًا']}
        value={s.cover}
        onValue={(cover) => {
          put({ cover });
        }}
      />
      <Textarea
        label="ما بقي للمرة القادمة"
        rows={2}
        maxLength={300}
        value={s.next}
        onValueChange={(next) => {
          put({ next }, 'next');
        }}
      />
      <Line icon="info">كلها اختيارية. ما لا تكتبه لا يُذكر في الملاحظة.</Line>
    </Box>
  );
}
