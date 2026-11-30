// The field panel's parts that depend on the type (slice A-03-10; `A03Fields` states `newText`,
// `newChoice`, `optionsFull`): a choice field's choices in the EditableList with how many charts
// hold each (improvement 8) and its default choice; a text's lengths and value shape (presets or
// a custom expression); a number's range; the default of a text, number or phone, or of yes/no.
import { EditableList, Icon, type IconName, Input, NumberInput, Select } from '@shifa/ui';
import type { ReactNode } from 'react';
import { usePatientText } from '../text.ts';
import type { Draft, Preset } from './field-draft.ts';
import { isChoice } from './field-text.ts';

export function Part({
  icon,
  title,
  children,
}: {
  icon: IconName;
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-4 border-b border-border-default pb-5 last:border-b-0">
      <h3 className="m-0 flex items-center gap-2 text-data leading-heading font-semibold">
        <Icon name={icon} />
        {title}
      </h3>
      {children}
    </section>
  );
}

const asNumber = (value: string) => (value.trim() === '' ? null : Number(value));
const asText = (value: number | null) => (value === null ? '' : String(value));
const PRESETS: readonly Preset[] = ['any', 'digits', 'letters', 'custom'];

export function TypeParts({
  draft,
  set,
  problem,
}: {
  draft: Draft;
  set: (patch: Partial<Draft>) => void;
  /** The error under a control, by its key. */
  problem: (key: string) => string | undefined;
}) {
  const text = usePatientText();
  const choice = isChoice(draft.type);
  const textType = draft.type === 'text' || draft.type === 'long_text';
  const active = draft.options.filter((o) => !o.archived);
  const lengthMax = draft.type === 'text' ? 200 : 2000;

  return (
    <>
      {choice && (
        <Part icon="list" title={text('fieldOptions')}>
          <EditableList
            label={
              draft.label.trim() === ''
                ? text('fieldOptions')
                : text('fieldOptionsOf', { label: draft.label.trim() })
            }
            max={250}
            items={draft.options.map((o) => ({
              id: o.id,
              label: o.label,
              archived: o.archived,
              ...(o.chartCount > 0
                ? {
                    use: text('optionUse', {
                      charts: text('chartsCount', { count: o.chartCount }),
                    }),
                  }
                : {}),
            }))}
            addError={problem('options')}
            onAdd={(label) => {
              set({
                options: [
                  ...draft.options,
                  { id: `new-${crypto.randomUUID()}`, label, archived: false, chartCount: 0 },
                ],
              });
            }}
            onRename={(id, label) => {
              set({ options: draft.options.map((o) => (o.id === id ? { ...o, label } : o)) });
            }}
            onArchive={(id) => {
              set({
                options: id.startsWith('new-')
                  ? draft.options.filter((o) => o.id !== id)
                  : draft.options.map((o) => (o.id === id ? { ...o, archived: true } : o)),
                defaultValue: draft.defaultValue === id ? '' : draft.defaultValue,
              });
            }}
            onRestore={(id) => {
              set({
                options: draft.options.map((o) => (o.id === id ? { ...o, archived: false } : o)),
              });
            }}
            onMove={(id, direction) => {
              const list = [...draft.options];
              const at = list.findIndex((o) => o.id === id);
              const to = direction === 'up' ? at - 1 : at + 1;
              const moved = list[at];
              const there = list[to];
              if (moved === undefined || there === undefined) return;
              list[at] = there;
              list[to] = moved;
              set({ options: list });
            }}
          />
          <Select
            label={text('fieldDefaultChoice')}
            hint={text('fieldDefaultHint')}
            items={[
              { value: 'none', label: text('noDefault') },
              ...active.map((o) => ({ value: o.id, label: o.label })),
            ]}
            value={draft.defaultValue === '' ? 'none' : draft.defaultValue}
            onValueChange={(next) => {
              set({ defaultValue: next === null || next === 'none' ? '' : next });
            }}
          />
        </Part>
      )}
      {(textType || draft.type === 'number') && (
        <Part icon="check" title={text('fieldCheck')}>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {textType ? (
              <>
                <NumberInput
                  label={text('minLength')}
                  min={0}
                  max={lengthMax}
                  value={asNumber(draft.minLength)}
                  onValueChange={(v) => {
                    set({ minLength: asText(v) });
                  }}
                  error={problem('minLength')}
                />
                <NumberInput
                  label={text('maxLength')}
                  min={1}
                  max={lengthMax}
                  value={asNumber(draft.maxLength)}
                  onValueChange={(v) => {
                    set({ maxLength: asText(v) });
                  }}
                  error={problem('maxLength')}
                />
              </>
            ) : (
              <>
                <NumberInput
                  label={text('minValue')}
                  value={asNumber(draft.min)}
                  onValueChange={(v) => {
                    set({ min: asText(v) });
                  }}
                  error={problem('min')}
                />
                <NumberInput
                  label={text('maxValue')}
                  value={asNumber(draft.max)}
                  onValueChange={(v) => {
                    set({ max: asText(v) });
                  }}
                  error={problem('max')}
                />
              </>
            )}
          </div>
          {draft.type === 'text' && (
            <>
              <Select
                label={text('pattern')}
                hint={text('patternHint')}
                items={[
                  { value: 'any', label: text('patternAny') },
                  { value: 'digits', label: text('patternDigits') },
                  { value: 'letters', label: text('patternLetters') },
                  { value: 'custom', label: text('patternCustom') },
                ]}
                value={draft.preset}
                onValueChange={(next) => {
                  const preset = PRESETS.find((p) => p === next);
                  if (preset) set({ preset });
                }}
                error={draft.preset === 'custom' ? undefined : problem('pattern')}
              />
              {draft.preset === 'custom' && (
                <Input
                  label={text('expression')}
                  dir="ltr"
                  maxLength={100}
                  value={draft.expression}
                  onValueChange={(expression) => {
                    set({ expression });
                  }}
                  error={problem('pattern')}
                />
              )}
            </>
          )}
        </Part>
      )}
      {(textType || draft.type === 'number' || draft.type === 'phone') && (
        <Input
          label={text('fieldDefault')}
          hint={text('optional')}
          dir={draft.type === 'number' || draft.type === 'phone' ? 'ltr' : 'auto'}
          value={draft.defaultValue}
          onValueChange={(defaultValue) => {
            set({ defaultValue });
          }}
          error={problem('default')}
        />
      )}
      {draft.type === 'yes_no' && (
        <Select
          label={text('fieldDefault')}
          items={[
            { value: 'none', label: text('noDefault') },
            { value: 'yes', label: text('yes') },
            { value: 'no', label: text('no') },
          ]}
          value={draft.defaultValue === '' ? 'none' : draft.defaultValue}
          onValueChange={(next) => {
            set({ defaultValue: next === 'yes' || next === 'no' ? next : '' });
          }}
        />
      )}
    </>
  );
}
