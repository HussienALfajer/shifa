// «تعديل البيانات» (slice A-07-14; drawing `A07Gallery`, improvement 20; spec A-07 criterion 53): a sent
// file's type, paper date and visit, over the version read; only what changed is sent. Where the
// clinic has a dental chart, the teeth it shows too (B-01-07).
import { ATTACHMENT_RULES } from '@shifa/contracts';
import type { ClinicalKey } from '@shifa/i18n';
import {
  Button,
  Callout,
  DatePicker,
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
  Select,
  useToast,
} from '@shifa/ui';
import { useState } from 'react';
import { todayIn } from '../../appointments/time.ts';
import { useShell } from '../../providers.tsx';
import { FILE_WORD, useClinicalText } from '../text.ts';
import { type AttachContext, type Attachment, attachmentWrites } from './data.ts';
import { usePatientTeeth } from './patient-teeth.ts';
import type { AttachmentType } from './queue-store.ts';
import { TeethPicker } from './teeth-picker.tsx';
import { NO_VISIT, visitWords } from './visit-choice.ts';

const TYPES = Object.keys(FILE_WORD) as AttachmentType[];

export function EditFileDialog({
  file,
  context,
  zone,
  reads,
  stale,
  onChanged,
  onStale,
  onClose,
}: {
  file: Attachment;
  /** The visits to choose from; without it the visit stays as it is. */
  context: AttachContext | undefined;
  zone: string;
  /** Without the record, the member is not told a file's visit, so they do not change it. */
  reads: boolean;
  /** A save met someone else's: said over the form of the version read since. */
  stale: boolean;
  onChanged: (file: Attachment) => void;
  onStale: () => void;
  onClose: () => void;
}) {
  const text = useClinicalText();
  const toast = useToast();
  const { shell } = useShell();
  const today = todayIn(zone);
  const [type, setType] = useState<AttachmentType>(file.type);
  const [date, setDate] = useState<string | null>(file.paperDate);
  const before = file.visitId ?? NO_VISIT;
  const [visit, setVisit] = useState(before);
  const dental = usePatientTeeth();
  const [teeth, setTeeth] = useState<readonly number[]>(file.teeth);
  const isTagged = teeth.length !== file.teeth.length || teeth.some((n) => !file.teeth.includes(n));
  const [refused, setProblem] = useState<ClinicalKey | null>(null);
  const problem = refused ?? (stale ? 'fileStale' : null);
  const visits = context?.visits ?? [];
  const items = [
    { value: NO_VISIT, label: text('attachVisitNone') },
    ...(before !== NO_VISIT && !visits.some((v) => v.id === before)
      ? [{ value: before, label: text('viewerVisitLinked') }]
      : []),
    ...visits.map((v) => ({ value: v.id, label: visitWords(text, v, zone) })),
  ];
  const change = {
    ...(type === file.type ? {} : { type }),
    ...(date === null || date === file.paperDate ? {} : { paperDate: date }),
    ...(visit === before ? {} : { visitId: visit === NO_VISIT ? null : visit }),
    ...(isTagged ? { teeth: [...teeth] } : {}),
  };
  const nothing = Object.keys(change).length === 0;

  const save = async () => {
    setProblem(null);
    const result = await attachmentWrites(shell.api).change(file.id, {
      expectVersion: file.version,
      ...change,
    });
    if (result.kind === 'ok') {
      toast.show({ type: 'success', title: text('fileEdited') });
      onChanged(result.value);
      return;
    }
    if (result.kind === 'noAnswer') {
      setProblem('fileChangeFailed');
      return;
    }
    if (result.code === 'stale') {
      onStale();
      return;
    }
    if (result.error.accessReason === 'hide_window_passed') setProblem('fileVisitLocked');
    else setProblem(result.status === 403 ? 'fileChangeRefused' : 'fileChangeFailed');
  };

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        title={text('fileEdit')}
        description={text('fileEditText')}
        closeLabel={text('attachClose')}
      >
        <Select
          label={text('attachType')}
          required
          items={TYPES.map((t) => ({ value: t, label: text(FILE_WORD[t]) }))}
          value={type}
          onValueChange={(value) => {
            if (value !== null) setType(value as AttachmentType);
          }}
        />
        <DatePicker
          label={text('attachDate')}
          required
          value={date}
          max={today}
          maxMessage={text('attachDateFuture')}
          onValueChange={setDate}
        />
        {reads && (
          <Select
            label={text('viewerVisit')}
            disabled={context === undefined}
            items={items}
            value={visit}
            onValueChange={(value) => {
              if (value !== null) setVisit(value);
            }}
          />
        )}
        {reads && dental !== null && (
          <TeethPicker teeth={dental} picked={teeth} onPick={setTeeth} />
        )}
        {problem !== null && (
          <Callout tone={problem === 'fileStale' ? 'warning' : 'danger'}>
            {text(problem, { hours: String(ATTACHMENT_RULES.hideHours) })}
          </Callout>
        )}
        <DialogActions>
          <DialogClose>{text('attachCancel')}</DialogClose>
          <Button
            variant="primary"
            disabled={nothing || date === null || date > today}
            onClick={save}
          >
            {text('fileEditSave')}
          </Button>
        </DialogActions>
      </DialogContent>
    </Dialog>
  );
}
