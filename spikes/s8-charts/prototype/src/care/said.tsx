// What was answered before: confirmed in one press when nothing changed, or only read.
import { Badge, Button, Select } from '@shifa/ui';
import { useState } from 'react';
import { Box } from '../plans/ask.tsx';
import { Line } from '../plans/frame.tsx';
import { type Answer, type Care, lineOf, SAYS, TODAY } from './model.ts';
import { groupsFor, questionsFor } from './questions.ts';
import { Answers3 } from './row.tsx';

/** «هل تغيّر شيء؟»: every yes of the last time in sight, and one press when nothing changed. */
export function LastTime({
  care,
  onSame,
  onChange,
  onPregnancy,
}: {
  care: Care;
  onSame: () => void;
  onChange: () => void;
  onPregnancy: (a: Answer | undefined) => void;
}) {
  const [open, setOpen] = useState(false);
  const qs = questionsFor(care.she).filter((q) => q.id !== 'pregnant');
  const said = qs.filter((q) => care.answers[q.id]?.say !== 'no');
  const nos = qs.filter((q) => care.answers[q.id]?.say === 'no');
  return (
    <div className="c-one">
      <Box title="هل تغيّر شيء منذ المرة السابقة؟">
        <Line icon="clock">
          {`آخر إجابات في ${care.last?.day ?? ''}: أجاب ${care.last?.who ?? ''}، وسأل ${care.last?.by ?? ''}.`}
        </Line>
        <ul className="b2-rows">
          {said.map((q) => {
            const a = care.answers[q.id];
            const item = care.file.find((i) => i.id === q.id);
            return (
              <li key={q.id} className="b2-row">
                <div className="b2-what">
                  <b>{item ? lineOf(item) : q.name}</b>
                  <span className="text-caption text-text-muted">{item ? q.name : null}</span>
                </div>
                {a?.say === 'unknown' ? <Badge tone="outline">{SAYS.unknown}</Badge> : null}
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
            <p className="text-caption text-text-muted">{nos.map((q) => q.name).join(' · ')}</p>
          ) : null}
        </div>
        {care.she ? (
          <div className="c-ask c-alone border-border-default">
            <div className="c-name">
              <b>حامل الآن؟</b>
              <span className="text-caption text-text-muted">
                لا تدخل في «لا تغيير»: تُسأل في كل زيارة فيها قلع أو جراحة أو سحب عصب.
              </span>
            </div>
            <Answers3
              name="حامل الآن؟"
              say={care.pregnancyToday ? care.answers['pregnant']?.say : undefined}
              onSay={(s) => {
                onPregnancy(s ? { say: s, detail: {} } : undefined);
              }}
            />
          </div>
        ) : null}
        <div className="v-acts">
          <Button variant="primary" size="lg" startIcon="check" onClick={onSame}>
            لا تغيير
          </Button>
          <Button size="lg" onClick={onChange}>
            تغيّر شيء
          </Button>
        </div>
        <Line icon="info">
          «لا تغيير» تؤكد كل ما تراه هنا بتاريخ اليوم، وتبقى إجابات المرة السابقة.
        </Line>
      </Box>
    </div>
  );
}

export function ReadAnswers({ care }: { care: Care }) {
  const [day, setDay] = useState<string | null>('now');
  const old = day !== 'now';
  return (
    <div className="c-one">
      <Box title="أسئلة السلامة، للقراءة">
        <Select
          label="إجابات يوم"
          items={[
            { value: 'now', label: `${care.last?.day ?? TODAY}، سأل ${care.last?.by ?? ''}` },
            { value: 'then', label: '18/06/2026، سأل هبة (المساعدة)' },
          ]}
          value={day}
          onValueChange={setDay}
        />
        <Line icon="info">
          {`أجاب ${care.last?.who ?? 'المريض'}. القائمة: أسئلة شفاء، النسخة 1. لا تُكتب إجابة فوق إجابة: لكل يوم إجاباته.`}
        </Line>
        {groupsFor(care.she).map((g) => (
          <section key={g.id}>
            <h3>{g.short}</h3>
            <ul className="b2-rows">
              {g.questions.map((q) => {
                const a = care.answers[q.id];
                const item = care.file.find((i) => i.id === q.id);
                const say = old && q.id === 'thinner' ? 'no' : a?.say;
                return (
                  <li key={q.id} className="b2-row">
                    <div className="b2-what">
                      <span>{q.name}</span>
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
    </div>
  );
}
