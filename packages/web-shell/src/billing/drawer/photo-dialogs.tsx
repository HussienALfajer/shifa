// «الإيصال» on an expense's line (slice A-07-14; drawing `A07Extras`, state `expSaved`; spec A-07
// criterion 57): the photo of its paper, opened by a link of its own (one audit row each), and the
// photo attached later while the drawer is not closed.
import { Callout, Dialog, DialogContent } from '@shifa/ui';
import { useState } from 'react';
import type { ShellClient } from '../../client.ts';
import type { Opened } from '../../clinical/files/data.ts';
import { readLink } from '../../clinical/files/data.ts';
import { typeOf } from '../../clinical/files/formats.ts';
import { PhotoField } from '../../clinical/files/photo-field.tsx';
import { usePhoto } from '../../clinical/files/use-photo.ts';
import { useOpened, ViewerStage } from '../../clinical/files/viewer-stage.tsx';
import { useShell } from '../../providers.tsx';
import type { BillingFailure } from '../errors.ts';
import { useBillingText } from '../text.ts';
import { Frame } from './cash-form.tsx';
import { drawerWrites, type SessionMovement } from './drawer-data.ts';

async function openPhoto(
  api: ShellClient['api'],
  movementId: string,
  signal: AbortSignal,
): Promise<Opened> {
  const link = await drawerWrites(api).photoLink(movementId);
  if (!link.ok) {
    const gone = link.failure.kind === 'refused' && [403, 404].includes(link.failure.status);
    return { kind: gone ? 'gone' : 'failed' };
  }
  try {
    const read = await readLink(api, link.data.url, 'application/octet-stream', signal);
    if (read.kind !== 'file') return read;
    // The movement does not say what it is: its first bytes do, and nothing else is shown.
    const type = await typeOf(read.blob);
    if (type === null || type === 'heic') return { kind: 'failed' };
    return { kind: 'file', blob: new Blob([read.blob], { type }) };
  } catch {
    return { kind: 'failed' };
  }
}

export function PhotoViewer({
  move,
  onClose,
}: {
  move: Pick<SessionMovement, 'id'>;
  onClose: () => void;
}) {
  const text = useBillingText();
  const { shell } = useShell();
  const { loaded, again } = useOpened(move.id, (signal) => openPhoto(shell.api, move.id, signal));
  const pdf = loaded.kind === 'file' && loaded.blob.type === 'application/pdf';
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        title={text('expensePhotoTitle')}
        closeLabel={text('drawerDialogClose')}
        className="h-full w-full max-w-(--shifa-size-command) max-md:w-full"
      >
        <div className="flex min-h-0 flex-1 overflow-hidden rounded-control border border-border-default">
          <ViewerStage
            pdf={pdf}
            pages={null}
            name={text('expensePhotoTitle')}
            loaded={loaded}
            onAgain={again}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function PhotoLater({
  move,
  line,
  onSaved,
  onClose,
}: {
  move: SessionMovement;
  /** The expense in words. */
  line: string;
  onSaved: () => void;
  onClose: () => void;
}) {
  const text = useBillingText();
  const { shell } = useShell();
  const photo = usePhoto();
  const [failure, setFailure] = useState<BillingFailure | null>(null);
  const [busy, setBusy] = useState(false);
  const closed = failure?.kind === 'refused' && failure.code === 'session_closed';
  const save = async () => {
    if (photo.fileId === null) return;
    setBusy(true);
    setFailure(null);
    const saved = await drawerWrites(shell.api).photo(move.id, photo.fileId);
    setBusy(false);
    if (saved.ok) onSaved();
    else setFailure(saved.failure);
  };
  return (
    <Frame
      title={text('expensePhotoAttach')}
      description={line}
      failure={closed ? null : failure}
      busy={busy}
      go={text(photo.waiting ? 'expenseWaitsPhoto' : 'expensePhotoGo')}
      ready={photo.fileId !== null && !closed}
      onClose={onClose}
      onSend={() => {
        void save();
      }}
    >
      {closed && <Callout tone="danger">{text('expensePhotoClosed')}</Callout>}
      <PhotoField label={text('expensePhotoTitle')} photo={photo} disabled={busy} />
    </Frame>
  );
}
