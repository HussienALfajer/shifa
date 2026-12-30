// The bite, the jaw joint and the tooth wear.
import { Badge, Callout, DecimalField, ToggleChip } from '@shifa/ui';
import { Line } from '../plans/frame.tsx';
import {
  BITE,
  BITE_MM,
  type Exam,
  JOINT_ASKS,
  JOINT_SIGNS,
  joint,
  LAST,
  LAST_DAY,
  mmWords,
  NARROW,
  NONE,
  SEXTANTS,
  saidOf,
  WEAR_WORDS,
  wear,
} from './exam-model.ts';
import { type PutExam, RestWell, Section } from './exam-places.tsx';

interface PartProps {
  exam: Exam;
  beside: boolean;
  readOnly: boolean;
  onExam: PutExam;
}
const say = (e: Exam, id: string, v: string): Exam => ({
  ...e,
  said: Object.fromEntries(Object.entries({ ...e.said, [id]: v }).filter(([, x]) => x !== '')),
});
/** «لا» stands alone; the others may stand together. */
const turn = (now: string, o: string, many: boolean) => {
  const on = now ? now.split('، ') : [];
  if (on.includes(o)) return on.filter((x) => x !== o).join('، ');
  if (!many || o === 'لا') return o;
  return [...on.filter((x) => x !== 'لا'), o].join('، ');
};

function Choice({
  id,
  name,
  options,
  many = false,
  exam,
  beside,
  readOnly,
  onExam,
}: PartProps & { id: string; name: string; options: readonly string[]; many?: boolean }) {
  const now = saidOf(exam, id);
  const was = beside ? saidOf(LAST, id) : '';
  return (
    <li className="c-row" data-open={now === ''}>
      <div className="c-ask">
        <div className="c-name">
          <b>{name}</b>
          {was ? (
            <span className="text-caption text-text-muted">{`في ${LAST_DAY}: ${was}`}</span>
          ) : null}
        </div>
        {readOnly ? (
          now ? (
            <b>{now}</b>
          ) : (
            <Badge tone="outline">لم يُفحص</Badge>
          )
        ) : (
          <div role="group" aria-label={name} className="c-says">
            {options.map((o) => (
              <ToggleChip
                key={o}
                pressed={now.split('، ').includes(o)}
                onClick={() => {
                  onExam(say(exam, id, turn(now, o, many)));
                }}
              >
                {o}
              </ToggleChip>
            ))}
          </div>
        )}
      </div>
    </li>
  );
}
function Millimetres({
  id,
  name,
  hint,
  exam,
  beside,
  readOnly,
  onExam,
  negative = false,
  max,
}: PartProps & { id: string; name: string; hint?: string; negative?: boolean; max: string }) {
  const now = saidOf(exam, id);
  const was = beside ? saidOf(LAST, id) : '';
  if (readOnly)
    return (
      <div className="b2-between">
        <b>{name}</b>
        {now ? <b>{mmWords(now)}</b> : <Badge tone="outline">لم يُفحص</Badge>}
      </div>
    );
  return (
    <DecimalField
      label={name}
      unit="مم"
      scale={1}
      min={negative ? '-15' : '0'}
      max={max}
      allowNegative={negative}
      value={now}
      hint={
        [hint, was ? `في ${LAST_DAY}: ${mmWords(was)}` : undefined].filter(Boolean).join(' · ') ||
        undefined
      }
      onValueChange={(v) => {
        onExam(say(exam, id, v), id);
      }}
    />
  );
}

export function Bite(props: PartProps) {
  const { exam, readOnly, onExam } = props;
  const rest = BITE.filter((b) => b.usual && saidOf(exam, b.id) === '');
  return (
    <Section id="bite" name="الإطباق" exam={exam} readOnly={readOnly}>
      <ul className="c-rows">
        {BITE.map((b) => (
          <Choice
            key={b.id}
            {...props}
            id={b.id}
            name={b.name}
            options={b.options}
            many={b.many ?? false}
          />
        ))}
      </ul>
      <div className="b2-pair">
        {BITE_MM.map((b) => (
          <Millimetres
            key={b.id}
            {...props}
            id={b.id}
            name={b.name}
            max="20"
            negative
            {...(b.id === 'overjet' ? { hint: 'بالسالب إن كانت العضة معكوسة' } : {})}
          />
        ))}
      </div>
      {readOnly ? null : (
        <RestWell
          label="لا شيء من هذه"
          names={rest.map((b) => b.name)}
          onPress={() => {
            onExam({
              ...exam,
              said: { ...exam.said, ...Object.fromEntries(rest.map((b) => [b.id, b.usual ?? ''])) },
            });
          }}
        />
      )}
    </Section>
  );
}

