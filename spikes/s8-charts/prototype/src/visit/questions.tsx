// The two questions of the visit itself: signing it, and one tooth that two people wrote on.
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  Button,
  Dialog,
  DialogContent,
} from '@shifa/ui';
import { ASSISTANT, recordsMouth, theirs } from './examples.ts';
import { added, endedLine, linesOf, type Mouth, surfacesWords, TODAY, withChart } from './mouth.ts';

export function SignQuestion({
  name,
  from,
  mouth,
  drafts,
  waits,
  fresh,
  stale,
  onClose,
  onSign,
}: {
  name: string;
  /** The mouth when the visit was opened, and as it is now. */
  from: Mouth;
  mouth: Mouth;
  drafts: Readonly<Record<string, string>>;
  /** Surfaces are chosen and nothing is recorded on them. */
  waits: boolean;
  /** Teeth recorded and not in the note, and lines of the note that no longer hold. */
  fresh: number;
  stale: number;
  onClose: () => void;
  /** `add`: the records go into the note first. */
  onSign: (add: boolean) => void;
}) {
  const { today, wrong, words } = added(from, mouth);
  const hers = today.filter((f) => f.by === ASSISTANT).length;
  const open = [...new Set(Object.keys(drafts).map((k) => k.split(':')[1] ?? ''))];
  const counts = [
    today.length > 0 ? `سجلات: ${String(today.length)}` : '',
    wrong > 0 ? `سجلات أُنهيت لأنها خطأ: ${String(wrong)}` : '',
    words > 0 ? `ملاحظات وتشخيصات: ${String(words)}` : '',
  ].filter((w) => w !== '');
  const parts = [
    open.length > 0 ? `نص لم يُحفظ على السن ${open.join('، ')}، ولن يدخل في الزيارة.` : '',
    waits ? 'اخترت جهات على سن ولم تسجّل عليها شيئًا بعد.' : '',
    counts.length === 0
      ? 'لم يُسجَّل شيء جديد على الأسنان في هذه الزيارة.'
      : `على الأسنان في هذه الزيارة: ${counts.join('، ')}. بعد التوقيع لا تُعدَّل ولا تُحذف.`,
    fresh > 0 ? `سجلات لم تُضف إلى الملاحظة: ${String(fresh)}. بعد التوقيع لا يُضاف إليها.` : '',
    stale > 0 ? 'في الملاحظة نص عن الأسنان لم يعد مطابقًا للمخطط، راجعه أولًا.' : '',
    hers > 0 ? `منها بيد هبة: ${String(hers)}، وتوقيعك يؤكدها.` : '',
  ];
  return (
    <AlertDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <AlertDialogContent
        tone="info"
        title={`توقيع زيارة ${name}؟`}
        description={parts.filter((w) => w !== '').join(' ')}
      >
        <AlertDialogCancel>رجوع</AlertDialogCancel>
        {fresh > 0 ? (
          <Button
            onClick={() => {
              onSign(false);
            }}
          >
            وقّع من دون إضافتها
          </Button>
        ) : null}
        <AlertDialogAction
          variant="primary"
          onAction={() => {
            onSign(fresh > 0);
            return Promise.resolve();
          }}
        >
          {fresh > 0 ? 'أضفها ووقّع' : 'وقّع الزيارة'}
        </AlertDialogAction>
      </AlertDialogContent>
    </AlertDialog>
  );
}

const N = 47;
/** Hers alone: what the dentist recorded meanwhile is not chosen, and stays readable. */
function onlyHers(m: Mouth): Mouth {
  const hers = theirs(recordsMouth()).chart.teeth[N];
  if (!hers) return m;
  const next = withChart(
    m,
    { ...m.chart, teeth: { ...m.chart.teeth, [N]: hers } },
    { by: ASSISTANT, date: TODAY, now: true },
  );
  return { ...next, ended: [...m.ended, ...linesOf(m, N).map((l) => endedLine(l, 'unchosen'))] };
}
const onlyMine = (m: Mouth): Mouth => ({
  ...m,
  ended: [...m.ended, ...linesOf(onlyHers(m), N).map((l) => endedLine(l, 'unchosen'))],
});
export function Compare({
  mouth,
  onClose,
  onKeep,
}: {
  mouth: Mouth;
  onClose: () => void;
  onKeep: (next: Mouth) => void;
}) {
  const side = (m: Mouth, title: string) => (
    <div>
      <b>{title}</b>
      {linesOf(m, N).map((l) => (
        <span key={l.key}>{`${l.name}: ${surfacesWords(N, l.surfaces)}`}</span>
      ))}
    </div>
  );
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        title={`السن ${String(N)}: ماذا يبقى؟`}
        description="سجّلتما عليه في الوقت نفسه. ما لا تبقيه يظل مقروءًا على السن."
        closeLabel="إغلاق"
      >
        <div className="v-form">
          <div className="v-two">
            {side(mouth, 'تسجيلك، 10:41')}
            {side(onlyHers(mouth), 'تسجيل هبة، 10:42')}
          </div>
          <p className="text-caption text-text-muted">
            إن أبقيت الاثنين انتهى النخر على الإطباقي بالحشوة، وبقي على الإنسي.
          </p>
          <div className="v-acts">
            <Button
              variant="primary"
              onClick={() => {
                onKeep(theirs(mouth));
              }}
            >
              أبقِ الاثنين
            </Button>
            <Button
              onClick={() => {
                onKeep(onlyMine(mouth));
              }}
            >
              أبقِ تسجيلي
            </Button>
            <Button
              onClick={() => {
                onKeep(onlyHers(mouth));
              }}
            >
              أبقِ تسجيل هبة
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
