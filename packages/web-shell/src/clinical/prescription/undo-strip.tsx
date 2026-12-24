// What was just done to the prescription, and the way back (slice A-08-06; `A08Prescription` state
// `copied`): it stays until the next change.
import { Button, Icon } from '@shifa/ui';
import { useEffect, useRef } from 'react';
import { useRxText } from './text.ts';
import type { Undo } from './use-undo.ts';

export function UndoStrip({ undo, onClose }: { undo: Undo; onClose: () => void }) {
  const text = useRxText();
  const place = useRef<HTMLDivElement>(null);
  // The button that was pressed may be gone with its line.
  useEffect(() => {
    place.current?.focus({ preventScroll: true });
  }, [undo]);
  return (
    <div
      ref={place}
      tabIndex={-1}
      data-testid="undo-strip"
      className="flex flex-wrap items-center gap-3 rounded-control border border-status-success-border bg-status-success-bg px-4 py-2 text-data leading-body outline-none"
    >
      <Icon name="check" className="text-status-success-fg" />
      <span role="status" className="min-w-0 flex-1 basis-0">
        {undo.words}
      </span>
      <span className="flex gap-1">
        {undo.back !== null && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              undo.back?.();
            }}
          >
            {text('undo')}
          </Button>
        )}
        <Button variant="ghost" size="sm" onClick={onClose}>
          {text('dismiss')}
        </Button>
      </span>
    </div>
  );
}
