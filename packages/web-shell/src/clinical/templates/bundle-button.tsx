// «باقة», in a visit's plan and in its prescription (slice A-08-07; `A08ApplyBundle`): opens the dialog,
// and holds what was added from this screen until it is left.
import { Button } from '@shifa/ui';
import { type ReactNode, useState } from 'react';
import { AppliedBundles } from './applied.tsx';
import { BundleDialog } from './apply-dialog.tsx';
import type { Applied } from './apply-model.ts';
import { useTemplateText } from './text.ts';
import type { ApplyProps } from './use-apply.ts';

export function useBundles({
  tenantId,
  online,
  here = null,
  ...writes
}: Omit<ApplyProps, 'onApplied'> & {
  tenantId: string;
  online: boolean;
  /** The prescription on the screen. */
  here?: string | null;
}): { button: ReactNode; dialog: ReactNode; applied: ReactNode } {
  const text = useTemplateText();
  const [open, setOpen] = useState(false);
  const [made, setMade] = useState<readonly Applied[]>([]);
  return {
    button: (
      <Button
        variant="secondary"
        size="sm"
        startIcon="archive"
        disabled={!online}
        onClick={() => {
          setOpen(true);
        }}
      >
        {text('bundle')}
      </Button>
    ),
    dialog: open && (
      <BundleDialog
        {...writes}
        tenantId={tenantId}
        online={online}
        onApplied={(applied) => {
          setMade((all) => [...all, applied]);
          setOpen(false);
        }}
        onClose={() => {
          setOpen(false);
        }}
      />
    ),
    applied: <AppliedBundles {...writes} made={made} online={online} here={here} />,
  };
}
