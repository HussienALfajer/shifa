// «عرض» on a file's row (slice A-07-14): in the visit and on the chart's timeline, it opens the viewer
// over that row's own list.
import { Button } from '@shifa/ui';
import { useState } from 'react';
import { useSignedIn } from '../../account/data.ts';
import { holds } from '../../patients/data.ts';
import { useClinicalText } from '../text.ts';
import type { Attachment } from './data.ts';
import { FileViewer } from './viewer.tsx';

export function OpenFile({
  file,
  files = [file],
  patientId,
  name,
  visitId,
  zone,
  onChanged,
}: {
  file: Attachment;
  /** The list it stands in; alone without one. */
  files?: readonly Attachment[];
  patientId: string;
  /** The patient's. */
  name: string;
  visitId?: string | undefined;
  zone?: string | undefined;
  /** It was changed, hidden or restored, here or elsewhere: what shows it reads again. */
  onChanged: () => void;
}) {
  const text = useClinicalText();
  const session = useSignedIn();
  const [openId, setOpenId] = useState<string | null>(null);
  // As the last write left it, until the list says as much.
  const [written, setWritten] = useState<Attachment | null>(null);
  const known = files.map((f) =>
    written?.id === f.id && written.version > f.version ? written : f,
  );
  const open = known.find((f) => f.id === openId);
  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        onClick={() => {
          setOpenId(file.id);
        }}
      >
        {text('fileOpen')}
      </Button>
      {open && (
        <FileViewer
          tenantId={session?.tenantId ?? ''}
          patientId={patientId}
          name={name}
          files={known}
          file={open}
          reads={holds(session, 'clinical.notes.view')}
          visitId={visitId}
          zone={zone}
          onSelect={setOpenId}
          onChanged={(next) => {
            setWritten(next);
            onChanged();
          }}
          onStale={onChanged}
          onClose={() => {
            setOpenId(null);
          }}
        />
      )}
    </>
  );
}
