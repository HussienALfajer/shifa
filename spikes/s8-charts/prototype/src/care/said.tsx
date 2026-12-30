// What was answered before: confirmed in one press when nothing changed, or only read. And the one
// question that no press confirms: pregnancy.
import { Badge, Button, DatePicker, Select } from '@shifa/ui';
import { useState } from 'react';
import { Box } from '../plans/ask.tsx';
import { Line } from '../plans/frame.tsx';
import {
  type Answer,
  type Care,
  heldOf,
  knownDay,
  lineOf,
  newsOf,
  pregnancyLeft,
  SAYS,
  type Speaker,
  says,
  speakerKnown,
  TODAY,
  yes,
} from './model.ts';
import { groupsFor, questionsFor } from './questions.ts';
import { Answers3, dashed, slashed } from './row.tsx';
import { Who } from './who.tsx';

/** Pregnancy and breastfeeding, asked anew wherever an operation is near. */
export function Pregnancy({
  care,
  onAnswer,
}: {
  care: Care;
  onAnswer: (id: string, a: Answer) => void;
}) {
  if (!care.she) return null;
  const today = (id: string) => {
    const a = care.answers[id];
    return a?.day === TODAY ? a : undefined;
  };
  const pregnant = today('pregnant');
  return (
    <div className="c-alone c-stack border-border-default">
      {(
        [
          ['pregnant', 'حامل الآن؟'],
          ['nursing', 'تُرضع الآن؟'],
        ] as const
      ).map(([id, name]) => (
        <div key={id} className="c-ask">
          <div className="c-name">
            <b>{name}</b>
          </div>
          <div className="c-says">
            {today(id) ? null : <Badge tone="outline">لم يُسأل اليوم</Badge>}
            <Answers3
              name={name}
              say={today(id)?.say}
              onSay={(s) => {
                onAnswer(id, says(s));
              }}
            />
          </div>
        </div>
      ))}
      {pregnant?.say === 'yes' ? (
        <div className="c-short">
          <DatePicker
            label="موعد الولادة المتوقع"
            value={dashed(pregnant.detail['due'])}
            onValueChange={(v) => {
              onAnswer('pregnant', yes({ due: slashed(v) }));
            }}
          />
        </div>
      ) : null}
      <span className="text-caption text-text-muted">
        تُسألان في كل زيارة فيها قلع أو جراحة أو سحب عصب، ولا تشملهما «لا تغيير».
      </span>
    </div>
  );
}

/** «هل تغيّر شيء؟»: every yes of the last time in sight, and one press when nothing changed. */
export function News({
  care,
  onAnswer,
}: {
  care: Care;
  onAnswer: (id: string, a: Answer) => void;
}) {
  return newsOf(care).map(({ q, item }) => (
    <div key={q.id} className="c-alone c-stack border-border-default">
      <div className="c-ask">
        <div className="c-name">
          <b>{`هل يؤخذ الآن: ${lineOf(item)}؟`}</b>
          <span className="text-caption text-text-muted">
            {`وُصف هنا في ${item.day}، بعد أن كان الجواب «لا» في ${care.answers[q.id]?.day ?? ''}.`}
          </span>
        </div>
        <Answers3
          name={`هل يؤخذ الآن: ${item.name}؟`}
          say={undefined}
          onSay={(s) => {
            onAnswer(q.id, says(s));
          }}
        />
      </div>
    </div>
  ));
}
/** Why one press cannot confirm everything yet. */
export const sameWaits = (care: Care): string | undefined =>
  !speakerKnown(care)
    ? 'اكتب أولًا اسم من يجيب وصلته.'
    : newsOf(care).length > 0
      ? 'أجب أولًا عن الدواء الذي وُصف هنا بعد آخر إجابات.'
      : undefined;

