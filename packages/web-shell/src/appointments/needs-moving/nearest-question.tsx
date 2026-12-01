// «نقل إلى أقرب وقت» asks first (slice A-04-07 part 3; improvement 19): the patient, the new day and
// time and the doctor; «نقل» sends the reschedule, «رجوع» keeps everything as it was.
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent } from '@shifa/ui';
import type { NeedsMovingItem } from '../data.ts';
import { useAppointmentText } from '../text.ts';

export function NearestQuestion({
  item,
  when,
  onCancel,
  onMove,
}: {
  item: NeedsMovingItem;
  when: string;
  onCancel: () => void;
  onMove: () => Promise<void>;
}) {
  const text = useAppointmentText();
  return (
    <AlertDialog
      open
      onOpenChange={(open) => {
        if (!open) onCancel();
      }}
    >
      <AlertDialogContent
        tone="info"
        title={text('nmAskTitle', { name: item.patient.displayName, when })}
        description={text('nmAskText', { doctor: item.doctor.name })}
      >
        <AlertDialogCancel>{text('goBack')}</AlertDialogCancel>
        <AlertDialogAction variant="primary" onAction={onMove}>
          {text('move')}
        </AlertDialogAction>
      </AlertDialogContent>
    </AlertDialog>
  );
}
