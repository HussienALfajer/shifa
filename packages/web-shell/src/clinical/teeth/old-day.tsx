// «المخطط في تاريخ سابق» (slice B-01-07; spec B-01b criterion 2; design/screens/dental-chart/old-day and
// old-day-choice): the choice of the day, and what is said while an old day is looked at: that it is
// only read, why it is bare, and what stood on it that was later found to be a mistake.
import { type Mouth, recordedDays, type ToothHeld, whyBare, wrongSince } from '@shifa/dental-chart';
import { Button, Callout, DatePicker, Dialog, DialogActions, DialogContent } from '@shifa/ui';
import { useState } from 'react';
import { fullDate } from '../../appointments/time.ts';
import { type DentalText, listed, placeWords } from './text.ts';

/** The calendar day before, in no time zone. */
export function dayBefore(day: string): string {
  const at = new Date(`${day}T12:00:00Z`);
  at.setUTCDate(at.getUTCDate() - 1);
  return at.toISOString().slice(0, 10);
}

export function DayDialog({
  mouth,
  today,
  text,
  onDay,
  onClose,
}: {
  /** The mouth of today. */
  mouth: Mouth;
  today: string;
  text: DentalText;
  onDay: (day: string) => void;
  onClose: () => void;
}) {
  const [own, setOwn] = useState<string | null>(null);
  const days = recordedDays(mouth).filter((d) => d < today);
  const last = dayBefore(today);
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        title={text('dayTitle')}
        description={text('dayText')}
        closeLabel={text('close')}
      >
        {days.length === 0 ? (
          <p className="m-0 text-data leading-body text-text-muted">{text('dayNone')}</p>
        ) : (
          <fieldset className="m-0 flex min-w-0 flex-wrap gap-2 border-0 p-0">
            <legend className="mb-2 p-0 text-data leading-body font-semibold">
              {text('dayDays')}
            </legend>
            {days.map((d) => (
              <Button
                key={d}
                className="rounded-pill tabular-nums"
                onClick={() => {
                  onDay(d);
                }}
              >
                {fullDate(d)}
              </Button>
            ))}
          </fieldset>
        )}
        <DatePicker
          label={text('dayOwn')}
          value={own}
          max={last}
          maxMessage={text('dayPast')}
          onValueChange={setOwn}
        />
        <DialogActions>
          <Button
            variant="primary"
            disabled={own === null || own > last}
            onClick={() => {
              if (own !== null) onDay(own);
            }}
          >
            {text('dayShow')}
          </Button>
        </DialogActions>
      </DialogContent>
    </Dialog>
  );
}

/** Above the mouth of an old day. `mouth`: of today, for what came later is known from it alone. */
export function DayNotice({ mouth, day, text }: { mouth: Mouth; day: string; text: DentalText }) {
  const why = whyBare(mouth, day);
  const first = recordedDays(mouth).at(-1);
  const bare =
    why === 'before'
      ? first === undefined
        ? text('dayBeforeAll')
        : text('dayBefore', { date: fullDate(first) })
      : why === 'nothing'
        ? text('dayNothing')
        : null;
  return (
    <Callout tone="info" data-testid="old-day" title={text('dayOnTitle', { date: fullDate(day) })}>
      {[text('dayOnText'), ...(bare === null ? [] : [bare])].join(' ')}
    </Callout>
  );
}

const placesOf = (text: DentalText, records: readonly ToothHeld[]) =>
  listed([...new Set(records.map((r) => placeWords(text, r)))]);

/** «عد إلى اليوم», always in sight: in the visit's place of signing, and on the patient's file. */
export function DayBar({
  mouth,
  day,
  text,
  onBack,
}: {
  mouth: Mouth | null;
  day: string;
  text: DentalText;
  onBack: () => void;
}) {
  const wrong = mouth === null ? [] : wrongSince(mouth, day);
  return (
    <section
      aria-label={text('dayOnTitle', { date: fullDate(day) })}
      data-testid="day-bar"
      className="sticky bottom-0 z-1 -mx-4 flex flex-wrap items-center gap-3 border-t border-border-default bg-bg-surface px-4 py-3 md:mx-0 md:rounded-surface md:border"
    >
      <Button variant="primary" size="lg" onClick={onBack}>
        {text('dayBack')}
      </Button>
      <span className="min-w-0 flex-1 basis-(--shifa-width-60) text-caption leading-body text-text-muted">
        {[
          text('dayBar', { date: fullDate(day) }),
          ...(wrong.length > 0 ? [text('dayWrong', { what: placesOf(text, wrong) })] : []),
        ].join(' ')}
      </span>
    </section>
  );
}
