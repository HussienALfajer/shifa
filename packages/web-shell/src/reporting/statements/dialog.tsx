// The frame of the statements' dialogs (slice A-12-06; drawing `A12Statements`): approving, paying
// and reversing each ask once and say what went wrong inside. While a request is on its way the
// dialog stays: closing it would hide whether the money was written.
import type { StatementsKey } from '@shifa/i18n';
import { Button, Callout, Dialog, DialogActions, DialogContent } from '@shifa/ui';
import { type ReactNode, useRef, useState } from 'react';
import type { BillingFailure } from '../../billing/errors.ts';
import { useReportingText } from '../text.ts';
import { useStatementsText } from './words.ts';

export function StatementDialog({
  title,
  description,
  busy,
  go,
  ready,
  onGo,
  onClose,
  children,
}: {
  title: string;
  description: string;
  busy: boolean;
  go: string;
  ready: boolean;
  onGo: () => Promise<void>;
  onClose: () => void;
  children: ReactNode;
}) {
  const say = useReportingText();
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
    >
      <DialogContent
        title={title}
        description={description}
        closeLabel={say('close')}
        className="w-(--shifa-size-command)"
      >
        <div className="flex flex-col gap-4">
          {children}
          <DialogActions>
            <Button variant="ghost" disabled={busy} onClick={onClose}>
              {say('cancel')}
            </Button>
            <Button variant="primary" loading={busy} disabled={!ready} onClick={onGo}>
              {go}
            </Button>
          </DialogActions>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** «الحصة 1,027.44 دولار»: the figure the dialog is about. */
export function MainFigure({ label, value }: { label: string; value: string }) {
  return (
    <p className="m-0 flex flex-wrap items-baseline justify-between gap-3 rounded-control border border-border-default p-4">
      <span className="text-data leading-body">{label}</span>
      <strong className="text-heading-sm leading-heading tabular-nums">{value}</strong>
    </p>
  );
}

/** What went wrong, when the dialog has no better place for it. */
export function Refused({
  failure,
  words = {},
}: {
  failure: BillingFailure;
  words?: Readonly<Record<string, StatementsKey>>;
}) {
  const text = useStatementsText();
  if (failure.kind === 'offline')
    return (
      <Callout tone="danger" icon="wifi-slash" data-kind="offline">
        {text('failOffline')}
      </Callout>
    );
  const word =
    words[failure.reason ?? failure.code] ??
    (failure.status === 403 ? 'failForbidden' : 'failOther');
  return (
    <Callout tone="danger" data-kind={failure.code}>
      {text(word)}
    </Callout>
  );
}

/**
 * The command's id: the same words keep it, so a second press after a lost answer is the same
 * command and the money moves once; other words are another.
 */
export function useCommandId(): (words: unknown) => string {
  const sent = useRef<{ words: string; id: string } | null>(null);
  return (words) => {
    const said = JSON.stringify(words);
    if (sent.current?.words !== said) sent.current = { words: said, id: crypto.randomUUID() };
    return sent.current.id;
  };
}

/** Runs one request at a time: a second press while it runs does nothing. */
export function useOnce(): { busy: boolean; once: (run: () => Promise<void>) => Promise<void> } {
  const running = useRef(false);
  const [busy, setBusy] = useState(false);
  return {
    busy,
    once: async (run) => {
      if (running.current) return;
      running.current = true;
      setBusy(true);
      try {
        await run();
      } finally {
        running.current = false;
        setBusy(false);
      }
    },
  };
}
