// A photo opened: which teeth it shows. One file with several numbers, never a copy of it.
import { Button, Dialog, DialogContent } from '@shifa/ui';
import { useState } from 'react';
import { archTeeth, type Chart } from '../dental/model.ts';
import { filmOf } from './film.tsx';
import type { Photo } from './past.ts';

export function PhotoDialog({
  photo,
  chart,
  fresh,
  readOnly,
  onSave,
  onClose,
}: {
  photo: Photo;
  chart: Chart;
  /** Just taken or chosen, and not yet in the file. */
  fresh: boolean;
  readOnly: boolean;
  onSave: (teeth: readonly number[]) => void;
  onClose: () => void;
}) {
  const [teeth, setTeeth] = useState(photo.teeth);
  const same = teeth.length === photo.teeth.length && teeth.every((n) => photo.teeth.includes(n));
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        title={fresh ? `إضافة ${photo.name}` : photo.name}
        description={
          readOnly
            ? `${photo.date} · ${photo.by}`
            : 'اختر السن أو الأسنان التي تظهر في الصورة، فتجدها في تاريخ كل سن منها.'
        }
        closeLabel="إغلاق"
      >
        <div className="v-form">
          <img className="v-film" src={filmOf(photo)} alt={photo.name} />
          <fieldset className="v-teeth" dir="ltr" aria-label="الأسنان الظاهرة في الصورة">
            {[true, false].map((upper) => (
              <div key={String(upper)}>
                {archTeeth(chart, upper).map((n) => (
                  <button
                    key={n}
                    type="button"
                    disabled={readOnly}
                    aria-pressed={teeth.includes(n)}
                    onClick={() => {
                      setTeeth(teeth.includes(n) ? teeth.filter((x) => x !== n) : [...teeth, n]);
                    }}
                  >
                    {n}
                  </button>
                ))}
              </div>
            ))}
          </fieldset>
          {readOnly ? null : (
            <div className="v-acts">
              <Button
                variant="primary"
                disabled={!fresh && same}
                onClick={() => {
                  onSave(teeth);
                }}
              >
                {fresh ? 'أضف الصورة' : 'احفظ الأسنان'}
              </Button>
              <span className="text-caption text-text-muted">
                {teeth.length === 0
                  ? 'بلا رقم سن: تبقى الصورة في ملفات الزيارة وحدها.'
                  : `اخترت: ${teeth.join('، ')}`}
              </span>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
