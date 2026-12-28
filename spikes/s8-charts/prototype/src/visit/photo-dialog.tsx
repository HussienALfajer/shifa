// A photo opened: which teeth it shows. One file with several numbers, never a copy of it.
import { Button, Dialog, DialogContent, SegmentedControl } from '@shifa/ui';
import { useState } from 'react';
import { archTeeth, type Chart } from '../dental/model.ts';
import { filmOf } from './film.tsx';
import type { Photo } from './past.ts';

const PHOTO_NAME = { xray: 'صورة شعاعية', photo: 'صورة داخل الفم' } as const;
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
  onSave: (next: Photo) => void;
  onClose: () => void;
}) {
  const [teeth, setTeeth] = useState(photo.teeth);
  const [kind, setKind] = useState(photo.kind);
  const now: Photo = fresh ? { ...photo, kind, name: PHOTO_NAME[kind] } : photo;
  const same = teeth.length === photo.teeth.length && teeth.every((n) => photo.teeth.includes(n));
  const quarters = [true, false].flatMap((upper) => {
    const all = archTeeth(chart, upper);
    const half = all.length / 2;
    const place = upper ? 'فوق' : 'تحت';
    return [
      { name: `${place}، يمين المريض`, all: all.slice(0, half) },
      { name: `${place}، يسار المريض`, all: all.slice(half) },
    ];
  });
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        title={fresh ? 'إضافة صورة' : photo.name}
        description={
          readOnly
            ? `${photo.date} · ${photo.by}`
            : 'اختر السن أو الأسنان التي تظهر في الصورة، فتجدها في تاريخ كل سن منها.'
        }
        closeLabel="إغلاق"
      >
        <div className="v-form">
          {fresh ? (
            <SegmentedControl
              aria-label="نوع الصورة"
              items={[
                { value: 'xray', label: PHOTO_NAME.xray },
                { value: 'photo', label: PHOTO_NAME.photo },
              ]}
              value={kind}
              onValueChange={(v) => {
                setKind(v as Photo['kind']);
              }}
            />
          ) : null}
          <img className="v-film" src={filmOf(now)} alt={now.name} />
          <fieldset className="v-teeth" dir="ltr" aria-label="الأسنان الظاهرة في الصورة">
            {quarters.map(({ name, all }) => (
              <div key={name}>
                <span dir="rtl">{name}</span>
                {all.map((n) => (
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
            <div className="v-acts v-foot">
              <Button
                variant="primary"
                disabled={!fresh && same}
                onClick={() => {
                  onSave({ ...now, teeth });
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
