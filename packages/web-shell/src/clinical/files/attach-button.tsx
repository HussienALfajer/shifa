// «إرفاق ملف» as a button that opens its dialog (slice A-07-14): in the chart, the gallery and an open
// visit. The page shows it only where the server's `allowed` says so.
import { Button, type ButtonVariant } from '@shifa/ui';
import { useState } from 'react';
import { useClinicalText } from '../text.ts';
import { AttachDialog, type AttachDialogProps } from './attach-dialog.tsx';

export function AttachFileButton({
  variant = 'secondary',
  size = 'sm',
  ...dialog
}: Omit<AttachDialogProps, 'onClose'> & {
  variant?: ButtonVariant;
  size?: 'sm' | 'md';
}) {
  const text = useClinicalText();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        variant={variant}
        size={size}
        startIcon="plus"
        onClick={() => {
          setOpen(true);
        }}
      >
        {text('attachButton')}
      </Button>
      {open && (
        <AttachDialog
          {...dialog}
          onClose={() => {
            setOpen(false);
          }}
        />
      )}
    </>
  );
}
