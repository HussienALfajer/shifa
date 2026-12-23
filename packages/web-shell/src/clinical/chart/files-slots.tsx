// Where the files screens meet the chart (slices A-07-13, A-07-14): «إرفاق ملف» on the timeline card
// and for who reads no clinical content, «عرض» on a file's row, and the timeline read again when the
// chart's files changed here.
import type { Schemas } from '@shifa/api-client-ts';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { useSignedIn } from '../../account/data.ts';
import { holds } from '../../patients/data.ts';
import { AttachFileButton } from '../files/attach-button.tsx';
import { OpenFile } from '../files/open-file.tsx';
import { useAttached } from '../files/uploads.tsx';
import { recordKey } from './data.ts';

/** Whether this member attaches files from here: the denied state then says so. */
export function useCanAttach(): boolean {
  const session = useSignedIn();
  return session?.support === null && holds(session, 'clinical.attachments.upload');
}

export function AttachButton({ patientId, name }: { patientId: string; name: string }) {
  return <AttachFileButton patientId={patientId} name={name} />;
}

export function OpenFileButton({
  attachment,
  patientId,
  onChanged,
}: {
  attachment: Schemas['AttachmentSummary'];
  patientId: string;
  /** The file was hidden or changed: the timeline is read again. */
  onChanged: () => void;
}) {
  return <OpenFile file={attachment} patientId={patientId} onChanged={onChanged} />;
}

/** Reads the timeline again after a file joined the chart, and when the gallery changed one. */
export function useFilesChanged(tenantId: string, patientId: string): () => void {
  const queryClient = useQueryClient();
  const changed = useCallback(() => {
    void queryClient.invalidateQueries({
      queryKey: [...recordKey(tenantId, patientId), 'timeline'],
    });
  }, [queryClient, tenantId, patientId]);
  useAttached(patientId, changed);
  return changed;
}