export function LastTime({
  care,
  onSame,
  onChange,
  onSpeaker,
  onAnswer,
}: {
  care: Care;
  onSpeaker: (s: Speaker) => void;
  onSame: () => void;
  onChange: () => void;
  onAnswer: (id: string, a: Answer) => void;
}) {
  const [open, setOpen] = useState(false);
  const qs = questionsFor(care.she).filter((q) => !['pregnant', 'nursing'].includes(q.id));
  const said = qs.filter((q) => care.answers[q.id]?.say !== 'no');
  const nos = qs.filter((q) => care.answers[q.id]?.say === 'no');
  const asked = newsOf(care).map((n) => n.item);
  const since = care.file.filter((i) => i.source === 'prescribed' && !asked.includes(i));
  const waits = sameWaits(care);
  return (
    <Box title="هل تغيّر شيء منذ المرة السابقة؟">
      <Line icon="clock">
        {`آخر إجابات في ${knownDay(care)}. المجيب: ${care.last?.who ?? ''}. السائل: ${care.last?.by ?? ''}.`}
      </Line>
      <ul className="b2-rows">
        {since.map((i) => (
          <li key={i.id} className="b2-row">
            <div className="b2-what">
              <b>{lineOf(i)}</b>
              <span className="text-caption text-text-muted">{`${i.by}، ${i.day}`}</span>
            </div>
            <Badge tone="info">وُصف هنا بعد آخر إجابات</Badge>
          </li>
        ))}
        {said.map((q) => {
          const item = heldOf(care, q);
          return (
            <li key={q.id} className="b2-row">
              <div className="b2-what">
                <b>{item ? lineOf(item) : q.full}</b>
              </div>
              {care.answers[q.id]?.say === 'unknown' ? (
                <Badge tone="warning">{SAYS.unknown}</Badge>
              ) : null}
            </li>
          );
        })}
      </ul>
      <div>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            setOpen(!open);
          }}
        >
          {open ? 'أخفِ ما جوابه «لا»' : `وبقية الأسئلة جوابها «لا» (${String(nos.length)})`}
        </Button>
        {open ? (
          <p className="text-caption text-text-muted">{nos.map((q) => q.full).join(' · ')}</p>
        ) : null}
      </div>
      <News care={care} onAnswer={onAnswer} />
      <Pregnancy care={care} onAnswer={onAnswer} />
      <Who care={care} onSpeaker={onSpeaker} />
      {waits ? (
        <Line icon="info" tone="warn">
          {waits}
        </Line>
      ) : null}
      <div className="v-acts">
        <Button
          variant="primary"
          size="lg"
          startIcon="check"
          disabled={waits !== undefined}
          onClick={onSame}
        >
          لا تغيير
        </Button>
        <Button size="lg" onClick={onChange}>
          تغيّر شيء
        </Button>
      </div>
      <Line icon="info">
        {`«لا تغيير» تؤكد بتاريخ اليوم كل الإجابات، ومنها التي جوابها «لا»${pregnancyLeft(care).length > 0 ? '، عدا الحمل والإرضاع' : ''}. وتبقى إجابات المرة السابقة محفوظة.`}
      </Line>
    </Box>
  );
}

export function ReadAnswers({ care }: { care: Care }) {
  const [day, setDay] = useState<string | null>('now');
  const old = day !== 'now';
  return (
    <Box title="أسئلة السلامة، للقراءة">
      <Select
        label="أي إجابات؟"
        items={[
          { value: 'now', label: `إجابات ${care.last?.day ?? TODAY}` },
          { value: 'then', label: 'إجابات 18/06/2026' },
        ]}
        value={day}
        onValueChange={setDay}
      />
      <Line icon="info">
        {`المجيب: ${care.last?.who ?? 'المريض'}. السائل: ${care.last?.by ?? ''}. قائمة شفاء، النسخة 1. لا تُكتب إجابة فوق إجابة: لكل يوم إجاباته.`}
      </Line>
      {groupsFor(care.she).map((g) => (
        <section key={g.id}>
          <h3>{g.short}</h3>
          <ul className="b2-rows">
            {g.questions.map((q) => {
              const a = care.answers[q.id];
              const item = heldOf(care, q);
              // In June the blood thinner had not begun yet.
              const say = old && q.id === 'thinner' ? 'no' : a?.say;
              return (
                <li key={q.id} className="b2-row">
                  <div className="b2-what">
                    <span>{q.full}</span>
                    {say === 'yes' && item ? (
                      <span className="text-caption text-text-muted">{lineOf(item)}</span>
                    ) : null}
                  </div>
                  {say ? <b>{SAYS[say]}</b> : <Badge tone="outline">لم يُسأل</Badge>}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </Box>
  );
}
