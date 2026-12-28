// Before the patient looks at the screen: what is told, and what the dentist leaves out.
import { Button, Checkbox, Dialog, DialogContent } from '@shifa/ui';
import type { Story } from '../mouth/stories.ts';
import { MOST, type PatientWide } from './tell.ts';

export function ToldDialog({
  all,
  wide,
  left,
  onLeft,
  onStart,
  onClose,
}: {
  all: readonly Story[];
  /** What is for the whole mouth; it is told at the end. */
  wide: readonly PatientWide[];
  /** The teeth left out. */
  left: ReadonlySet<number>;
  onLeft: (next: ReadonlySet<number>) => void;
  onStart: () => void;
  onClose: () => void;
}) {
  const count = all.filter((s) => !left.has(s.n)).length;
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        title="ماذا تشرح للمريض؟"
        description={
          all.length === 0
            ? 'لا شيء مسجّل يحتاج شرحًا. يمكنك أن تعرض الفم كما هو.'
            : `الأهم أولًا، وحتى ${String(MOST)} أسنان في المرة. أزل ما لا تريد شرحه الآن.`
        }
        closeLabel="إغلاق"
      >
        <div className="v-form">
          <div className="v-told">
            {all.map((s) => (
              <Checkbox
                key={s.id}
                checked={!left.has(s.n)}
                disabled={left.has(s.n) && count >= MOST}
                onCheckedChange={(on) => {
                  const next = new Set(left);
                  if (on) next.delete(s.n);
                  else next.add(s.n);
                  onLeft(next);
                }}
                description={s.after ?? s.now}
              >
                {`${String(s.n)}، ${s.title}`}
              </Checkbox>
            ))}
          </div>
          {wide.length > 0 ? (
            <p className="text-caption text-text-muted">
              {`ويُذكر في الخلاصة عن الفم كله: ${wide.map((w) => w.text).join('، ')}.`}
            </p>
          ) : null}
          <div className="v-acts v-foot">
            <Button variant="primary" onClick={onStart}>
              {count === 0 ? 'اعرض الفم' : `ابدأ الشرح (${String(count)})`}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
