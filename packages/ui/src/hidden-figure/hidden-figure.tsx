// Hidden figure «رقم مخفي» (A-13-03), as the owner approved the sheet on 2026-12-26 ("Shifa Screens ·
// Clinic web", page "Proposals", A13SheetComponents): an amount that nobody beside the screen sees
// before «إظهار». It holds no amount of its own: the screen asks for it at the press, passes it while it
// is shown, and takes it back.
import type { ReactNode } from 'react';
import { Button } from '../button/button.tsx';
import { Icon } from '../icons/icon.tsx';
import { cn } from '../lib/cn.ts';
import { SkeletonGroup, SkeletonText } from '../skeleton/skeleton.tsx';

export type HiddenFigureState =
  | { kind: 'hidden' }
  | { kind: 'loading' }
  /** `lines`: its own currencies, what it covers, when it goes. */
  | { kind: 'shown'; value: string; lines?: readonly string[] | undefined }
  | { kind: 'failed' }
  /** Not to be had now («يحتاج إلى الإنترنت»). */
  | { kind: 'unavailable'; reason: string };

export interface HiddenFigureWords {
  hidden: string;
  show: string;
  hide: string;
  loading: string;
  failed: string;
  retry: string;
}

export interface HiddenFigureProps {
  /** «المقبوض اليوم». */
  label: string;
  state: HiddenFigureState;
  /** What it covers, beside «مخفي» («من كل الفروع»). */
  scope?: string | undefined;
  words?: Partial<HiddenFigureWords> | undefined;
  /** «إظهار», and «إعادة المحاولة» after a failure. */
  onShow: () => void;
  onHide: () => void;
  /** A quiet way on beside «إخفاء», while it is shown. */
  action?: ReactNode;
  className?: string | undefined;
}

const WORDS: HiddenFigureWords = {
  hidden: 'مخفي',
  show: 'إظهار',
  hide: 'إخفاء',
  loading: 'جارٍ تحميل المبلغ',
  failed: 'تعذّر تحميل المبلغ',
  retry: 'إعادة المحاولة',
};

const SMALL = 'text-caption leading-body text-text-muted tabular-nums';

export function HiddenFigure({
  label,
  state,
  scope,
  words,
  onShow,
  onHide,
  action,
  className,
}: HiddenFigureProps) {
  const say = { ...WORDS, ...words };
  const { kind } = state;
  const shown = kind === 'shown';
  const oneLine = kind === 'hidden' || kind === 'unavailable';
  // One button in every state, so the focus stays on it from «إظهار» to «إخفاء».
  const press = shown ? say.hide : kind === 'failed' ? say.retry : say.show;
  return (
    <div
      data-slot="hidden-figure"
      data-state={kind}
      className={cn(
        'flex items-center gap-x-4 gap-y-2 rounded-surface border border-border-default bg-bg-surface px-4 py-2 font-ui text-text-default',
        shown && 'max-md:flex-wrap',
        className,
      )}
    >
      <div
        aria-live="polite"
        className={cn(
          'flex min-w-0 flex-1',
          oneLine ? 'flex-wrap items-baseline gap-x-3 gap-y-1' : 'flex-col gap-1',
          shown && 'max-md:basis-full',
        )}
      >
        <span className="text-data leading-body text-text-muted">{label}</span>
        {kind === 'hidden' && (
          <>
            <span className="text-body leading-body font-medium">{say.hidden}</span>
            {scope !== undefined && <span className={SMALL}>{scope}</span>}
          </>
        )}
        {kind === 'unavailable' && <span className={SMALL}>{state.reason}</span>}
        {kind === 'loading' && (
          <SkeletonGroup label={say.loading}>
            <SkeletonText lines={2} />
          </SkeletonGroup>
        )}
        {shown && (
          <>
            <span
              data-slot="hidden-figure-value"
              className="text-600 leading-heading font-semibold wrap-anywhere tabular-nums"
            >
              {state.value}
            </span>
            {state.lines?.map((line) => (
              <span key={line} className={SMALL}>
                {line}
              </span>
            ))}
          </>
        )}
        {kind === 'failed' && (
          <span className="inline-flex items-center gap-2 text-data leading-body text-status-danger-fg">
            <Icon name="warning" size="sm" />
            {say.failed}
          </span>
        )}
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-2">
        {shown && action}
        <Button
          variant="secondary"
          size="sm"
          className="max-lg:min-h-(--shifa-button-height)"
          // Loading, not disabled: a disabled button would let the focus go.
          loading={kind === 'loading'}
          disabled={kind === 'unavailable'}
          aria-label={`${press}: ${label}`}
          onClick={shown ? onHide : onShow}
        >
          {press}
        </Button>
      </div>
    </div>
  );
}
