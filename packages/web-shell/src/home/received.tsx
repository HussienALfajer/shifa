// «المقبوض اليوم» (slice A-13-03; spec A-13 criteria 13 to 16; screen contract row "Amount"): asked for
// at the press and at no other time, held here only and dropped at «إخفاء», when the page is left or
// drawn for another branch, when the tab is hidden, when the idle warning comes, and after two minutes.
import { cn, HiddenFigure, type HiddenFigureState } from '@shifa/ui';
import { useCallback, useEffect, useRef, useState } from 'react';
import { buttonLinkClass } from '../admin/button-link.tsx';
import { useBillingText } from '../billing/text.ts';
import { useShell } from '../providers.tsx';
import { type Figure, moneyText } from '../reporting/format.ts';
import { useIdleView } from '../use-idle.tsx';
import { useHomeText } from './words.ts';

const SHOWN_MS = 2 * 60_000;

type Seen = { kind: 'hidden' | 'loading' | 'failed' } | { kind: 'shown'; figure: Figure };

export function Received({
  branchId,
  scope,
  offline,
  onReport,
}: {
  /** Null: every branch. */
  branchId: string | null;
  scope: string;
  offline: boolean;
  /** Null where the report does not open. */
  onReport: (() => void) | null;
}) {
  const text = useHomeText();
  const money = useBillingText();
  const { shell } = useShell();
  const [seen, setSeen] = useState<Seen>({ kind: 'hidden' });
  const asked = useRef<AbortController | null>(null);
  const idle = useIdleView().state.kind !== 'active';

  const hide = useCallback(() => {
    asked.current?.abort();
    asked.current = null;
    setSeen({ kind: 'hidden' });
  }, []);

  useEffect(() => {
    if (idle || offline) hide();
  }, [idle, offline, hide]);
  useEffect(() => {
    const onHidden = () => {
      if (document.visibilityState === 'hidden') hide();
    };
    document.addEventListener('visibilitychange', onHidden);
    return () => {
      document.removeEventListener('visibilitychange', onHidden);
      asked.current?.abort();
    };
  }, [hide]);
  const shown = seen.kind === 'shown';
  useEffect(() => {
    if (!shown) return undefined;
    const timer = setTimeout(hide, SHOWN_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [shown, hide]);

  const show = () => {
    asked.current?.abort();
    const ask = new AbortController();
    asked.current = ask;
    setSeen({ kind: 'loading' });
    const settle = (next: Seen) => {
      // Hidden or asked again since: this answer is nobody's.
      if (asked.current === ask) setSeen(next);
    };
    shell.api
      .GET('/reports/{key}', {
        params: {
          path: { key: 'revenue' },
          query: { period: 'today', ...(branchId === null ? {} : { branchIds: branchId }) },
        },
        signal: ask.signal,
      })
      .then(({ data }) => {
        const figure = data?.figures.find((f) => f.key === 'received');
        settle(figure?.value.money ? { kind: 'shown', figure } : { kind: 'failed' });
      })
      .catch(() => {
        settle({ kind: 'failed' });
      });
  };

  let state: HiddenFigureState;
  if (offline) state = { kind: 'unavailable', reason: text('receivedOffline') };
  else if (seen.kind !== 'shown') state = seen;
  else {
    const { value, own } = seen.figure;
    state = {
      kind: 'shown',
      value: value.money ? moneyText({ money }, value.money) : '',
      lines: [
        // One currency, the clinic's own, says nothing more than the total.
        ...(own.some((m) => m.currency !== value.money?.currency)
          ? [own.map((m) => moneyText({ money }, m)).join(' · ')]
          : []),
        text('receivedGoes', { scope }),
      ],
    };
  }
  return (
    <HiddenFigure
      label={text('received')}
      state={state}
      scope={scope}
      onShow={show}
      onHide={hide}
      action={
        onReport !== null && (
          <a
            href="/reports/revenue"
            className={cn(
              buttonLinkClass('ghost'),
              'min-h-(--shifa-size-control-sm) max-lg:min-h-(--shifa-button-height)',
            )}
            onClick={(event) => {
              event.preventDefault();
              onReport();
            }}
          >
            {text('openReport')}
          </a>
        )
      }
    />
  );
}
