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
import { linesOf, type Mouth, surfacesWords, TODAY, withChart } from './mouth.ts';

export function SignQuestion({
  name,
  today,
  hers,
  waits,
  onClose,
  onSign,
}: {
  name: string;
  /** Records of this visit, and how many of them the assistant made. */
  today: number;
  hers: number;
  /** Surfaces are chosen and nothing is recorded on them. */
  waits: boolean;
  onClose: () => void;
  onSign: () => void;
}) {
  const words = [
    today === 0
      ? 'لم يُسجَّل شيء جديد على الأسنان في هذه الزيارة.'
      : `سجلات الأسنان في هذه الزيارة: ${String(today)}. بعد التوقيع لا تُعدَّل ولا تُحذف.`,
    hers > 0 ? `منها بيد هبة: ${String(hers)}، وتوقيعك يؤكدها.` : '',
    waits ? 'اخترت جهات على سن ولم تسجّل عليها شيئًا بعد.' : '',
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
        description={words.filter((w) => w !== '').join(' ')}
      >
        <AlertDialogCancel>رجوع</AlertDialogCancel>
        <AlertDialogAction
          variant="primary"
          onAction={() => {
            onSign();
            return Promise.resolve();
          }}
        >
          وقّع الزيارة
        </AlertDialogAction>
      </AlertDialogContent>
    </AlertDialog>
  );
}

const N = 47;
/** Hers alone: the tooth without what the dentist recorded on it meanwhile. */
function onlyHers(m: Mouth): Mouth {
  const hers = theirs(recordsMouth()).chart.teeth[N];
  if (!hers) return m;
  return withChart(
    m,
    { ...m.chart, teeth: { ...m.chart.teeth, [N]: hers } },
    { by: ASSISTANT, date: TODAY, now: true },
  );
}
export function Compare({
  mouth,
  onClose,
  onKeep,
}: {
  mouth: Mouth;
  onClose: () => void;
  /** Nothing changes when one's own record stays. */
  onKeep: (next: Mouth | undefined) => void;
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
        description="سجّلتما عليه في الوقت نفسه. ما لا تبقيه يظل مقروءًا في تاريخ السن."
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
                onKeep(undefined);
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
