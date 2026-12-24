// «لديك تغييرات لم تُحفظ» at the foot of «هوية العيادة والطباعة» and «طباعتي» (slice A-08-08): over what
// was typed, with why a save did not go through, so it is seen wherever the page is scrolled to.
import { Button } from '@shifa/ui';
import type { ReactNode } from 'react';
import { usePrintingText } from './text.ts';

export function SaveBar({
  busy,
  blocked,
  notice,
  fix = null,
  onDiscard,
  onSave,
}: {
  /** What stops the save, when it is not in sight. */
  fix?: string | null;
  busy: boolean;
  /** Offline, read only, or something typed cannot be saved. */
  blocked: boolean;
  notice: ReactNode;
  onDiscard: () => void;
  onSave: () => void;
}) {
  const text = usePrintingText();
  return (
    <section
      aria-label={text('saveRegion')}
      data-testid="save-bar"
      className="sticky bottom-0 z-1 -mx-4 flex flex-wrap items-center gap-3 border-t border-border-default bg-bg-surface px-4 py-3 md:mx-0 md:rounded-surface md:border"
    >
      {notice !== null && <div className="basis-full">{notice}</div>}
      <span role="status" className="min-w-0 basis-full text-data leading-body sm:flex-1">
        {fix ?? text('dirty')}
      </span>
      <Button variant="secondary" disabled={busy} onClick={onDiscard}>
        {text('discard')}
      </Button>
      <Button
        variant="primary"
        startIcon="check"
        loading={busy}
        disabled={blocked}
        onClick={onSave}
      >
        {text('save')}
      </Button>
    </section>
  );
}
