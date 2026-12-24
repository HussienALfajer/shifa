// The components of A-08 (sheets approved by the owner 2026-12-23, A-08-01) as data for the
// design-system bundle: only JSON crosses from a Design canvas into the bundle's React
// (bundle-entry.tsx), so callbacks become local state and actions become flags.
import { useState } from 'react';
import {
  DocumentPreview as CodeDocumentPreview,
  ImageUploadField as CodeImageUploadField,
  PrescriptionLine as CodePrescriptionLine,
  ToggleChip as CodeToggleChip,
  type DocumentPreviewProps,
  type ImageUploadFieldProps,
  PrescriptionLineList,
  type PrescriptionLineProps,
  type ToggleChipProps,
} from '../../src/index.ts';

const nothing = () => undefined;

type LineData = Omit<
  PrescriptionLineProps,
  'index' | 'onMove' | 'onEdit' | 'onRemove' | 'onAcknowledge' | 'children' | 'className'
>;

/** The lines of a prescription; the order is their place. */
export function PrescriptionLine({ lines }: { lines: LineData[] }) {
  return (
    <PrescriptionLineList>
      {lines.map((line, at) => (
        <CodePrescriptionLine
          // The lines never reorder here: their place is their identity.
          key={at}
          {...line}
          index={at + 1}
          onMove={nothing}
          onEdit={nothing}
          onRemove={nothing}
          onAcknowledge={nothing}
        />
      ))}
    </PrescriptionLineList>
  );
}

/** `text` stands on a blank paper; a real one is the template that prints it. */
export function DocumentPreview({
  text = '',
  page = 1,
  ...rest
}: Omit<DocumentPreviewProps, 'children' | 'onPageChange' | 'className'> & { text?: string }) {
  const [shown, setShown] = useState(page);
  return (
    <CodeDocumentPreview {...rest} page={shown} onPageChange={setShown}>
      <div className="h-full p-9 font-print text-500">{text}</div>
    </CodeDocumentPreview>
  );
}

/** The picture is removed when asked; choosing one needs a real page. */
export function ImageUploadField({
  value,
  state,
  ...rest
}: Omit<ImageUploadFieldProps, 'onPick' | 'onRemove' | 'accept' | 'className'>) {
  const [removed, setRemoved] = useState(false);
  return (
    <CodeImageUploadField
      {...rest}
      value={removed ? undefined : value}
      state={removed ? 'empty' : state}
      onPick={nothing}
      onRemove={() => {
        setRemoved(true);
      }}
    />
  );
}

/** Pressing toggles it when `pressed` is given. */
export function ToggleChip({ pressed, ...rest }: Omit<ToggleChipProps, 'onClick' | 'className'>) {
  const [on, setOn] = useState(pressed);
  return (
    <CodeToggleChip
      {...rest}
      pressed={on}
      onClick={() => {
        setOn((was) => (was === undefined ? undefined : !was));
      }}
    />
  );
}
