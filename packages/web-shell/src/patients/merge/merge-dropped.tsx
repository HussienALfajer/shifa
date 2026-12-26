// What a merge deletes (spec A-03 criterion 8; audit PAT-05): the clinic fields that hold another
// value in the chart merged away, both values shown, and how many more the member may not see. Said
// beside the comparison and again in the question, for the merge cannot be undone.
import { Callout, DescriptionList } from '@shifa/ui';
import { fieldValueText } from '../chart/field-value.ts';
import { type PatientText, usePatientText } from '../text.ts';
import type { MergePreview } from './merge-text.ts';

export function MergeDropped({ preview }: { preview: MergePreview }) {
  const text = usePatientText();
  const { keep, other, fieldsDropped, fieldsDroppedHidden } = preview;
  if (fieldsDropped.length === 0 && fieldsDroppedHidden === 0) return null;
  const numbers = { keep: keep.fileNumber, other: other.fileNumber };
  return (
    <>
      <Callout tone="warning" title={text('mergeDroppedTitle', numbers)}>
        {[
          ...(fieldsDropped.length > 0 ? [text('mergeDroppedText', numbers)] : []),
          ...(fieldsDroppedHidden > 0
            ? [text('mergeDroppedHidden', { count: fieldsDroppedHidden })]
            : []),
        ].join(' ')}
      </Callout>
      {fieldsDropped.length > 0 && (
        <DescriptionList
          aria-label={text('mergeDroppedList')}
          sections={[
            {
              id: 'dropped',
              rows: fieldsDropped.map((field) => ({
                id: field.other.key,
                label: field.other.label,
                value: text('mergeDroppedValue', {
                  kept: fieldValueText(text, field.keep),
                  dropped: fieldValueText(text, field.other),
                }),
                ...(field.other.sensitive
                  ? { badge: { label: text('sensitive'), tone: 'warning', icon: 'eye' } }
                  : {}),
              })),
            },
          ]}
        />
      )}
    </>
  );
}

/** The question's words: what stays, and by name what is deleted. */
export function mergeQuestion(text: PatientText, preview: MergePreview): string {
  const { keep, other, fieldsDropped, fieldsDroppedHidden } = preview;
  const numbers = { keep: keep.fileNumber, other: other.fileNumber };
  const labels = fieldsDropped.map((field) => field.other.label).join('، ');
  return [
    text('mergeAskText', numbers),
    ...(labels === '' ? [] : [text('mergeAskDropped', { ...numbers, labels })]),
    ...(fieldsDroppedHidden > 0
      ? [text('mergeDroppedHidden', { count: fieldsDroppedHidden })]
      : []),
  ].join(' ');
}
