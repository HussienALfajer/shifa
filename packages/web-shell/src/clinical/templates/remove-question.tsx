// «حذف قالب …؟» (slice A-08-07; `A08Templates` states `deleteAsk`, `deleteBundle`): what goes with it and
// what stays. One changed on another device meanwhile is not deleted: the list shows it as it is now.
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  useToast,
} from '@shifa/ui';
import { useShell } from '../../providers.tsx';
import { remove } from './data.ts';
import type { Own } from './lists.tsx';
import { useTemplateText } from './text.ts';

export function RemoveQuestion({
  own,
  onDone,
  onClose,
}: {
  own: Own;
  /** Reads the list again. */
  onDone: () => Promise<void>;
  onClose: () => void;
}) {
  const text = useTemplateText();
  const toast = useToast();
  const { shell } = useShell();
  const { kind, item } = own;
  const { name } = item;
  const template = kind === 'template';
  const go = async () => {
    const result = await remove(shell.api, kind, item);
    const stale = result.kind === 'refused' && result.code === 'stale';
    // Deleted on another device already: gone all the same.
    const gone = result.kind === 'refused' && result.status === 404;
    if (result.kind !== 'ok' && !stale && !gone) throw new Error('not deleted');
    await onDone();
    if (stale)
      toast.show({
        type: 'warning',
        title: text('changedElsewhere'),
        description: text('changedElsewhereText'),
      });
    else toast.show({ type: 'success', title: text('removed', { name }) });
    onClose();
  };
  return (
    <AlertDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <AlertDialogContent
        tone="danger"
        title={text(template ? 'templateRemoveTitle' : 'bundleRemoveTitle', { name })}
        description={text(
          own.kind === 'template'
            ? 'templateRemoveText'
            : own.item.shared
              ? 'bundleRemoveSharedText'
              : 'bundleRemoveText',
        )}
      >
        <AlertDialogCancel>{text('back')}</AlertDialogCancel>
        <AlertDialogAction variant="danger" errorText={text('removeFailed')} onAction={go}>
          {text('remove')}
        </AlertDialogAction>
      </AlertDialogContent>
    </AlertDialog>
  );
}
