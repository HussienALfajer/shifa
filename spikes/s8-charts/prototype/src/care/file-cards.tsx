// What a dentist sees on the patient's file, outside a visit: when the questions were answered, the
// last examination, and what still waits to be looked at again.
import { Badge, Button, EmptyState } from '@shifa/ui';
import { useState } from 'react';
import { Ask, Box } from '../plans/ask.tsx';
import { Crumbs, Line } from '../plans/frame.tsx';
import { askedWords, Head } from './chips.tsx';
import { foundWords, LAST, LAST_DAY, noteLines, OPEN } from './exam-model.ts';
import { byRisk, type Care, lineOf } from './model.ts';
import { ReadAnswers } from './said.tsx';

export function FileCards({ care, empty = false }: { care: Care; empty?: boolean }) {
  const [open, setOpen] = useState<'exam' | 'answers'>();
  const risks = byRisk(care.file).filter((i) => i.risk !== undefined || i.severe === true);
  return (
    <div className="v-visit">
      <Crumbs way={['المرضى', 'مريض تجريبي', 'السجل السريري']} />
      <Head
        care={care}
        reach="read"
        onQuestions={() => {
          setOpen('answers');
        }}
      />
      <div className="c-two">
        <Box
          title="أسئلة السلامة"
          end={
            <Badge tone={care.asked === 'known' ? 'success' : 'warning'}>{askedWords(care)}</Badge>
          }
        >
          {empty ? (
            <p className="text-text-muted">تُسأل في الزيارة، من تبويب «الفحص».</p>
          ) : (
            <>
              <Line icon="user">{`أجاب ${care.last?.who ?? ''}، وسأل ${care.last?.by ?? ''}`}</Line>
              <ul className="b2-rows">
                {risks.map((i) => (
                  <li key={i.id} className="b2-row">
                    {lineOf(i)}
                  </li>
                ))}
              </ul>
              <div>
                <Button
                  size="sm"
                  onClick={() => {
                    setOpen('answers');
                  }}
                >
                  اقرأ الإجابات
                </Button>
              </div>
            </>
          )}
        </Box>
        <Box title="آخر فحص كامل" end={empty ? null : <Badge>{LAST_DAY}</Badge>}>
          {empty ? (
            <p className="text-text-muted">لم يُفحص فحصًا كاملًا بعد.</p>
          ) : (
            <>
              <p>{noteLines(LAST)[1]}</p>
              <div>
                <Button
                  size="sm"
                  onClick={() => {
                    setOpen('exam');
                  }}
                >
                  اقرأ الفحص
                </Button>
              </div>
            </>
          )}
        </Box>
        <Box title="تنتظر مراجعة" end={empty ? null : <Badge tone="warning">واحدة</Badge>}>
          {empty ? (
            <p className="text-text-muted">لا شيء ينتظر.</p>
          ) : (
            <div className="b2-what">
              <b>{foundWords(OPEN.place, OPEN.f)}</b>
              <span className="text-caption text-text-muted">
                {`سُجّلت في ${OPEN.day}. موعد مراجعتها ${OPEN.f.again}. ينهيها الفحص القادم.`}
              </span>
            </div>
          )}
        </Box>
      </div>
      {open === 'exam' ? (
        <Ask
          title={`فحص ${LAST_DAY}`}
          text="د. سمر العلي · زيارة موقّعة"
          wide
          no="إغلاق"
          onClose={() => {
            setOpen(undefined);
          }}
        >
          {noteLines(LAST).map((l) => (
            <p key={l}>{l}</p>
          ))}
        </Ask>
      ) : null}
      {open === 'answers' ? (
        <Ask
          title="أسئلة السلامة"
          wide
          no="إغلاق"
          onClose={() => {
            setOpen(undefined);
          }}
        >
          {care.last ? (
            <ReadAnswers care={care} />
          ) : (
            <EmptyState icon="info" title="لم تُسأل بعد" description="تُسأل في الزيارة." />
          )}
        </Ask>
      ) : null}
    </div>
  );
}
