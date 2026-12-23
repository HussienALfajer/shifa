// Where the files screens meet the chart (slice A-07-13): «إرفاق ملف» on the timeline card and for
// who reads no clinical content, and «عرض» on a file's row. Empty until slice A-07-14 fills them.
import type { Schemas } from '@shifa/api-client-ts';
import type { ReactNode } from 'react';

/** Whether this member attaches files from here: the denied state then says so. */
export const useCanAttach = (): boolean => false;

export const AttachButton: (props: { patientId: string; name: string }) => ReactNode = () => null;

export const OpenFileButton: (props: {
  attachment: Schemas['AttachmentSummary'];
  patientId: string;
  /** The file was hidden or changed: the timeline is read again. */
  onChanged: () => void;
}) => ReactNode = () => null;
