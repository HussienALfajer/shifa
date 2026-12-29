// Which teeth a photo shows (slice B-01-07; spec B-01b criterion 4; design/screens/dental-chart): the four
// quarters of the mouth, as the dentist sees them. One file with several numbers, never a copy.
import { archOf, stands, type Teeth } from '@shifa/dental-chart';
import { ToggleChip } from '@shifa/ui';
import { useState } from 'react';
import { useDentalText } from '../teeth/text.ts';

const sorted = (teeth: readonly number[]) => teeth.toSorted((a, b) => a - b);

export function TeethPicker({
  teeth,
  picked,
  disabled = false,
  onPick,
}: {
  teeth: Teeth;
  picked: readonly number[];
  disabled?: boolean;
  onPick: (picked: number[]) => void;
}) {
  const text = useDentalText();
  // Tagged as a tooth that is not there any more: it can still be taken off, and put back.
  const [others] = useState(() => picked.filter((n) => !stands(teeth, n)));
  const quarters = [true, false].flatMap((upper) => {
    const all = archOf(teeth, upper);
    const half = all.length / 2;
    const jaw = upper ? 'upper' : 'lower';
    return [
      { name: text('photoQuarter', { jaw, side: 'right' }), all: all.slice(0, half) },
      { name: text('photoQuarter', { jaw, side: 'left' }), all: all.slice(half) },
    ];
  });
  if (others.length > 0) quarters.push({ name: text('photoOther'), all: sorted(others) });
  return (
    <div className="flex flex-col gap-2">
      <fieldset
        dir="ltr"
        aria-label={text('photoTeeth')}
        className="m-0 flex min-w-0 flex-col gap-2 border-0 p-0"
      >
        {quarters.map(({ name, all }) => (
          <div key={name} role="group" aria-label={name} className="grid grid-cols-8 gap-1">
            <span
              aria-hidden="true"
              dir="rtl"
              className="col-span-full text-center text-200 leading-body text-text-muted"
            >
              {name}
            </span>
            {all.map((n) => (
              <ToggleChip
                key={n}
                pressed={picked.includes(n)}
                disabled={disabled}
                className="w-full min-w-0 justify-center px-0"
                onClick={() => {
                  onPick(
                    sorted(picked.includes(n) ? picked.filter((x) => x !== n) : [...picked, n]),
                  );
                }}
              >
                {n}
              </ToggleChip>
            ))}
          </div>
        ))}
      </fieldset>
      <p role="status" className="m-0 text-caption leading-body text-text-muted">
        {picked.length === 0
          ? text('photoNoTooth')
          : text('photoPicked', { numbers: picked.join('، ') })}
      </p>
    </div>
  );
}
