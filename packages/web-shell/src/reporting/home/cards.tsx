// The home's cards and its strip of what needs attention (slice A-12-05; drawing `A12Home`; spec
// A-12 criteria 43, 44, 55): each card is one report the reader may open with the server's own main
// figure, each chip a list worth a look now. All of them are links.
import type { Schemas } from '@shifa/api-client-ts';
import type { ReportingKey } from '@shifa/i18n';
import { Icon, type IconName } from '@shifa/ui';
import { Link } from '@tanstack/react-router';
import { useId } from 'react';
import { useSignedIn } from '../../account/data.ts';
import { billingAccess } from '../../billing/data.ts';
import { addDays } from '../../scheduling/format.ts';
import type { ReportsHome } from '../data.ts';
import type { Filters } from '../filters.ts';
import { cellText, changeOf, countText, wasText } from '../format.ts';
import { useWords } from '../frame.tsx';
import { useStatementsText } from '../statements/words.ts';
import { labelOf, REPORT_WORDS, type ReportKey, useReportingText } from '../text.ts';

type Card = Schemas['ReportCard'];
type Attention = Schemas['ReportAttention'];

const SECTIONS: readonly { title: ReportingKey; keys: readonly ReportKey[] }[] = [
  {
    title: 'sectionMoney',
    keys: ['revenue', 'receivables', 'installments', 'expenses', 'rounding', 'sessions'],
  },
  { title: 'sectionActivity', keys: ['appointments', 'new_patients', 'follow_ups'] },
];

const FOCUS =
  'outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-focus';

const CARD = `flex min-w-0 flex-col gap-1 rounded-surface border border-border-default bg-bg-surface p-4 text-text-default no-underline transition-colors duration-(--shifa-motion-duration-fast) motion-reduce:transition-none hover:border-border-strong hover:bg-selection-subtle ${FOCUS}`;
const CHIP = `flex min-h-(--shifa-size-control-md) items-center gap-2 rounded-control border border-status-warning-border bg-status-warning-bg px-3 text-data leading-body text-status-warning-fg no-underline hover:underline max-md:min-h-(--shifa-size-control-lg) ${FOCUS}`;

function ReportCardLink({ card: { key, figure } }: { card: Card }) {
  const words = useWords();
  const { text } = words;
  const change = figure ? changeOf(text, figure) : undefined;
  const now =
    key === 'receivables' ? 'cardNow' : key === 'installments' ? ('cardOverdue' as const) : null;
  const caption =
    figure === null
      ? text(key === 'receivables' || key === 'installments' ? 'cardNoTotal' : 'cardOpen')
      : now === null
        ? [labelOf(text, figure.key), change?.text, ...wasText(words, figure)]
            .filter((part) => part !== undefined)
            .join(' · ')
        : text(now);
  return (
    <Link to="/reports/$key" params={{ key }} data-testid={`report-card-${key}`} className={CARD}>
      <span className="flex items-center justify-between gap-3">
        <span className="text-body leading-heading font-medium">
          {text(REPORT_WORDS[key].title)}
        </span>
        <Icon name="caret-forward" />
      </span>
      {figure !== null && (
        <span className="text-heading-sm leading-heading font-bold wrap-break-word tabular-nums">
          {cellText(words, figure.value)}
        </span>
      )}
      <span className="text-caption leading-body text-text-muted tabular-nums">{caption}</span>
    </Link>
  );
}

/**
 * «كشوف الأطباء» and «كشفي» (A-12-06): how many wait for approval, which the home says without
 * working out a share.
 */
export function StatementCards({ waiting, mine }: { waiting: number | null; mine: boolean }) {
  const text = useStatementsText();
  const title = useId();
  if (waiting === null && !mine) return null;
  const card = (to: '/reports/statements' | '/reports/mine', name: string, caption: string) => (
    <Link to={to} className={CARD}>
      <span className="flex items-center justify-between gap-3">
        <span className="text-body leading-heading font-medium">{name}</span>
        <Icon name="caret-forward" />
      </span>
      <span className="text-caption leading-body text-text-muted tabular-nums">{caption}</span>
    </Link>
  );
  return (
    <section aria-labelledby={title} className="flex flex-col gap-3">
      <h2 id={title} className="m-0 text-body leading-heading font-medium text-text-muted">
        {text('sectionDoctors')}
      </h2>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {waiting !== null &&
          card(
            '/reports/statements',
            text('title'),
            waiting === 0
              ? text('cardNone')
              : text('attention', { count: waiting, n: countText(waiting) }),
          )}
        {mine && card('/reports/mine', text('mineTitle'), text('mineCard'))}
      </div>
    </section>
  );
}

