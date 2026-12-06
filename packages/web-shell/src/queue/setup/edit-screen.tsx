// «إعادة التسمية» and «ما تعرضه…» of a screen (slice A-05-15; drawing `A05Screens`, the card menu;
// screen contract row «Rename, what it shows»): the same form as step 1 of «إضافة شاشة», saved
// with the `updatedAt` it was opened on (409 `stale` reads the list again; 409 `name_taken` is
// said at the name).
import { Button, Dialog, DialogActions, DialogContent, useToast } from '@shifa/ui';
import { useState } from 'react';
import { choiceProblem, type Pickable, ScreenForm } from './screen-form.tsx';
import type { QueueScreen, ScreenChoice, SetupWrites } from './setup-data.ts';
import { useSetupText } from './text.ts';

export function EditScreenDialog({
  screen,
  pick,
  writes,
  onSaved,
  onClose,
}: {
  screen: QueueScreen;
  pick: Pickable;
  writes: SetupWrites;
  onSaved: () => void;
  onClose: () => void;
}) {
  const text = useSetupText();
  const toast = useToast();
  const [choice, setChoice] = useState<ScreenChoice>({
    name: screen.name,
    showBy: screen.showBy,
    ids: (screen.showBy === 'doctor' ? screen.members : screen.rooms).map((item) => item.id),
  });
  // The screen's own doctors or rooms stay choosable even when no longer in the settings read.
  const known: Pickable = {
    doctors: merge(pick.doctors, screen.members),
    rooms: merge(pick.rooms, screen.rooms),
  };
  const [problem, setProblem] = useState<'name' | 'items' | 'tooMany' | 'taken' | null>(null);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    const found = choiceProblem(choice);
    setProblem(found);
    if (found) return;
    setBusy(true);
    const result = await writes.updateScreen(
      screen.id,
      { ...choice, name: choice.name.trim() },
      screen.updatedAt,
    );
    setBusy(false);
    if (result.kind === 'ok') {
      onSaved();
      onClose();
      return;
    }
    if (result.kind === 'refused' && result.code === 'name_taken') {
      setProblem('taken');
      return;
    }
    if (result.kind === 'refused' && result.code === 'stale') {
      onSaved();
      onClose();
      toast.show({ title: text('screenStale'), type: 'warning' });
      return;
    }
    toast.show({ title: text(result.kind === 'noAnswer' ? 'noAnswer' : 'refused'), type: 'error' });
  };

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent title={text('editTitle', { name: screen.name })}>
        <ScreenForm
          choice={choice}
          pick={known}
          onChange={(next) => {
            setChoice(next);
            setProblem(null);
          }}
          nameError={
            problem === 'name'
              ? text('nameNeeded')
              : problem === 'taken'
                ? text('nameTaken')
                : undefined
          }
          itemsError={
            problem === 'items'
              ? text('itemsNeeded')
              : problem === 'tooMany'
                ? text('itemsTooMany', { max: 8 })
                : undefined
          }
        />
        <DialogActions>
          <Button variant="secondary" onClick={onClose}>
            {text('cancel')}
          </Button>
          <Button variant="primary" loading={busy} onClick={() => void save()}>
            {text('save')}
          </Button>
        </DialogActions>
      </DialogContent>
    </Dialog>
  );
}

function merge(
  all: readonly { id: string; name: string }[],
  own: readonly { id: string; name: string }[],
): { id: string; name: string }[] {
  const ids = new Set(all.map((item) => item.id));
  return [...all, ...own.filter((item) => !ids.has(item.id))];
}
