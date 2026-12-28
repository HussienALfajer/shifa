// «المخطط في تاريخ»: one of the days on which something was recorded, or any other day.
import { Button, DatePicker, Dialog, DialogContent } from '@shifa/ui';
import { useState } from 'react';
import { TODAY } from './mouth.ts';

export function DayDialog({
  days,
  onDay,
  onClose,
}: {
  days: readonly string[];
  onDay: (d: string) => void;
  onClose: () => void;
}) {
  const [own, setOwn] = useState<string | null>(null);
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        title="المخطط في تاريخ سابق"
        description="ترى الفم كما كان مسجّلًا في نهاية ذلك اليوم، للقراءة فقط."
        closeLabel="إغلاق"
      >
        <div className="v-form">
          <fieldset className="v-choices" aria-label="أيام سُجّل فيها شيء">
            <legend>أيام سُجّل فيها شيء على الأسنان</legend>
            {days
              .filter((d) => d !== TODAY)
              .map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => {
                    onDay(d);
                  }}
                >
                  {d}
                </button>
              ))}
          </fieldset>
          <DatePicker
            label="أو يوم آخر"
            value={own}
            onValueChange={setOwn}
            max="2026-12-28"
            maxMessage="اختر يومًا مضى"
          />
          <div className="v-acts">
            <Button
              variant="primary"
              disabled={own === null || own > '2026-12-28'}
              onClick={() => {
                if (own) onDay(own.split('-').toReversed().join('/'));
              }}
            >
              اعرض ذلك اليوم
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
