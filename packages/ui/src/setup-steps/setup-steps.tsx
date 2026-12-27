// Setup steps «خطوات التجهيز» (A-13-03), as the owner approved the sheet on 2026-12-26 ("Shifa Screens ·
// Clinic web", page "Proposals", A13SheetComponents): what a new clinic still lacks. The steps done are
// one line; each step left keeps its number and opens the page that does it. It folds to its head. The
// steps are worked out by the server: nothing here is ticked by hand.
import { type ReactNode, useId } from 'react';
import { Button } from '../button/button.tsx';
import { Icon } from '../icons/icon.tsx';
import { cn } from '../lib/cn.ts';
import { OpenRow, type Opens } from '../waiting-list/open-row.tsx';
import { WAITING_FRAME } from '../waiting-list/waiting-list.tsx';

export interface SetupStep extends Opens {
  key: string;
  /** Its place among all the steps, done ones too; ready to read. */
  number: string;
  title: string;
  detail?: string | undefined;
}

export interface SetupStepsProps {
  /** «تجهيز العيادة». */
  title: string;
  /** «اكتمل 3 من 5». */
  summary: string;
  /** The steps left. */
  steps: readonly SetupStep[];
  /** The steps done, in one line («تمّ: الطبيب، وأوقات عمله»). */
  done?: ReactNode;
  folded: boolean;
  onFoldedChange: (folded: boolean) => void;
  foldLabel?: string | undefined;
  unfoldLabel?: string | undefined;
  headingLevel?: 2 | 3 | undefined;
  className?: string | undefined;
}

const LINE = 'border-t border-border-default';

export function SetupSteps({
  title,
  summary,
  steps,
  done,
  folded,
  onFoldedChange,
  foldLabel = 'أخفِ الخطوات',
  unfoldLabel = 'أظهر الخطوات',
  headingLevel = 2,
  className,
}: SetupStepsProps) {
  const id = useId();
  const Heading = headingLevel === 2 ? 'h2' : 'h3';
  return (
    <section
      aria-labelledby={`${id}t`}
      data-slot="setup-steps"
      className={cn(WAITING_FRAME, className)}
    >
      <div className="flex items-center gap-3 px-4 py-3">
        <div className="flex min-w-0 flex-1 flex-col">
          <Heading id={`${id}t`} className="m-0 text-body leading-heading font-semibold">
            {title}
          </Heading>
          <span className="text-caption leading-body text-text-muted tabular-nums">{summary}</span>
        </div>
        <Button
          variant="ghost"
          size="sm"
          className="shrink-0 max-lg:min-h-(--shifa-button-height)"
          aria-expanded={!folded}
          aria-controls={`${id}s`}
          onClick={() => {
            onFoldedChange(!folded);
          }}
        >
          {folded ? unfoldLabel : foldLabel}
        </Button>
      </div>
      <div id={`${id}s`} hidden={folded}>
        {done !== undefined && (
          <div
            className={cn(
              LINE,
              'flex min-h-(--shifa-size-control-lg) items-center gap-3 px-4 py-1 text-body leading-body text-text-muted',
            )}
          >
            <span className="inline-flex text-status-success-fg">
              <Icon name="check-circle" size="md" />
            </span>
            <span className="min-w-0">{done}</span>
          </div>
        )}
        <ul className="m-0 list-none p-0">
          {steps.map(({ key, number, title: name, detail, ...opens }) => (
            <li key={key} className={LINE}>
              <OpenRow {...opens}>
                <span className="inline-flex size-(--shifa-size-icon-md) shrink-0 items-center justify-center rounded-pill border border-border-strong text-caption leading-none tabular-nums">
                  {number}
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="font-medium">{name}</span>
                  {detail !== undefined && (
                    <span className="text-caption leading-body text-text-muted">{detail}</span>
                  )}
                </span>
                <Icon name="caret-forward" size="sm" />
              </OpenRow>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
