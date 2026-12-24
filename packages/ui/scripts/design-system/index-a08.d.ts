// The components of A-08 (sheets approved by the owner 2026-12-23, A-08-01), as documentation;
// bundle.ts appends this file to index.d.ts. The source of truth is packages/ui/src.
import type { BadgeProps, IconName } from './index.d.ts';

export interface PrescriptionLineItem {
  /** A Latin name is set left to right by itself. */
  name: string;
  strength?: string;
  form?: string;
  /** The instruction as a sentence. */
  instruction: string;
  /** What it lacks before it can be issued («ينقص: المدة»). */
  missing?: string;
  quantity?: number;
  note?: string;
  badges?: { label: string; tone: BadgeProps['tone'] }[];
  /** match: the allergy itself, red; related: a group that may cross with it, amber. */
  alert?: { kind: 'match' | 'related'; title: string; text: string };
  acknowledged?: { reason: string; by?: string };
  reasons?: string[];
  reasonMaxLength?: number;
  readOnly?: boolean;
  /** The two arrows, and which of them can be pressed. */
  move?: { up: boolean; down: boolean };
}
export interface PrescriptionLineProps {
  /** In the order printed. */
  lines: PrescriptionLineItem[];
}
export declare const PrescriptionLine: (props: PrescriptionLineProps) => unknown;

export interface DocumentPreviewProps {
  /** The name read for the paper. */
  label: string;
  caption?: string;
  size?: 'a5' | 'a4';
  page?: number;
  pages?: number;
  blackWhite?: boolean;
  loading?: boolean;
  error?: boolean | { title: string; description: string };
  /** Stands on a blank paper; a real one is the template that prints it. */
  text?: string;
}
export declare const DocumentPreview: (props: DocumentPreviewProps) => unknown;

export interface ImageUploadFieldProps {
  /** What the picture is: «صورة التوقيع». */
  label: string;
  hint?: string;
  /** The picture's address. */
  value?: string;
  /** faint: may not show on paper; say so beside the field. */
  state: 'empty' | 'uploading' | 'set' | 'faint' | 'refused' | 'disabled';
  /** 0 to 100, while uploading. */
  progress?: number;
  /** Why it was refused and what to do. */
  error?: string;
  /** When «بدّلها» does not agree with the label. */
  words?: { pick?: string; replace?: string; remove?: string };
}
export declare const ImageUploadField: (props: ImageUploadFieldProps) => unknown;

export interface ToggleChipProps {
  children: string;
  /** Makes it a toggle. */
  pressed?: boolean;
  /** mine: something of one's own, gold. */
  tone?: 'default' | 'mine';
  icon?: IconName;
  disabled?: boolean;
}
export declare const ToggleChip: (props: ToggleChipProps) => unknown;
