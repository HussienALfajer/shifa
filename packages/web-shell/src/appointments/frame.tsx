// Where the appointment Drawers open (slice A-04-07): the wide Drawer over the page on a desktop or
// tablet, the whole page on a phone with «رجوع» (as the A-03 registration form); named for the
// tests and journeys by `testId`.
import { Drawer, DrawerContent, IconButton } from '@shifa/ui';
import { type ReactNode, useId } from 'react';
import { useOpenedOnPhone } from '../auth/media.ts';
import { useAppointmentText } from './text.ts';

export function SideFrame({
  testId,
  title,
  description,
  onClose,
  children,
}: {
  testId: string;
  title: string;
  description: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const text = useAppointmentText();
  const phone = useOpenedOnPhone();
  const titleId = useId();
  if (phone) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        data-testid={testId}
        className="fixed inset-0 z-20 flex flex-col overflow-auto bg-bg-surface font-ui text-text-default"
      >
        <div className="flex items-start gap-2 border-b border-border-default px-4 py-3">
          <IconButton
            icon="arrow-back"
            label={text('backToCalendar')}
            variant="ghost"
            onClick={onClose}
          />
          <div className="flex min-w-0 flex-col gap-1">
            <h2 id={titleId} className="m-0 text-heading-sm leading-heading font-semibold">
              {title}
            </h2>
            <p className="m-0 text-caption leading-body text-text-muted">{description}</p>
          </div>
        </div>
        <div className="flex flex-1 flex-col gap-6 px-4 pt-4 pb-6">{children}</div>
      </div>
    );
  }
  return (
    <Drawer
      open
      side="end"
      size="wide"
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DrawerContent
        data-testid={testId}
        title={title}
        description={description}
        closeLabel={text('close')}
      >
        <div className="flex flex-col gap-6">{children}</div>
      </DrawerContent>
    </Drawer>
  );
}
