// The question before a kept row is deleted (slice A-07-16): it is the only copy there is. It stands
// beside the list, never in a row: the top bar's tray closes when the question takes the focus.
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent } from '@shifa/ui';
import { type ReactNode, useState } from 'react';
import { useClinicalText } from '../text.ts';

interface Asked {
  name: string;
  remove: () => unknown;
}

/** `ask` with the row's name in words; `question` is drawn by the caller. */
export function useKeptRemoval(): {
  ask: (name: string, remove: () => unknown) => void;
  question: ReactNode;
} {
  const text = useClinicalText();
  const [asked, setAsked] = useState<Asked | null>(null);
  return {
    ask: (name, remove) => {
      setAsked({ name, remove });
    },
    question: asked !== null && (
      <AlertDialog
        open
        onOpenChange={(open) => {
          if (!open) setAsked(null);
        }}
      >
        <AlertDialogContent
          title={text('signOutDeleteTitle')}
          description={text('keptRemoveText', { name: asked.name })}
        >
          <AlertDialogCancel>{text('back')}</AlertDialogCancel>
          <AlertDialogAction
            onAction={async () => {
              await asked.remove();
              setAsked(null);
            }}
          >
            {text('keptDeleteConfirm')}
          </AlertDialogAction>
        </AlertDialogContent>
      </AlertDialog>
    ),
  };
}
