// The keys of the teeth (slice B-01-05; spec B-01a criterion 16): a tooth by its number, undo, and
// Escape. Those of the items are the picker's own.
import { digitOf, useTyped } from '@shifa/mouth';
import { useEffect, useEffectEvent } from 'react';

const inField = (target: EventTarget | null) =>
  document.querySelector('[role$="dialog"][aria-modal="true"], dialog:modal') !== null ||
  (target instanceof HTMLElement &&
    (target.isContentEditable ||
      target.closest('input, textarea, select, [role$="dialog"]') !== null));

/** What was typed so far of a number. */
export function useKeys({
  active,
  onTooth,
  onEscape,
  onUndo,
}: {
  active: boolean;
  onTooth: (number: number) => void;
  onEscape: () => void;
  /** Null: nothing is written here. */
  onUndo: (() => void) | null;
}): string {
  const [typed, type] = useTyped(onTooth);
  const onKey = useEffectEvent((event: KeyboardEvent) => {
    // A note is being written, or a question is open: the keys belong to it.
    if (event.defaultPrevented || event.repeat || inField(event.target)) return;
    if (event.key === 'Escape') {
      onEscape();
      return;
    }
    // By the key's place: an Arabic keyboard writes another letter with it.
    if ((event.ctrlKey || event.metaKey) && !event.shiftKey && event.code === 'KeyZ') {
      event.preventDefault();
      onUndo?.();
      return;
    }
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    if (digitOf(event.key) !== null) type(event.key);
  });
  useEffect(() => {
    if (!active) return undefined;
    const listen = (event: KeyboardEvent) => {
      onKey(event);
    };
    window.addEventListener('keydown', listen);
    return () => {
      window.removeEventListener('keydown', listen);
    };
  }, [active]);
  return typed;
}
