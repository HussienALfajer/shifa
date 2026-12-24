// A report's filters (slice A-12-05; drawing `A12Report`; spec A-12 criteria 1, 2, 6, 13): the
// period, the branch, the doctor and the currency, each only where the report uses it, and the line
// that says what is shown, against what, as the server worked it out.
import { REPORT_LIMITS } from '@shifa/contracts';
import { Button, DatePicker, Select } from '@shifa/ui';
import { useQueryClient } from '@tanstack/react-query';
import { holds, useDoctors } from '../../patients/data.ts';
import { reportsKey } from '../data.ts';
import {
  BY_DOCTOR,
  type Filters,
  hasPeriod,
  OF_MONEY,
  openingPeriod,
  periodProblem,
} from '../filters.ts';
import { countText, dayIn, dayText, type Report, shortDay, timeIn } from '../format.ts';
import type { ReportsPlace } from '../frame.tsx';
import { type ReportingText, type ReportKey, useReportingText } from '../text.ts';
import { CurrencySelect } from './currency-select.tsx';

const ALL = 'all';
const FIELD = 'min-w-(--shifa-width-37-5) max-md:min-w-0 max-md:w-full';

/**
 * The doctors to choose from: the clinic's, for whoever may list them; for the others those named by
 * the reports already read.
 */
function useDoctorChoices({ tenantId, session }: ReportsPlace, wanted: boolean) {
  const mayList = holds(session, 'patients.manage');
  const listed = useDoctors(tenantId, wanted && mayList);
  const queryClient = useQueryClient();
  if (!wanted) return [];
  if (listed.data) return listed.data.map((d) => ({ value: d.memberId, label: d.name }));
  const seen = new Map<string, string>();
  for (const [, report] of queryClient.getQueriesData<Report>({
    queryKey: [...reportsKey(tenantId), 'one'],
  })) {
    if (report?.filters.groupBy !== 'doctor') continue;
    for (const g of report.groups) if (g.label) seen.set(g.key, g.label);
  }
  return [...seen].map(([value, label]) => ({ value, label }));
}

const PERIODS = [
  ['today', 'periodToday'],
  ['month', 'periodMonth'],
  ['last_month', 'periodLastMonth'],
  ['custom', 'periodCustom'],
] as const;

export interface FilterBarProps {
  place: ReportsPlace;
  reportKey: ReportKey;
  filters: Filters;
  change: (part: Partial<Filters>) => void;
  /** The last answer, for what only the server knows. */
  report: Report | undefined;
  /** The reader is held to their own patients: no doctor and no branch to choose. */
  held: boolean;
  today: string;
  disabled: boolean;
}

