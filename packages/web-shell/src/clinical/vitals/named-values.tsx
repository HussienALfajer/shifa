// The values of a set with their names, in one wrapping line (slice A-07-16): of a set that waits on
// the device, where «88 /min» alone could be read as another reading.
import { useClinicalText } from '../text.ts';
import { UNIT, VITAL_WORD, type VitalValues } from './model.ts';

const REST = ['temperature', 'pulse', 'spo2', 'weight', 'height'] as const;

export function NamedValues({ values }: { values: VitalValues }) {
  const text = useClinicalText();
  const { systolic, diastolic } = values;
  const parts = [
    ...(systolic === null && diastolic === null
      ? []
      : [[text('vitalPressure'), `${systolic ?? '—'}/${diastolic ?? '—'} ${UNIT.systolic}`]]),
    ...REST.flatMap((vital) => {
      const value = values[vital];
      return value === null ? [] : [[text(VITAL_WORD[vital]), `${value} ${UNIT[vital]}`]];
    }),
  ];
  return (
    <span className="flex flex-wrap gap-x-4 gap-y-1 text-data leading-body tabular-nums">
      {parts.map(([name, value]) => (
        <span key={name}>
          <span className="text-text-muted">{name}</span> <bdi dir="ltr">{value}</bdi>
        </span>
      ))}
    </span>
  );
}
