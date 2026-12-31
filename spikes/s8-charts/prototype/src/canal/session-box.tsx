// This session: what is the same for every canal, what was used, and what waits for the next time.
import { Textarea } from '@shifa/ui';
import { Box } from '../plans/ask.tsx';
import { Line } from '../plans/frame.tsx';
import { DRUGS, FILLS, SEALERS } from './canal-row.tsx';
import { Chips } from './field.tsx';
import { ToGive } from './later.tsx';
import {
  type Canal,
  earlierOf,
  type FieldId,
  live,
  type Session,
  sessionWords,
  todayOf,
  valueOf,
  type Work,
  written,
} from './model.ts';
import { NUMB } from './surgery-model.ts';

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
  const said = new Set(of.map((c) => todayOf(c, field)));
  const value = said.size === 1 ? ([...said][0] ?? '') : '';
  const before = new Set(of.map((c) => earlierOf(c, field)?.v ?? ''));
  const old = before.size === 1 ? ([...before][0] ?? '') : '';
  const put = (c: Canal, v: string) => (of.includes(c) ? written(c, field, v) : c);
  return (
    <Chips
      label={`${label}، للقنوات ${state === 'filled' ? 'المحشوة' : 'التي فيها دواء'} (${String(of.length)})`}
      quiet={said.size > 1 ? 'يختلف بين القنوات' : old ? `آخر مرة: ${old}` : undefined}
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
      <Chips
        label="التخدير"
        options={NUMB}
        many
        value={s.numb}
        onValue={(numb) => {
          put({ numb });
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
      <div>
        <ToGive to={work.phase === 'finished' ? 'give-canal' : 'give-between'} />
      </div>
      <Line icon="info">كلها اختيارية. ما لا تكتبه لا يُذكر في الملاحظة.</Line>
    </Box>
  );
}