export function FilterBar(props: FilterBarProps) {
  const { place, reportKey, filters, change, report, held, today, disabled } = props;
  const text = useReportingText();
  const period = filters.period ?? openingPeriod(today);
  const problem = periodProblem(filters);
  const dated = hasPeriod(reportKey, filters);
  const byDoctor = BY_DOCTOR.has(reportKey) && !held;
  const doctors = useDoctorChoices(place, byDoctor);
  const { branchId, memberId } = filters;
  const byBranch =
    !held &&
    place.branches.length > 1 &&
    (branchId !== null || (report?.coverage.branches ?? 2) > 1);
  const changed =
    period !== openingPeriod(today) ||
    branchId !== null ||
    memberId !== null ||
    filters.currency !== null;
  return (
    <div
      role="group"
      aria-label={text('filters')}
      className="flex flex-wrap items-start gap-3 max-md:grid max-md:grid-cols-2"
    >
      {dated && (
        <Select
          className={FIELD}
          label={text('period')}
          value={period}
          disabled={disabled}
          items={PERIODS.map(([value, word]) => ({ value, label: text(word) }))}
          onValueChange={(value) => {
            const next = PERIODS.find(([p]) => p === value)?.[0];
            if (next === undefined || next === period) return;
            const from = report?.filters.from ?? null;
            const to = report?.filters.to ?? null;
            // A chosen period begins as the one on the page.
            change(next === 'custom' ? { period: next, from, to } : { period: next });
          }}
        />
      )}
      {dated && period === 'custom' && (
        <>
          <DatePicker
            className={FIELD}
            label={text('from')}
            value={filters.from}
            disabled={disabled}
            onValueChange={(from) => {
              change({ from });
            }}
          />
          <DatePicker
            className={FIELD}
            label={text('to')}
            value={filters.to}
            disabled={disabled}
            error={
              problem === 'reversed'
                ? text('periodReversed')
                : problem === 'long'
                  ? text('periodTooLong', { n: countText(REPORT_LIMITS.maxDays) })
                  : undefined
            }
            onValueChange={(to) => {
              change({ to });
            }}
          />
        </>
      )}
      {byBranch && (
        <Select
          className={FIELD}
          label={text('branch')}
          value={branchId ?? ALL}
          disabled={disabled}
          items={[
            { value: ALL, label: text('allBranches', { n: countText(place.branches.length) }) },
            ...place.branches.map((b) => ({ value: b.id, label: b.name })),
          ]}
          onValueChange={(value) => {
            change({ branchId: value === ALL ? null : value });
          }}
        />
      )}
      {byDoctor && (doctors.length > 0 || memberId !== null) && (
        <Select
          className={FIELD}
          label={text('doctor')}
          value={memberId ?? ALL}
          disabled={disabled}
          items={[
            { value: ALL, label: text('allDoctors') },
            ...doctors,
            ...(memberId !== null && !doctors.some((d) => d.value === memberId)
              ? [{ value: memberId, label: text('fileDoctors', { count: 1 }) }]
              : []),
          ]}
          onValueChange={(value) => {
            change({ memberId: value === ALL ? null : value });
          }}
        />
      )}
      {OF_MONEY.has(reportKey) && report !== undefined && report.figures.length > 0 && (
        <CurrencySelect
          place={place}
          value={filters.currency ?? report.filters.currency}
          disabled={disabled}
          onChange={(currency) => {
            change({ currency });
          }}
        />
      )}
      {changed && (
        <Button
          size="sm"
          variant="ghost"
          className="self-end max-md:col-span-2 max-md:justify-self-start"
          disabled={disabled}
          onClick={() => {
            change({
              period: null,
              from: null,
              to: null,
              branchId: null,
              memberId: null,
              currency: null,
            });
          }}
        >
          {text('resetFilters')}
        </Button>
      )}
    </div>
  );
}

const DAY_MS = 86_400_000;
const daysOf = (from: string, to: string) =>
  Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS) + 1;
const nextDay = (day: string) => new Date(Date.parse(day) + DAY_MS).toISOString().slice(0, 10);
const isWholeMonth = (from: string, to: string) =>
  from.endsWith('-01') && nextDay(to).endsWith('-01') && from.slice(0, 7) === to.slice(0, 7);

function thanText(text: ReportingText, { filters, comparedTo }: Report): string {
  if (filters.period === 'today') return text('thanYesterday');
  if (comparedTo !== null && isWholeMonth(comparedTo.from, comparedTo.to)) {
    const { from, to } = filters;
    if (from !== null && to !== null && isWholeMonth(from, to)) return text('thanMonthBefore');
  }
  if (filters.period === 'month') return text('thanSameDays');
  const count = comparedTo === null ? 0 : daysOf(comparedTo.from, comparedTo.to);
  return text('thanDaysBefore', { count, n: countText(count) });
}

/**
 * What the page shows, in the server's days: the period, or the moment of what is owed now; and how
 * much of the clinic it covers, unless the reader chose the branch.
 */
export function summaryOf(text: ReportingText, report: Report, branchChosen: boolean): string {
  const { filters, comparedTo, generatedAt, timeZone, coverage } = report;
  const { from, to } = filters;
  const covered =
    coverage.branches < coverage.ofBranches && !branchChosen
      ? ` ${text('coverage', { n: countText(coverage.branches), of: countText(coverage.ofBranches) })}`
      : '';
  if (from === null || to === null) {
    const now = {
      day: dayText(dayIn(generatedAt, timeZone)),
      time: timeIn(generatedAt, timeZone),
    };
    return text(report.key === 'installments' ? 'summaryOverdueNow' : 'summaryNow', now) + covered;
  }
  const span = { from: dayText(from), to: dayText(to) };
  if (comparedTo === null) return text('summaryPlain', span) + covered;
  return (
    text('summary', {
      ...span,
      than: thanText(text, report),
      thanFrom: shortDay(comparedTo.from),
      thanTo: shortDay(comparedTo.to),
    }) + covered
  );
}
