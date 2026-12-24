// «حسب» or «أظهر» (slice A-12-05; drawing `A12Report`; spec A-12 criteria 14, 57): how a report is
// grouped, or which installments it lists; the attendance also by weekday and by how far ahead it was
// booked, which the same answer holds already.
import { ToggleChip } from '@shifa/ui';
import { type Filters, GROUPS, groupOf } from '../filters.ts';
import { GROUP_WORD, type ReportKey, useReportingText } from '../text.ts';

export type By = 'weekday' | 'lead';

export function Ways({
  reportKey,
  filters,
  change,
  extra,
  onExtra,
  disabled,
}: {
  reportKey: ReportKey;
  filters: Filters;
  change: (part: Partial<Filters>) => void;
  extra: By | null;
  onExtra: (by: By | null) => void;
  disabled: boolean;
}) {
  const text = useReportingText();
  const calls = reportKey === 'installments';
  const by = groupOf(reportKey, filters);
  const chips = calls
    ? (['overdue', 'due'] as const).map((basis) => ({
        key: basis,
        label: text(basis === 'due' ? 'basisDue' : 'basisOverdue'),
        pressed: filters.basis === basis,
        pick: () => {
          change({ basis });
        },
      }))
    : GROUPS[reportKey].map((group) => ({
        key: group,
        label: text(GROUP_WORD[group]),
        pressed: extra === null && by === group,
        pick: () => {
          onExtra(null);
          change({ groupBy: { ...filters.groupBy, [reportKey]: group } });
        },
      }));
  const more =
    reportKey === 'appointments'
      ? (['weekday', 'lead'] as const).map((way) => ({
          key: way,
          label: text(way === 'weekday' ? 'byWeekday' : 'byLeadTime'),
          pressed: extra === way,
          pick: () => {
            onExtra(way);
          },
        }))
      : [];
  if (chips.length === 0) return null;
  const name = text(calls ? 'show' : 'by');
  return (
    <div role="group" aria-label={name} className="flex flex-wrap items-center gap-2">
      <span aria-hidden="true" className="text-caption leading-body text-text-muted">
        {name}
      </span>
      {[...chips, ...more].map((chip) => (
        <ToggleChip key={chip.key} pressed={chip.pressed} disabled={disabled} onClick={chip.pick}>
          {chip.label}
        </ToggleChip>
      ))}
    </div>
  );
}
