// The teeth in the note (slice B-01-07; spec B-01b criteria 5, 16; design/screens/dental-chart/note): the
// button that adds what this visit recorded, the lines before they are added, and what in the note no
// longer holds.
import {
  Button,
  Callout,
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
  useToast,
} from '@shifa/ui';
import { useState } from 'react';
import { sectionTitle, useClinicalText } from '../text.ts';
import type { DentalText } from './text.ts';
import { TEETH_SECTION, type TeethNote } from './use-teeth-note.ts';

export function LinesDialog({
  note,
  text,
  onClose,
}: {
  note: TeethNote;
  text: DentalText;
  onClose: () => void;
}) {
  const words = useClinicalText();
  const toast = useToast();
  // As they were read: they are in the note once added, while the dialog closes.
  const [{ lines, fits, add }] = useState(note);
  const section = sectionTitle(words, TEETH_SECTION);
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        title={text('noteLinesTitle')}
        description={text('noteLinesText')}
        closeLabel={text('close')}
      >
        <ul
          data-testid="note-lines"
          className="m-0 flex list-none flex-col gap-2 rounded-control border border-border-default bg-bg-surface-raised p-3 text-body leading-body"
        >
          {lines.map((l) => (
            <li key={l.text}>{l.text}</li>
          ))}
        </ul>
        {!fits && <Callout tone="warning">{text('noteLinesTooLong', { section })}</Callout>}
        <DialogActions>
          <DialogClose>{text('notNow')}</DialogClose>
          <Button
            variant="primary"
            disabled={!fits}
            onClick={() => {
              add();
              onClose();
              toast.show({ type: 'success', title: text('noteLinesAdded', { section }) });
            }}
          >
            {text('noteLinesAdd')}
          </Button>
        </DialogActions>
      </DialogContent>
    </Dialog>
  );
}

/** Under the section the lines go to. */
export function TeethInNote({
  note,
  text,
  disabled,
  onAdd,
}: {
  note: TeethNote;
  text: DentalText;
  disabled: boolean;
  onAdd: () => void;
}) {
  const count = note.lines.length;
  return (
    <div className="flex flex-col items-start gap-3 pb-4">
      {note.stale !== '' && (
        <Callout tone="warning" title={text('noteStaleTitle')} data-testid="note-stale">
          {text('noteStaleText', { what: note.stale })}
        </Callout>
      )}
      <Button size="sm" disabled={disabled || count === 0} onClick={onAdd}>
        {count === 0 ? text('noteLinesNone') : text('noteLines', { count })}
      </Button>
    </div>
  );
}
