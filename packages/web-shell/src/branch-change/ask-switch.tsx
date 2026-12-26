// «الانتقال إلى … دون حفظ؟» (slice A-13-04; spec A-13 criterion 12; drawing `A13Branch`): asked before the
// switch is sent. Staying is the main answer, and sends nothing.
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent } from '@shifa/ui';
import { useRouterState } from '@tanstack/react-router';
import { buttonLinkClass } from '../admin/button-link.tsx';
import { useText } from '../text.ts';
import { isClinicPath } from './clinic-routes.ts';
import { usePageName } from './notice.tsx';

export function AskSwitch({
  from,
  to,
  onStay,
  onGo,
}: {
  /** The names of the branches (or the clinics); `to` is null while nothing is asked. */
  from: string;
  to: string | null;
  onStay: () => void;
  onGo: () => void;
}) {
  const text = useText();
  const pageName = usePageName();
  const path = useRouterState({ select: (s): unknown => s.matches.at(-1)?.routeId });
  const page = isClinicPath(path) ? pageName(path) : '';
  return (
    <AlertDialog
      open={to !== null}
      onOpenChange={(open) => {
        if (!open) onStay();
      }}
    >
      {to !== null && (
        <AlertDialogContent
          tone="danger"
          title={text('switchAskTitle', { place: to })}
          description={text('switchAskText', { page, place: from })}
        >
          <AlertDialogCancel className={buttonLinkClass('primary')}>
            {text('switchAskStay', { place: from })}
          </AlertDialogCancel>
          <AlertDialogAction className={buttonLinkClass('secondary')} onAction={onGo}>
            {text('switchAskGo')}
          </AlertDialogAction>
        </AlertDialogContent>
      )}
    </AlertDialog>
  );
}
