// «أُرفق خطأً؟» (slice A-07-14; drawing `A07Gallery`, state `hideAsk`; spec A-07 criteria 25, 54; gap 23):
// the file leaves the chart with a reason and is never deleted; «تراجع» for ten seconds, the owner
// after that.
import { ATTACHMENT_RULES } from '@shifa/contracts';
import type { ClinicalKey } from '@shifa/i18n';
import {
  Button,
  Callout,
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
  Radio,
  RadioGroup,
  Textarea,
  useToast,
} from '@shifa/ui';
import { useState } from 'react';
import { useShell } from '../../providers.tsx';
import { useClinicalText } from '../text.ts';
import { type Attachment, attachmentWrites, type HideReason } from './data.ts';

export const HIDE_WORD = {
  other_patient: 'fileHideOtherPatient',
  duplicate: 'fileHideDuplicate',
  unreadable: 'fileHideUnreadable',
  other: 'fileHideOther',
} as const satisfies Record<HideReason, ClinicalKey>;

const REASONS = Object.keys(HIDE_WORD) as HideReason[];
const HOURS = String(ATTACHMENT_RULES.hideHours);

/** Shows a hidden file again and says so; `onDone` gets it. */
export function useRestore(onDone: (file: Attachment) => void) {
  const text = useClinicalText();
  const toast = useToast();
  const { shell } = useShell();
  return async (id: string): Promise<boolean> => {
    const result = await attachmentWrites(shell.api).restore(id);
    if (result.kind === 'ok') {
      onDone(result.value);
      toast.show({
        type: 'success',
        title: text('fileRestored'),
        description: text('fileRestoredText'),
      });
      return true;
    }
    toast.show({ type: 'error', title: text('fileRestoreFailed') });
    return false;
  };
}

export function HideDialog({
  file,
  onHidden,
  onRestored,
  onClose,
}: {
  file: Attachment;
  onHidden: (file: Attachment) => void;
  onRestored: (file: Attachment) => void;
  onClose: () => void;
}) {
  const text = useClinicalText();
  const toast = useToast();
  const { shell } = useShell();
  const restore = useRestore(onRestored);
  const [reason, setReason] = useState<HideReason>('other_patient');
  const [note, setNote] = useState('');
  const [missing, setMissing] = useState(false);
  const [problem, setProblem] = useState<ClinicalKey | null>(null);

  const hide = async () => {
    if (reason === 'other' && note.trim() === '') {
      setMissing(true);
      return;
    }
    setProblem(null);
    const result = await attachmentWrites(shell.api).hide(
      file.id,
      reason,
      reason === 'other' ? note : '',
    );
    if (result.kind !== 'ok') {
      const late = result.kind === 'refused' && result.error.accessReason === 'hide_window_passed';
      setProblem(
        late
          ? 'fileHideLate'
          : result.kind === 'refused' && result.status === 403
            ? 'fileChangeRefused'
            : 'fileChangeFailed',
      );
      return;
    }
    onHidden(result.value);
    toast.show({
      type: 'success',
      title: text('fileHiddenToast'),
      description: text('fileHiddenToastText'),
      duration: ATTACHMENT_RULES.undoSeconds * 1000,
      action: { label: text('fileUndo'), onAction: () => restore(file.id) },
    });
  };

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        title={text('fileHideTitle')}
        description={text('fileHideText')}
        closeLabel={text('attachClose')}
      >
        <RadioGroup
          label={text('fileHideReason')}
          value={reason}
          onValueChange={(value) => {
            setReason(value as HideReason);
          }}
        >
          {REASONS.map((r) => (
            <Radio key={r} value={r}>
              {text(HIDE_WORD[r])}
            </Radio>
          ))}
        </RadioGroup>
        {reason === 'other' && (
          <Textarea
            label={text('fileHideNote')}
            required
            dir="auto"
            maxLength={ATTACHMENT_RULES.noteMax}
            value={note}
            error={missing && note.trim() === '' ? text('fileHideNoteMissing') : undefined}
            onValueChange={setNote}
          />
        )}
        <p className="m-0 text-caption leading-body text-text-muted">
          {text('fileHideWho', { hours: HOURS })}
        </p>
        {problem !== null && <Callout tone="danger">{text(problem, { hours: HOURS })}</Callout>}
        <DialogActions>
          <DialogClose>{text('fileHideBack')}</DialogClose>
          <Button variant="primary" startIcon="eye-slash" onClick={hide}>
            {text('fileHideGo')}
          </Button>
        </DialogActions>
      </DialogContent>
    </Dialog>
  );
}
