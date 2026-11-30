// «حقول العيادة» in the registration form (slice A-03-09; contract row "Clinic fields"): one
// control per field by its type, grouped by section in order, read-only where the member may not
// edit it, with the line that these fields are not for clinical data (criterion 14). Values are
// checked with the shared validator before sending and by the server again (criterion 16).
import {
  Checkbox,
  DatePicker,
  Input,
  MultiCombobox,
  NumberInput,
  Select,
  Textarea,
} from '@shifa/ui';
import type { FormField } from '../data.ts';
import { usePatientText } from '../text.ts';
import type { FieldValue } from './draft.ts';
import { Section } from './sections.tsx';

function bySection(fields: readonly FormField[]): [string, FormField[]][] {
  const groups = new Map<string, FormField[]>();
  for (const f of fields) groups.set(f.section, [...(groups.get(f.section) ?? []), f]);
  return [...groups].map(([title, list]) => [title, [...list].sort((a, b) => a.order - b.order)]);
}

function Control({
  field,
  value,
  onChange,
  error,
}: {
  field: FormField;
  value: FieldValue | null | undefined;
  onChange: (next: FieldValue | null) => void;
  error: string | undefined;
}) {
  const text = usePatientText();
  const common = {
    label: field.label,
    required: field.required,
    disabled: !field.editable,
    error,
  };
  const str = typeof value === 'string' ? value : '';
  switch (field.type) {
    case 'long_text':
      return (
        <Textarea
          {...common}
          value={str}
          onValueChange={(v) => {
            onChange(v === '' ? null : v);
          }}
        />
      );
    case 'number':
      return (
        <NumberInput
          {...common}
          value={typeof value === 'number' ? value : null}
          {...(field.validation.min === null ? {} : { min: field.validation.min })}
          {...(field.validation.max === null ? {} : { max: field.validation.max })}
          onValueChange={onChange}
        />
      );
    case 'date':
      return (
        <DatePicker
          {...common}
          value={str === '' ? null : str}
          onValueChange={(v) => {
            onChange(v);
          }}
        />
      );
    case 'single_choice':
      return (
        <Select
          {...common}
          placeholder={text('choose')}
          items={field.options.map((o) => ({ value: o.id, label: o.label }))}
          value={str === '' ? null : str}
          onValueChange={(v) => {
            onChange(v);
          }}
        />
      );
    case 'multi_choice':
      return (
        <MultiCombobox
          label={field.label}
          disabled={!field.editable}
          error={error}
          emptyMessage={text('choiceEmpty')}
          items={field.options.map((o) => ({ value: o.id, label: o.label }))}
          value={Array.isArray(value) ? value : []}
          onValueChange={(v) => {
            onChange(v.length === 0 ? null : v);
          }}
        />
      );
    case 'yes_no':
      return (
        <Checkbox
          checked={value === true}
          disabled={!field.editable}
          error={error}
          onCheckedChange={(v) => {
            onChange(v);
          }}
        >
          {field.label}
        </Checkbox>
      );
    case 'phone':
      return (
        <Input
          {...common}
          type="tel"
          dir="ltr"
          value={str}
          onValueChange={(v) => {
            onChange(v === '' ? null : v);
          }}
        />
      );
    case 'text': {
      const v = field.validation;
      const hint =
        v.minLength !== null && v.maxLength !== null
          ? text('lengthBetween', { min: v.minLength, max: v.maxLength })
          : undefined;
      return (
        <Input
          {...common}
          dir="auto"
          {...(v.maxLength === null ? {} : { maxLength: v.maxLength })}
          value={str}
          hint={hint}
          onValueChange={(next) => {
            onChange(next === '' ? null : next);
          }}
        />
      );
    }
  }
}

export function CustomFields({
  fields,
  values,
  problems,
  onChange,
}: {
  fields: readonly FormField[];
  values: Record<string, FieldValue | null>;
  problems: Record<string, string> | undefined;
  onChange: (key: string, value: FieldValue | null) => void;
}) {
  const text = usePatientText();
  if (fields.length === 0) return null;
  return (
    <Section
      icon="file-text"
      title={text('secFields')}
      aside={<span className="text-caption text-text-muted">{text('fieldsBy')}</span>}
    >
      <p className="m-0 text-caption leading-body text-text-muted">{text('fieldsNotClinical')}</p>
      {bySection(fields).map(([title, list]) => (
        <div key={title} className="flex flex-col gap-3">
          <h4 className="m-0 text-label-sm leading-heading font-semibold text-text-muted">
            {title}
          </h4>
          {list.map((f) => (
            <Control
              key={f.key}
              field={f}
              value={values[f.key]}
              onChange={(next) => {
                onChange(f.key, next);
              }}
              error={problems?.[f.key] === undefined ? undefined : text('errField')}
            />
          ))}
        </div>
      ))}
    </Section>
  );
}
