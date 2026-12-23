// The fields of the history editors, by type (slice A-07-13; `A07History`; spec A-07 criteria 14, 49,
// improvement 15): an allergy with the common agents, a disease from the reviewed list or typed, a
// medicine with «مضاد تخثر», an operation, a family or social note, a pregnancy.
import { DIAGNOSIS_RULES, foldArabic, HISTORY_RULES, matchesWordStart } from '@shifa/contracts';
import {
  Badge,
  Button,
  DatePicker,
  Input,
  Radio,
  RadioGroup,
  SegmentedControl,
  Textarea,
} from '@shifa/ui';
import type { ReactNode } from 'react';
import { useState } from 'react';
import { useSignedIn } from '../../account/data.ts';
import { fullDate } from '../../appointments/time.ts';
import { writesNotes } from '../data.ts';
import { useListSearch } from '../diagnosis/data.ts';
import { SEVERITY_WORD, useClinicalText } from '../text.ts';
import { type FormErrors, flagMatters, type HistoryForm } from './model.ts';
import { useAllergens } from './use-history-writes.ts';

const CHIPS = 8;
const NOT_SAID = 'none';
const SEVERITIES = ['mild', 'moderate', 'severe'] as const;

export interface FieldsProps {
  tenantId: string;
  form: HistoryForm;
  errors: FormErrors;
  /** What the server said of a field, over the form's own. */
  serverError: { on: 'main' | 'expectedDate'; words: string } | null;
  disabled: boolean;
  today: string;
  onChange: (part: Partial<HistoryForm>) => void;
}

/** A row of short answers that fill the field above. */
function Chips({
  label,
  items,
  disabled,
  onPick,
}: {
  label: string;
  items: { key: string; words: string; note?: string }[];
  disabled: boolean;
  onPick: (key: string) => void;
}) {
  if (items.length === 0) return null;
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {items.map(({ key, words, note }) => (
        <Button
          key={key}
          variant="secondary"
          size="sm"
          disabled={disabled}
          onClick={() => {
            onPick(key);
          }}
        >
          {words}
          {note !== undefined && (
            <bdi dir="ltr" className="text-text-muted">
              {' '}
              {note}
            </bdi>
          )}
        </Button>
      ))}
    </div>
  );
}

function AllergyFields({ tenantId, form, disabled, onChange, main }: Parts) {
  const text = useClinicalText();
  const list = useAllergens(tenantId, true).data;
  const typed = form.main.trim();
  const agents = (list?.items ?? [])
    .filter((a) => a.nameAr !== typed && matchesWordStart(a.nameAr, typed))
    .slice(0, CHIPS);
  return (
    <>
      {main({ label: text('historyAgent'), placeholder: text('historyAgentPlaceholder') })}
      <Chips
        label={text('historyAgents')}
        items={agents.map((a) => ({ key: a.nameAr, words: a.nameAr }))}
        disabled={disabled}
        onPick={(agent) => {
          onChange({ main: agent });
        }}
      />
      <Input
        label={text('historyReaction')}
        placeholder={text('historyReactionPlaceholder')}
        dir="auto"
        value={form.reaction}
        maxLength={HISTORY_RULES.detailMax}
        disabled={disabled}
        onValueChange={(reaction) => {
          onChange({ reaction });
        }}
      />
      <div className="flex min-w-0 flex-col gap-2">
        <span className="text-data font-medium">{text('historySeverity')}</span>
        <SegmentedControl
          aria-label={text('historySeverity')}
          value={form.severity ?? NOT_SAID}
          disabled={disabled}
          items={[
            ...SEVERITIES.map((value) => ({ value, label: text(SEVERITY_WORD[value]) })),
            { value: NOT_SAID, label: text('historySeverityNone') },
          ]}
          onValueChange={(value) => {
            onChange({ severity: SEVERITIES.find((s) => s === value) ?? null });
          }}
        />
        {form.severity === 'severe' && (
          <span className="text-caption leading-body text-text-muted">
            {text('historySevereText')}
          </span>
        )}
      </div>
    </>
  );
}

function YearField({
  label,
  form,
  errors,
  disabled,
  onChange,
}: Pick<FieldsProps, 'form' | 'errors' | 'disabled' | 'onChange'> & { label: string }) {
  const text = useClinicalText();
  return (
    <Input
      label={label}
      dir="ltr"
      inputMode="numeric"
      maxLength={4}
      value={form.year}
      disabled={disabled}
      onValueChange={(typed) => {
        // «٢٠١٩» typed on an Arabic keyboard is 2019.
        onChange({ year: foldArabic(typed).replace(/\D/g, '') });
      }}
      {...(errors.year === undefined ? {} : { error: text(errors.year) })}
    />
  );
}