export function Joint(props: PartProps & { adult: boolean }) {
  const { exam, readOnly, onExam, adult } = props;
  const j = joint(exam, adult);
  const mm = Number(saidOf(exam, 'mm'));
  return (
    <Section id="joint" name="مفصل الفك" exam={exam} readOnly={readOnly}>
      <h3>اسأل المريض</h3>
      <ul className="c-rows">
        {JOINT_ASKS.map((q) => (
          <Choice key={q.id} {...props} id={q.id} name={q.name} options={['لا', 'نعم']} />
        ))}
      </ul>
      <h3>افحص</h3>
      <div className="b2-pair">
        <Millimetres {...props} id="mm" name="أقصى فتح للفم" max="80" hint="بين القواطع" />
      </div>
      {j.narrow ? (
        <Line icon="warning" tone="warn">
          {`الفتح ${String(mm)} مم، أقل من ${String(NARROW)} مم المعتاد للبالغ.`}
        </Line>
      ) : null}
      <ul className="c-rows">
        {JOINT_SIGNS.map((q) => (
          <Choice
            key={q.id}
            {...props}
            id={q.id}
            name={q.name}
            options={q.options}
            many={q.id !== 'deviate'}
          />
        ))}
      </ul>
      {readOnly ? null : (
        <RestWell
          label="لا شيء من هذه"
          names={JOINT_SIGNS.filter((q) => saidOf(exam, q.id) === '').map((q) => q.name)}
          onPress={() => {
            onExam({
              ...exam,
              said: {
                ...Object.fromEntries(JOINT_SIGNS.map((q) => [q.id, 'لا'])),
                ...exam.said,
              },
            });
          }}
        />
      )}
      <div role="status">
        <Callout
          tone={j.word === 'needs' ? 'warning' : j.word === 'none' ? 'success' : 'info'}
          title={
            j.word === 'needs'
              ? 'يحتاج تقييمًا للمفصل'
              : j.word === 'none'
                ? 'لا علامات في الأسئلة الثلاثة'
                : `بقي من الأسئلة ${String(j.left)}`
          }
        >
          {j.word === 'left'
            ? 'تظهر النتيجة حين تُجاب الأسئلة الثلاثة، أو حين يكون جواب أحدها «نعم».'
            : 'نتيجة أسئلة، لا تشخيص. التشخيص تكتبه أنت.'}
        </Callout>
      </div>
    </Section>
  );
}

export function Wear({ exam, readOnly, onExam, milk }: PartProps & { milk: boolean }) {
  const w = wear(exam);
  if (milk)
    return (
      <Section id="wear" name="تآكل الأسنان" exam={exam} readOnly={false} mark="لا يُقاس">
        <Line icon="info">هذا المقياس للأسنان الدائمة. لا يُستعمل في فم أسنانه لبنية.</Line>
      </Section>
    );
  return (
    <Section id="wear" name="تآكل الأسنان" exam={exam} readOnly={readOnly}>
      <p className="text-caption text-text-muted">
        في كل جزء من الفم: الرقم الأسوأ بين سطوحه كلها.
      </p>
      <ul className="c-key">
        {WEAR_WORDS.map(([n, words]) => (
          <li key={n}>
            <b>{`الدرجة ${n}`}</b>
            <span className="text-caption">{words}</span>
          </li>
        ))}
      </ul>
      <div className="c-sides text-caption text-text-muted" dir="ltr">
        <span dir="rtl">يمين المريض</span>
        <span dir="rtl">يسار المريض</span>
      </div>
      <div className="c-mouth" dir="ltr">
        {SEXTANTS.map((s) => {
          const now = saidOf(exam, s.id);
          return (
            <div
              key={s.id}
              dir="rtl"
              className="c-sextant border-border-default"
              data-open={now === ''}
            >
              <b>{s.name}</b>
              <span className="text-caption text-text-muted">{`الأسنان ${s.teeth}`}</span>
              {readOnly ? (
                <b className="b2-big">{now || 'لم يُفحص'}</b>
              ) : (
                <div role="group" aria-label={`${s.name}، ${s.teeth}`} className="c-says c-tight">
                  {['0', '1', '2', '3', NONE].map((v) => (
                    <ToggleChip
                      key={v}
                      pressed={now === v}
                      onClick={() => {
                        onExam(say(exam, s.id, now === v ? '' : v));
                      }}
                    >
                      {v}
                    </ToggleChip>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
      <div role="status" className="c-sum border-border-default">
        {w.sum === undefined ? (
          <span className="text-text-muted">
            {`المجموع يظهر حين تُقيَّم الأجزاء الستة. بقي ${String(w.left)}.`}
          </span>
        ) : w.level === undefined ? (
          <span className="text-text-muted">لا أسنان تُقيَّم.</span>
        ) : (
          <>
            <b className="b2-title">{`المجموع ${String(w.sum)}: ${w.level}`}</b>
            <span className="text-caption text-text-muted">
              {`من 0 إلى 2 لا يُذكر، ومن 3 إلى 8 خفيف، ومن 9 إلى 13 متوسط، و14 فأكثر شديد. هذه الحدود تقدير من وضعوا المقياس.${w.none > 0 ? ` أجزاء بلا أسنان: ${String(w.none)}، فالمجموع أقل مما يقابله في فم كامل.` : ''}`}
            </span>
          </>
        )}
      </div>
    </Section>
  );
}
