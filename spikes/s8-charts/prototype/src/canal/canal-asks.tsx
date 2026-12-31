// Which question of the page is open, and what its answer writes.
import { NoteDialog } from '../care/exam.tsx';
import { Finish, type Money, Stop, Why } from './asks.tsx';
import { type Canal, corrected, type FieldId, finished, nameOf, type Work } from './model.ts';

export type Shown =
  | { what: 'finish' | 'stop' | 'note' | 'mistake' }
  | { what: 'wrong'; canal: Canal; field: FieldId; label: string }
  | { what: 'gone'; canal: Canal };

export function CanalAsks({
  shown,
  tooth,
  work,
  money,
  lines,
  onWork,
  onAdded,
  onClose,
}: {
  shown: Shown | undefined;
  tooth: string;
  work: Work;
  money: Money;
  lines: readonly string[];
  onWork: (w: Work) => void;
  onAdded: () => void;
  onClose: () => void;
}) {
  if (!shown) return null;
  const one = (id: string, change: (c: Canal) => Canal) => {
    onWork({ ...work, canals: work.canals.map((c) => (c.id === id ? change(c) : c)) });
  };
  return (
    <>
      {shown.what === 'finish' ? (
        <Finish
          tooth={tooth}
          work={work}
          money={money}
          onFinish={(free) => {
            onWork(finished(work, free));
            onClose();
          }}
          onClose={onClose}
        />
      ) : null}
      {shown.what === 'stop' ? (
        <Stop
          tooth={tooth}
          onStop={(stop) => {
            onWork({ ...work, phase: 'stopped', stop });
            onClose();
          }}
          onClose={onClose}
        />
      ) : null}
      {shown.what === 'mistake' ? (
        <Why
          title="بدأ خطأً؟"
          text="يعود السن كما كان قبل البدء، ويبقى مقروءًا في تاريخه أن علاجًا فُتح له وأُغلق."
          ok="أغلق العلاج"
          offered={['سن آخر هو المقصود', 'ضغطة غير مقصودة']}
          onOk={(why) => {
            onWork({ ...work, phase: 'mistake', why });
            onClose();
          }}
          onClose={onClose}
        />
      ) : null}
      {shown.what === 'gone' ? (
        <Why
          title={`${nameOf(shown.canal)}: ليست قناة؟`}
          text="تخرج من القائمة، ويبقى مكتوبًا أنها كانت فيها ولماذا خرجت."
          ok="أخرجها"
          offered={['تبيّن أنها فرع من قناة أخرى', 'أُضيفت خطأً']}
          onOk={(gone) => {
            one(shown.canal.id, (c) => ({ ...c, gone }));
            onClose();
          }}
          onClose={onClose}
        />
      ) : null}
      {shown.what === 'wrong' ? (
        <Why
          title={`${shown.label}: القيمة القديمة خطأ؟`}
          text="تُكتب قيمتك «تصحيحًا» لها. تبقى القديمة مقروءة وبجانبها السبب."
          ok="سجّلها تصحيحًا"
          offered={['خطأ في الكتابة', 'خطأ في القياس']}
          onOk={(why) => {
            one(shown.canal.id, (c) => corrected(c, shown.field, why));
            onClose();
          }}
          onClose={onClose}
        />
      ) : null}
      {shown.what === 'note' ? (
        <NoteDialog
          lines={lines}
          section="المعاينة والإجراء"
          onAdd={() => {
            onAdded();
            onClose();
          }}
          onClose={onClose}
        />
      ) : null}
    </>
  );
}
