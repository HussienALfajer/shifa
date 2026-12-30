// What the last examination left to be looked at again.
import { Button, Callout } from '@shifa/ui';
import {
  type Exam,
  foundWords,
  NEW,
  type OpenFinding,
  placeName,
  settledIn,
} from './exam-model.ts';
import type { PutExam } from './exam-places.tsx';

/** A finding that waits: this examination says that it is gone, or that it is still there. */
export function Waiting({
  of,
  exam,
  readOnly,
  onExam,
}: {
  of: OpenFinding;
  exam: Exam;
  readOnly: boolean;
  onExam: PutExam;
}) {
  const look = exam.looks[of.place];
  if (look)
    return (
      <Callout tone={look.s === 'well' ? 'success' : 'warning'} title={foundWords(of.place, of.f)}>
        {look.s === 'well'
          ? `زال: ${placeName(of.place)} سليم اليوم. لم يعد ينتظر مراجعة.`
          : `ما زال موجودًا منذ ${of.day}. الآن سجّل قياسه وصورته اليوم أدناه، ومتى يُراجع${settledIn(exam, of.place) ? '' : '، وإلى أن تحدد ذلك يبقى ينتظر'}. ما بقي أكثر من ثلاثة أسابيع دون سبب معروف فالأفضل إحالته.`}
      </Callout>
    );
  return (
    <section
      className="c-group c-wait border-status-warning-border bg-status-warning-bg"
      aria-label="تنتظر مراجعة"
    >
      <div className="b2-between">
        <div className="b2-what">
          <b>{`ينتظر مراجعة اليوم: ${foundWords(of.place, of.f)}`}</b>
          <span className="text-caption">{`سُجّل في ${of.day}، قبل ${String(of.days)} يومًا، ومعه صورة.`}</span>
        </div>
        {readOnly ? null : (
          <div className="v-acts">
            <Button
              onClick={() => {
                onExam({ ...exam, looks: { ...exam.looks, [of.place]: { s: 'well' } } });
              }}
            >
              زال
            </Button>
            <Button
              onClick={() => {
                onExam({
                  ...exam,
                  looks: {
                    ...exam.looks,
                    [of.place]: {
                      s: 'found',
                      f: { ...NEW, text: `ما زال: ${of.f.text}`, side: of.f.side },
                    },
                  },
                });
              }}
            >
              ما زال موجودًا
            </Button>
          </div>
        )}
      </div>
    </section>
  );
}
