// The clinical components of A-07 (sheets approved by the owner 2026-12-16, A-07-01), as
// documentation; bundle.ts appends this file to index.d.ts. The source of truth is packages/ui/src.
import type { BadgeProps, IconName } from './index.d.ts';

export interface DecimalFieldProps {
  /** The messages use it («الحرارة بين 25 و45»). */
  label?: string;
  'aria-label'?: string;
  /** Decimal text («37.9»). */
  defaultValue?: string;
  /** Decimal places allowed; 0 for whole numbers. */
  scale: number;
  /** Bounds as text, both included. */
  min?: string;
  max?: string;
  allowNegative?: boolean;
  /** After the number («°C», «%»). */
  unit?: string;
  /** A currency before the number; the amount is grouped once the field is left. */
  prefix?: string;
  /** md (default) 44 px, sm 36 px. */
  size?: 'sm' | 'md';
  placeholder?: string;
  hint?: string;
  /** In place of the field's own message. */
  error?: string;
  required?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
}
export declare const DecimalField: (props: DecimalFieldProps) => unknown;

export interface GroupedPickerOption {
  value: string;
  label: string;
  /** The matched parts of the label, drawn bold. */
  match?: { start: number; end: number }[];
  /** «J02.9». */
  code?: string;
  /** The Latin name. */
  latin?: string;
  note?: string;
  badges?: { label: string; tone?: BadgeProps['tone']; icon?: IconName }[];
  disabled?: boolean;
  disabledReason?: string;
}

export interface GroupedPickerProps {
  /** The search field's label. */
  label: string;
  placeholder?: string;
  hint?: string;
  defaultQuery?: string;
  groups: { id: string; title: string; options: GroupedPickerOption[] }[];
  /** The last row («أضف «…» نصًا حرًا»). */
  freeText?: { label: string; description?: string };
  loading?: boolean;
  /** A warning between the field and the list (offline). */
  notice?: { title: string; text: string };
}
export declare const GroupedPicker: (props: GroupedPickerProps) => unknown;

export interface AlertChipItem {
  kind:
    | 'allergy'
    | 'no_known_allergy'
    | 'allergy_not_recorded'
    | 'chronic'
    | 'anticoagulant'
    | 'pregnancy'
    | 'flagged';
  /** critical (a severe allergy) is the only red; none for the two statements about allergies. */
  severity: 'critical' | 'warning' | 'info' | 'none';
  /** The agent, disease or note. */
  label?: string;
  detail?: string;
  /** self_reported: said by the patient, not confirmed (dashed). */
  source?: 'clinic' | 'self_reported';
}

export type AlertChipProps =
  | (AlertChipItem & { compact?: boolean })
  | {
      /** The patient's list: critical first, `max` (4) shown, the rest behind «+N». */
      alerts: (AlertChipItem & { id: string })[];
      max?: number;
      compact?: boolean;
    };
export declare const AlertChip: (props: AlertChipProps) => unknown;

export interface VitalTileProps {
  label: string;
  /** «37.9», or a pair «130/85»; null when not measured. */
  value: string | null;
  unit?: string;
  mark: 'normal' | 'high' | 'low' | 'unclassified' | 'not_measured';
  /** The usual range («36.1–37.2»). */
  range?: string;
  /** The last values, oldest first; five at most are drawn. */
  trend?: string[];
  /** What the line covers («آخر 5 زيارات»). */
  meta?: string;
}
export declare const VitalTile: (props: VitalTileProps) => unknown;

export interface NoteSectionProps {
  title: string;
  headingLevel?: 2 | 3 | 4;
  /** Needed to sign the visit. */
  required?: boolean;
  value?: string;
  placeholder?: string;
  hint?: string;
  error?: string;
  maxLength?: number;
  phrases?: { id: string; label: string; mine?: boolean; disabled?: boolean }[];
  /** Shows «نفس الزيارة السابقة». */
  copyPrevious?: boolean;
  /** Where a copied text came from. */
  copied?: string;
  disabled?: boolean;
  /** Signed: the text alone. */
  readOnly?: boolean;
  emptyText?: string;
}
export declare const NoteSection: (props: NoteSectionProps) => unknown;

export interface UploadRowProps {
  fileName: string;
  /** The file as chosen. */
  size?: string;
  /** What it became in the browser. */
  resized?: string;
  /** Makes it a PDF's row. */
  pages?: number;
  /** 0 to 100. */
  progress?: number;
  state:
    | 'ready'
    | 'uploading'
    | 'paused'
    | 'queued'
    | 'failed'
    | 'done'
    | 'rejected_size'
    | 'rejected_type';
  /** In place of the state's own words («أكبر من 20 MB»). */
  message?: string;
  thumbnail?: string;
}
export declare const UploadRow: (props: UploadRowProps) => unknown;

export interface AttachmentThumbProps {
  kind: 'image' | 'pdf';
  src?: string;
  /** «نتيجة مخبر». */
  type: string;
  title?: string;
  /** «16/12/2026». */
  date: string;
  by?: string;
  pages?: number;
  addedAfterSigning?: boolean;
  hidden?: boolean;
  selected?: boolean;
  loading?: boolean;
}
export declare const AttachmentThumb: (props: AttachmentThumbProps) => unknown;
