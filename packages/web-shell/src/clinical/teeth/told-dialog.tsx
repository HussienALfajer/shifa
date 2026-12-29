// «ماذا تشرح للمريض؟» (slice B-01-07; spec B-01b criteria 7 and 9; design/screens/dental-chart/
// explain-choice): before the patient looks at the screen, what is told and what the dentist leaves
// out. What matters most comes first, and no more at once than a person can take in.
import { type Mouth, patientWide, TOLD_MOST, type Told } from '@shifa/dental-chart';
import { Button, Checkbox, Dialog, DialogActions, DialogContent } from '@shifa/ui';
import { useState } from 'react';
import { type DentalText, listed } from './text.ts';

export const toldKey = ({ tooth, beside }: Told) => `${String(tooth)}${beside ? '+' : ''}`;

export function ToldDialog({
  mouth,
  all,
  text,
  onStart,
  onClose,
}: {
  mouth: Mouth;
  all: readonly Told[];
  text: DentalText;
  onStart: (list: readonly Told[]) => void;
  onClose: () => void;
}) {
  const [left, setLeft] = useState<ReadonlySet<string>>(new Set(all.slice(TOLD_MOST).map(toldKey)));
  const list = all.filter((t) => !left.has(toldKey(t)));
  const wide = patientWide(mouth);
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        title={text('tellTitle')}
        description={
          all.length === 0 ? text('tellNone') : text('tellText', { max: String(TOLD_MOST) })
        }
        closeLabel={text('close')}
      >
        {all.length > 0 && (
          <div className="flex flex-col gap-3">
            {all.map((t) => {
              const key = toldKey(t);
              const isLeft = left.has(key);
              return (
                <Checkbox
                  key={key}
                  checked={!isLeft}
                  disabled={isLeft && list.length >= TOLD_MOST}
                  description={t.after ?? t.now}
                  onCheckedChange={(on) => {
                    const next = new Set(left);
                    if (on) next.delete(key);
                    else next.add(key);
                    setLeft(next);
                  }}
                >
                  {listed([String(t.tooth), t.title])}
                </Checkbox>
              );
            })}
          </div>
        )}
        {wide.length > 0 && (
          <p className="m-0 text-caption leading-body text-text-muted">
            {text('tellWide', { what: listed(wide.map((w) => w.text)) })}
          </p>
        )}
        <DialogActions className="sticky -bottom-(--shifa-inset-surface) -mt-3 -mb-(--shifa-inset-surface) bg-bg-surface pt-3 pb-(--shifa-inset-surface)">
          <Button
            variant="primary"
            onClick={() => {
              onStart(list);
            }}
          >
            {list.length === 0
              ? text('tellShow')
              : text('tellStart', { count: String(list.length) })}
          </Button>
        </DialogActions>
      </DialogContent>
    </Dialog>
  );
}