function DiseaseFields({ form, errors, said, disabled, onChange }: Parts) {
  const text = useClinicalText();
  // The list's search is the doctor's; hidden until its clinical review, a disease is typed.
  const doctor = writesNotes(useSignedIn());
  const [live, setLive] = useState(true);
  const search = useListSearch(null, doctor && live, () => {
    setLive(false);
  });
  const found = form.listed === null ? (search.found ?? []).slice(0, CHIPS) : [];
  return (
    <>
      <Input
        label={text('historyDisease')}
        hint={text(doctor && live ? 'historyDiseaseHint' : 'historyDiseaseFree')}
        required
        dir="auto"
        value={form.main}
        maxLength={DIAGNOSIS_RULES.textMax}
        disabled={disabled}
        onValueChange={(main) => {
          onChange({ main, listed: null });
          search.type(main);
        }}
        {...(said === null ? {} : { error: said })}
      />
      {form.listed !== null && (
        <span className="flex flex-wrap items-center gap-2 text-caption text-text-muted">
          <Badge tone="brand" icon="check">
            {text('historyFromList')}
          </Badge>
          <bdi dir="ltr">{form.listed.code}</bdi>
        </span>
      )}
      <Chips
        label={text('historyFound')}
        items={found.map((d) => ({ key: d.code, words: d.nameAr, note: d.code }))}
        disabled={disabled}
        onPick={(code) => {
          const item = found.find((d) => d.code === code);
          if (!item) return;
          const { codeSystem, codeVersion, nameAr, nameEn, listVersion, lateral } = item;
          onChange({
            main: nameAr,
            listed: { codeSystem, codeVersion, code, nameAr, nameEn, listVersion, lateral },
          });
        }}
      />
      <span role="status" className="sr-only">
        {found.length > 0 ? text('historyFoundCount', { count: found.length }) : ''}
      </span>
      <YearField
        label={text('historySinceYear')}
        form={form}
        errors={errors}
        disabled={disabled}
        onChange={onChange}
      />
    </>
  );
}

function YesNo({
  label,
  hint,
  value,
  disabled,
  onChange,
}: {
  label: string;
  hint: string;
  value: boolean;
  disabled: boolean;
  onChange: (value: boolean) => void;
}) {
  const text = useClinicalText();
  return (
    <RadioGroup
      label={label}
      hint={hint}
      orientation="horizontal"
      value={value ? 'yes' : 'no'}
      disabled={disabled}
      onValueChange={(next) => {
        onChange(next === 'yes');
      }}
    >
      <Radio value="yes">{text('historyYes')}</Radio>
      <Radio value="no">{text('historyNo')}</Radio>
    </RadioGroup>
  );
}

type Main = (field: { label: string; placeholder?: string }) => ReactNode;
/** `said`: the main field's error in words. */
type Parts = FieldsProps & { main: Main; said: string | null };

export function EditorFields(props: FieldsProps) {
  const text = useClinicalText();
  const { form, errors, serverError, disabled, today, onChange } = props;
  const errorOf = (field: 'main' | 'expectedDate') => {
    if (serverError?.on === field) return serverError.words;
    const key = errors[field];
    return key === undefined ? null : text(key);
  };
  const said = errorOf('main');
  const expected = errorOf('expectedDate');
  const main: Main = ({ label, placeholder }) => (
    <Input
      label={label}
      required
      dir="auto"
      value={form.main}
      maxLength={HISTORY_RULES.nameMax}
      disabled={disabled}
      onValueChange={(value) => {
        onChange({ main: value });
      }}
      {...(placeholder === undefined ? {} : { placeholder })}
      {...(said === null ? {} : { error: said })}
    />
  );
  const parts: Parts = { ...props, main, said };
  return (
    <>
      {form.type === 'allergy' && <AllergyFields {...parts} />}
      {form.type === 'chronic' && <DiseaseFields {...parts} />}
      {form.type === 'medication' && (
        <>
          {main({ label: text('historyMedicine') })}
          <Input
            label={text('historyDose')}
            placeholder={text('historyDosePlaceholder')}
            dir="auto"
            value={form.dose}
            maxLength={HISTORY_RULES.detailMax}
            disabled={disabled}
            onValueChange={(dose) => {
              onChange({ dose });
            }}
          />
          <YesNo
            label={text('anticoagulant')}
            hint={text('historyAnticoagulantHint')}
            value={form.anticoagulant}
            disabled={disabled}
            onChange={(anticoagulant) => {
              onChange({ anticoagulant });
            }}
          />
        </>
      )}
      {form.type === 'surgery' && (
        <>
          {main({ label: text('historyOperation') })}
          <YearField
            label={text('historyOperationYear')}
            form={form}
            errors={errors}
            disabled={disabled}
            onChange={onChange}
          />
        </>
      )}
      {(form.type === 'family' || form.type === 'social') && (
        <Textarea
          label={text('historyNote')}
          required
          dir="auto"
          value={form.main}
          maxLength={HISTORY_RULES.noteMax}
          disabled={disabled}
          onValueChange={(value) => {
            onChange({ main: value });
          }}
          {...(said === null ? {} : { error: said })}
        />
      )}
      {form.type === 'pregnancy' && (
        <>
          <DatePicker
            label={text('historyExpected')}
            required
            value={form.expectedDate}
            min={today}
            disabled={disabled}
            onValueChange={(expectedDate) => {
              onChange({ expectedDate });
            }}
            {...(expected === null ? {} : { error: expected })}
          />
          {form.expectedDate !== null && (
            <span className="text-caption leading-body text-text-muted">
              {text('historyExpectedText', { date: fullDate(form.expectedDate) })}
            </span>
          )}
        </>
      )}
      {flagMatters(form) && (
        <YesNo
          label={text('historyFlag')}
          hint={text('historyFlagHint')}
          value={form.flagged}
          disabled={disabled}
          onChange={(flagged) => {
            onChange({ flagged });
          }}
        />
      )}
    </>
  );
}
