// «لم يعد قائمًا» (slice A-07-13; `A07History` state `end`; spec A-07 criterion 14): since when, and
// why. The item is never deleted: it stays in the history and leaves the alerts.
import { HISTORY_RULES } from '@shifa/contracts';
import {
  Button,
  Callout,
  DatePicker,
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
  Input,
  useToast,
} from '@shifa/ui';
import { useState } from 'react';
import { DEFAULT_ZONE, useOnline } from '../../appointments/book/use-booking.ts';
import { todayIn } from '../../appointments/time.ts';
import { useClinicalText } from '../text.ts';
import { historyRefusal } from './editor.tsx';
import { type HistoryItem, readItem } from './model.ts';
import type { HistoryWrites } from './use-history-writes.ts';

export function EndDialog({
  item,
  writes,
  onClose,
}: {
  item: HistoryItem;
  writes: HistoryWrites;
  onClose: () => void;
}) {
  const text = useClinicalText();
  const toast = useToast();
  const online = useOnline();
  const today = todayIn(DEFAULT_ZONE);
  const [on, setOn] = useState<string | null>(today);
  const [reason, setReason] = useState('');
  const [missing, setMissing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const { name } = readItem(text, item.type, item);
  const already = item.ended !== null;

  const save = async () => {
    setMissing(reason.trim() === '');
    if (on === null || reason.trim() === '') return;
    setBusy(true);
    setFailure(null);
    const result = await writes.end(item, on, reason.trim());
    setBusy(false);
    if (result.kind === 'ok') {
      toast.show({
        type: 'success',
        title: text('historyEnded', { name }),
        description: text('historyEndedText'),
      });
      onClose();
      return;
    }
    setFailure(
      result.kind === 'refused' && result.code === 'stale'
        ? text('historyEndStale')
        : historyRefusal(text, result),
    );
  };

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
    >
      <DialogContent title={text('historyEndOf', { name })} description={text('historyEndText')}>
        <div className="flex flex-col gap-4">
          {failure !== null && (
            <Callout tone="danger" title={text('historyFailedTitle')}>
              {failure}
            </Callout>
          )}
          <DatePicker
            label={text('historyEndOn')}
            required
            value={on}
            max={today}
            maxMessage={text('historyEndFuture')}
            disabled={busy || already}
            onValueChange={(value) => {
              setOn(value);
              setFailure(null);
            }}
            {...(on === null ? { error: text('historyEndOnMissing') } : {})}
          />
          <Input
            label={text('historyEndReason')}
            placeholder={text('historyEndReasonPlaceholder')}
            required
            dir="auto"
            value={reason}
            maxLength={HISTORY_RULES.reasonMax}
            disabled={busy || already}
            onValueChange={(value) => {
              setReason(value);
              setMissing(false);
              setFailure(null);
            }}
            {...(missing ? { error: text('historyEndReasonMissing') } : {})}
          />
        </div>
        <DialogActions>
          <DialogClose>{text('cancel')}</DialogClose>
          <Button
            variant="primary"
            startIcon="check"
            loading={busy}
            disabled={!online || already}
            onClick={() => save()}
          >
            {text('historyEndSave')}
          </Button>
        </DialogActions>
      </DialogContent>
    </Dialog>
  );
}
