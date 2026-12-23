// The components of A-07 (sheets approved by the owner 2026-12-16, A-07-01) as data for the
// design-system bundle: only JSON crosses from a Design canvas into the bundle's React
// (bundle-entry.tsx), so callbacks become local state and actions become flags. DecimalField,
// VitalTile and AttachmentThumb cross as they are.
import { useState } from 'react';
import {
  AlertChipList,
  type AlertChipListProps,
  type AlertChipProps,
  Callout,
  AlertChip as CodeAlertChip,
  GroupedPicker as CodeGroupedPicker,
  NoteSection as CodeNoteSection,
  UploadRow as CodeUploadRow,
  type GroupedPickerProps,
  type NoteSectionProps,
  type UploadRowProps,
} from '../../src/index.ts';

const nothing = () => undefined;

/** One chip, or with `alerts` the patient's list. */
export type AlertChipData = Omit<AlertChipProps, 'onSelect'> | Omit<AlertChipListProps, 'onSelect'>;

export function AlertChip(props: AlertChipData) {
  return 'alerts' in props ? <AlertChipList {...props} /> : <CodeAlertChip {...props} />;
}

export type GroupedPickerData = Omit<
  GroupedPickerProps,
  'query' | 'onQueryChange' | 'onSelect' | 'freeText' | 'notice' | 'emptyState' | 'hint'
> & {
  hint?: string;
  freeText?: { label: string; description?: string };
  /** A warning between the field and the list (offline). */
  notice?: { title: string; text: string };
};

export function GroupedPicker({ freeText, notice, ...rest }: GroupedPickerData) {
  return (
    <CodeGroupedPicker
      {...rest}
      onSelect={nothing}
      {...(freeText === undefined ? {} : { freeText: { ...freeText, onSelect: nothing } })}
      {...(notice === undefined
        ? {}
        : {
            notice: (
              <Callout tone="warning" icon="wifi-slash" title={notice.title}>
                {notice.text}
              </Callout>
            ),
          })}
    />
  );
}

export type NoteSectionData = Omit<
  NoteSectionProps,
  | 'value'
  | 'onValueChange'
  | 'onCopyPrevious'
  | 'onPhrase'
  | 'copied'
  | 'textareaRef'
  | 'hint'
  | 'error'
> & {
  value?: string;
  hint?: string;
  error?: string;
  /** Shows «نفس الزيارة السابقة». */
  copyPrevious?: boolean;
  /** Where a copied text came from. */
  copied?: string;
};

export function NoteSection({ value = '', copyPrevious, copied, ...rest }: NoteSectionData) {
  const [text, setText] = useState(value);
  const [source, setSource] = useState(copied);
  return (
    <CodeNoteSection
      {...rest}
      value={text}
      onValueChange={(next) => {
        setText(next);
        setSource(undefined);
      }}
      onPhrase={(id, { start, end }) => {
        const phrase = rest.phrases?.find((entry) => entry.id === id)?.label ?? '';
        setText(`${text.slice(0, start)}${phrase}${text.slice(end)}`);
      }}
      {...(copyPrevious === true ? { onCopyPrevious: nothing } : {})}
      {...(source === undefined
        ? {}
        : {
            copied: {
              text: source,
              onUndo: () => {
                setText('');
                setSource(undefined);
              },
            },
          })}
    />
  );
}

export type UploadRowData = Omit<UploadRowProps, 'onRetry' | 'onRemove' | 'onRotate'>;

export function UploadRow(props: UploadRowData) {
  return (
    <CodeUploadRow
      {...props}
      onRetry={nothing}
      onRotate={nothing}
      {...(props.state === 'done' ? {} : { onRemove: nothing })}
    />
  );
}
