// Where the files screens meet the chart (slices A-07-13, A-07-14): «إرفاق ملف» on the timeline card
// and for who reads no clinical content, «عرض» on a file's row, and the timeline read again when the
// chart's files changed here.
import type { Schemas } from '@shifa/api-client-ts';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef } from 'react';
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
  name,
  onChanged,
}: {
  attachment: Schemas['AttachmentSummary'];
  patientId: string;
  name: string;
  /** The file was hidden or changed: the timeline is read again. */
  onChanged: () => void;
}) {
  return <OpenFile file={attachment} patientId={patientId} name={name} onChanged={onChanged} />;
}

/** Several files attached together are one read again. */
const SETTLE_MS = 400;

/**
 * Reads the timeline again (an audited read) after a file joined the chart, and when the gallery
 * changed one: once for those together, and only while it is `shown`, else when it next is.
 */
export function useFilesChanged(tenantId: string, patientId: string, shown: boolean): () => void {
  const queryClient = useQueryClient();
  const owed = useRef(false);
  const seen = useRef(shown);
  seen.current = shown;
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const read = useCallback(() => {
    owed.current = false;
    void queryClient.invalidateQueries({
      queryKey: [...recordKey(tenantId, patientId), 'timeline'],
      // One not read yet, or on its way for the first time, will hold the file.
      predicate: (query) => query.state.data !== undefined,
    });
  }, [queryClient, tenantId, patientId]);
  const changed = useCallback(() => {
    owed.current = true;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      if (seen.current) read();
    }, SETTLE_MS);
  }, [read]);
  useEffect(() => {
    if (shown && owed.current) read();
  }, [shown, read]);
  useEffect(
    () => () => {
      clearTimeout(timer.current);
    },
    [],
  );
  useAttached(patientId, changed);
  return changed;
}