/** What each report's item asks to look at. */
const ATTENTION: Partial<Record<Attention['key'], { word: ReportingKey; icon: IconName }>> = {
  overdue: { word: 'attentionOverdue', icon: 'phone' },
  session_difference: { word: 'attentionSessions', icon: 'banknote' },
  unbooked: { word: 'attentionUnbooked', icon: 'calendar' },
};

/**
 * The strip counts what waits now in the whole clinic, whatever the reports last showed: its report
 * opens over the same days. Unbooked follow-ups are counted from 14 days back to 3 ahead (the
 * server's home); drawers of any day, so the last month of them is shown to who does not approve them.
 */
function countedOver(key: Attention['key'], today: string): Partial<Filters> {
  if (key === 'overdue') return { basis: 'overdue' };
  const [back, ahead] = key === 'unbooked' ? [14, 3] : [30, 0];
  return { period: 'custom', from: addDays(today, -back), to: addDays(today, ahead) };
}

export function AttentionStrip({
  items,
  today,
  change,
}: {
  items: readonly Attention[];
  today: string;
  change: (part: Partial<Filters>) => void;
}) {
  const text = useReportingText();
  const statements = useStatementsText();
  const title = useId();
  const access = billingAccess(useSignedIn());
  const approves = access.view && access.approve;
  const shown = items.flatMap((item) => {
    const look = ATTENTION[item.key];
    return look && item.report !== null && item.count > 0
      ? [{ ...look, ...item, report: item.report }]
      : [];
  });
  // The statements have a page of their own, not a report.
  const waiting = items.find((item) => item.key === 'unapproved')?.count ?? 0;
  if (shown.length === 0 && waiting === 0) return null;
  return (
    <section aria-labelledby={title} className="flex flex-col gap-3">
      <h2 id={title} className="m-0 text-body leading-heading font-medium text-text-muted">
        {text('attentionTitle')}
      </h2>
      <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
        {waiting > 0 && (
          <li className="max-md:w-full">
            <Link to="/reports/statements" search={{ view: 'waiting' }} className={CHIP}>
              <Icon name="file-text" />
              {statements('attention', { count: waiting, n: countText(waiting) })}
            </Link>
          </li>
        )}
        {shown.map(({ key, word, icon, count, report }) => (
          <li key={key} className="max-md:w-full">
            {/* Who approves them goes to the drawers that wait, of every branch (A-13-03). */}
            {key === 'session_difference' && approves ? (
              <Link
                to="/billing/sessions"
                search={{ view: 'waiting', branches: 'all' }}
                className={CHIP}
              >
                <Icon name={icon} />
                {text(word, { count, n: countText(count) })}
              </Link>
            ) : (
              <Link
                to="/reports/$key"
                params={{ key: report }}
                onClick={() => {
                  change({ branchId: null, memberId: null, ...countedOver(key, today) });
                }}
                className={CHIP}
              >
                <Icon name={icon} />
                {text(word, { count, n: countText(count) })}
              </Link>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function CardSections({ cards }: { cards: ReportsHome['cards'] }) {
  const text = useReportingText();
  const id = useId();
  return SECTIONS.map(({ title, keys }) => {
    const mine = keys.flatMap((key) => cards.filter((c) => c.key === key));
    if (mine.length === 0) return null;
    return (
      <section key={title} aria-labelledby={`${id}${title}`} className="flex flex-col gap-3">
        <h2
          id={`${id}${title}`}
          className="m-0 text-body leading-heading font-medium text-text-muted"
        >
          {text(title)}
        </h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {mine.map((card) => (
            <ReportCardLink key={card.key} card={card} />
          ))}
        </div>
      </section>
    );
  });
}
