// The paper beside the settings (slice A-08-08; `A08Branding`; spec A-08 criteria 29, 32, 52;
// improvements 14, 15): what is on the screen, saved or not, as the printer gives it, in black too,
// and a test print of exactly that.
import type { PrintingKey } from '@shifa/i18n';
import { Button, Receipt } from '@shifa/ui';
import { useEffect, useState } from 'react';
import type { PrintDoc } from '../../billing/print/print-docs.ts';
import { printDoc } from '../../billing/print/use-print.tsx';
import { printHtml } from '../../print/document-page.ts';
import { HtmlPreview } from '../documents/paper.tsx';
import { usePrintingText } from './text.ts';

const SETTLE_MS = 250;

/** The value once it has rested: each letter typed does not lay the paper out again. */
export function useSettled<T>(value: T): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => {
      setSettled(value);
    }, SETTLE_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [value]);
  return settled;
}

export type Shown =
  /** `named`: the same page with the spaces left empty named, for the screen alone. */
  | { kind: 'paper' | 'measure'; html: string; named?: string | undefined; size: 'a5' | 'a4' }
  | { kind: 'receipt'; doc: PrintDoc };

export function SamplePanel({
  shown,
  dirty,
  locked,
}: {
  shown: Shown;
  dirty: boolean;
  locked: boolean;
}) {
  const text = usePrintingText();
  const [blackWhite, setBlackWhite] = useState(false);
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<PrintingKey | null>(null);
  const onScreen = shown.kind === 'receipt' ? null : (shown.named ?? shown.html);
  const html = useSettled(onScreen);
  const caption = text(shown.kind === 'measure' ? 'measureSheet' : 'sample');
  const print = async () => {
    setBusy(true);
    setSaid(null);
    try {
      await (shown.kind === 'receipt' ? printDoc(shown.doc) : printHtml(shown.html));
      setSaid(dirty && shown.kind !== 'measure' ? 'testedUnsaved' : 'tested');
    } catch {
      setSaid('testFailed');
    } finally {
      setBusy(false);
    }
  };
  return (
    <section
      aria-label={text('sampleLabel')}
      data-testid="sample"
      className="flex min-w-0 flex-col items-center gap-2 rounded-surface bg-bg-surface-raised pb-4"
    >
      {shown.kind === 'receipt' ? (
        <div className="flex max-w-full flex-col items-center gap-2 p-4">
          <span className="text-caption leading-heading text-text-muted">{caption}</span>
          <div className="max-w-full overflow-x-auto">
            <Receipt {...shown.doc} />
          </div>
        </div>
      ) : (
        <HtmlPreview
          html={html ?? onScreen}
          size={shown.size}
          label={caption}
          caption={caption}
          blackWhite={blackWhite}
          wide={shown.size === 'a4'}
        />
      )}
      <div className="flex flex-wrap items-center justify-center gap-2 px-4">
        {shown.kind !== 'receipt' && (
          <Button
            variant="ghost"
            startIcon="eye"
            onClick={() => {
              setBlackWhite((on) => !on);
            }}
          >
            {text(blackWhite ? 'colours' : 'blackWhite')}
          </Button>
        )}
        <Button
          variant="secondary"
          startIcon="printer"
          loading={busy}
          disabled={locked}
          onClick={() => void print()}
        >
          {text(shown.kind === 'measure' ? 'measurePrint' : 'testPrint')}
        </Button>
      </div>
      {said !== null && (
        <span
          role={said === 'testFailed' ? 'alert' : 'status'}
          className="px-4 text-center text-caption leading-body text-text-muted"
        >
          {text(said)}
        </span>
      )}
    </section>
  );
}
