// «إزالة هذا المال من القائمة؟» on «بعد المزامنة» (spec A-06 criterion 28; audit BIL-2): cash the
// server did not record is on this device only, so its row goes only after the cashier says it was
// recorded again, and never with «تمّت مراجعة الكل».
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent } from '@shifa/ui';
import { useText } from '../../text.ts';
import { useBillingText } from '../text.ts';

export function MoneyAsk({
  ask,
  onMark,
  onClose,
}: {
  /** The cash («قُبض 1,500.00 ل.س») and the patient of the row; null when nothing is asked. */
  ask: { moved: string; name: string } | null;
  onMark: () => Promise<void>;
  onClose: () => void;
}) {
  const text = useBillingText();
  const shellText = useText();
  return (
    <AlertDialog
      open={ask !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      {ask !== null && (
        <AlertDialogContent
          tone="danger"
          title={text('syncMoneyAskTitle')}
          description={text('syncMoneyAskText', ask)}
        >
          <AlertDialogCancel>{shellText('back')}</AlertDialogCancel>
          <AlertDialogAction errorText={text('syncMoneyAskFailed')} onAction={onMark}>
            {text('syncMoneyAskGo')}
          </AlertDialogAction>
        </AlertDialogContent>
      )}
    </AlertDialog>
  );
}
