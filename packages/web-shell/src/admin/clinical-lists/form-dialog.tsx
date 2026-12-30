// What the writes of «القوائم السريرية» share (slices A-07-15, A-08-08): the dialog around a small form,
// and what another admin did meanwhile (409), which closes it and reads the list again.
import { Callout, Dialog, DialogActions, DialogClose, DialogContent } from '@shifa/ui';
import type { ReactNode } from 'react';
import type { ClinicalResult } from '../../clinical/data.ts';
import { type SetupText, useSetupText } from '../../clinical/setup/text.ts';
import type { ListKey } from './data.ts';

export interface WriteProps {
  list: ListKey;
  /** Done, or overtaken by another admin: closes and reads again. */
  onDone: () => void;
  onClose: () => void;
}

/** What another admin did first, in words; null for a refusal the dialog keeps. */
export function overtaken(text: SetupText, result: ClinicalResult<unknown>): string | null {
  if (result.kind !== 'refused') return null;
  if (result.code === 'already_reviewed' || result.code === 'reviewed_by_this_profession')
    return text('reviewAlready');
  if (result.code === 'not_reviewed') return text('enableNotReviewed');
  if (result.code === 'needs_drug_list') return text('needsDrugsTitle');
  return result.code === 'list_hidden' ? text('hideAlready') : null;
}

export function FormDialog({
  title,
  description,
  busy,
  failed,
  submit,
  onSubmit,
  onClose,
  children,
}: {
  title: string;
  description: string;
  busy: boolean;
  failed: boolean;
  submit: ReactNode;
  onSubmit: () => void;
  onClose: () => void;
  children: ReactNode;
}) {
  const text = useSetupText();
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
    >
      <DialogContent title={title} description={description} closeLabel={text('close')}>
        <form
          noValidate
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (!busy) onSubmit();
          }}
        >
          {children}
          {failed && <Callout tone="danger">{text('sendFailed')}</Callout>}
          <DialogActions>
            <DialogClose>{text('back')}</DialogClose>
            {submit}
          </DialogActions>
        </form>
      </DialogContent>
    </Dialog>
  );
}
