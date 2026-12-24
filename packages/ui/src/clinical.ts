// The clinical components of A-07 and A-08 (slices A-07-10, A-08-06), part of the public API: index.ts exports all of
// this file, so apps import from '@shifa/ui' as for every other component.
export {
  AlertChip,
  type AlertChipKind,
  AlertChipList,
  type AlertChipListItem,
  type AlertChipListProps,
  type AlertChipProps,
  type AlertChipSeverity,
  type AlertChipSource,
} from './alert-chip/alert-chip.tsx';
export {
  type AttachmentKind,
  AttachmentThumb,
  type AttachmentThumbProps,
} from './attachment-thumb/attachment-thumb.tsx';
export {
  DecimalField,
  type DecimalFieldProps,
  type DecimalFieldSize,
} from './decimal-field/decimal-field.tsx';
export {
  acceptedDecimal,
  checkDecimal,
  type DecimalCheck,
  type DecimalRules,
} from './decimal-field/decimal-text.ts';
export {
  DocumentPreview,
  type DocumentPreviewProps,
  type PaperSize,
} from './document-preview/document-preview.tsx';
export {
  GroupedPicker,
  type GroupedPickerBadge,
  type GroupedPickerGroup,
  type GroupedPickerOption,
  type GroupedPickerProps,
} from './grouped-picker/grouped-picker.tsx';
export {
  ImageUploadField,
  type ImageUploadFieldProps,
  type ImageUploadState,
} from './image-upload-field/image-upload-field.tsx';
export {
  type NotePhrase,
  NoteSection,
  type NoteSectionProps,
} from './note-section/note-section.tsx';
export {
  PrescriptionLine,
  type PrescriptionLineAlert,
  type PrescriptionLineBadge,
  PrescriptionLineList,
  type PrescriptionLineProps,
} from './prescription-line/prescription-line.tsx';
export { ToggleChip, type ToggleChipProps } from './toggle-chip/toggle-chip.tsx';
export { UploadRow, type UploadRowProps, type UploadState } from './upload-row/upload-row.tsx';
export {
  Sparkline,
  type SparklineProps,
  type VitalMark,
  VitalTile,
  type VitalTileProps,
} from './vital-tile/vital-tile.tsx';
