// A patient's alert chips (spec A-07 criteria 15, 33): the same list on a visit's header (slice
// A-07-11) and under a chart's (A-07-13), from the API's chips.
import type { Schemas } from '@shifa/api-client-ts';
import { AlertChipList } from '@shifa/ui';
import { fullDate } from '../appointments/time.ts';
import { useClinicalText } from './text.ts';

export type Alert = Schemas['AlertChip'];

const idOf = (a: Alert) => `${a.kind}:${a.historyItemId ?? ''}`;

export function AlertChips({
  alerts,
  onSelect,
  compact = false,
}: {
  alerts: readonly Alert[];
  /** Short, for one line on a phone. */
  compact?: boolean;
  /** Makes each chip a button that leads to what it stands for. */
  onSelect?: ((alert: Alert) => void) | undefined;
}) {
  const text = useClinicalText();
  return (
    <AlertChipList
      aria-label={text('alerts')}
      compact={compact}
      alerts={alerts.map((a) => ({
        id: idOf(a),
        kind: a.kind,
        severity: a.severity,
        // Nothing is recorded, so nothing waits to be confirmed: what the patient said is told instead.
        source: a.kind === 'allergy_not_recorded' ? 'clinic' : (a.source ?? 'clinic'),
        ...(a.label === null ? {} : { label: a.label }),
        ...(a.kind === 'allergy_not_recorded' && a.source === 'self_reported'
          ? { detail: text('patientSaidNone') }
          : {}),
        ...(a.detail === null
          ? {}
          : {
              detail:
                a.kind === 'pregnancy'
                  ? text('expectedDate', { date: fullDate(a.detail) })
                  : a.detail,
            }),
      }))}
      {...(onSelect === undefined
        ? {}
        : {
            onSelect: (id: string) => {
              const chosen = alerts.find((a) => idOf(a) === id);
              if (chosen) onSelect(chosen);
            },
          })}
    />
  );
}
