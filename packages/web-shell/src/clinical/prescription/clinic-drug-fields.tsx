// The fields of a drug of the clinic's own (slices A-08-06, A-08-07; `A08Prescription` state
// `clinicDrug`, `A08ClinicDrugs`; spec A-08 criteria 4, 54): one form from the prescription's search
// and from «أدوية العيادة».
import type { Schemas } from '@shifa/api-client-ts';
import { DRUG_GROUPS_2026_1 } from '@shifa/clinical-templates/drug-groups';
import { DRUG_RULES, DrugForm } from '@shifa/contracts';
import { Combobox, Input, Select } from '@shifa/ui';
import type { ReactNode } from 'react';
import type { DrugForm as Form } from './model.ts';
import { FORM_WORD, useRxText } from './text.ts';

export interface ClinicDrugDraft {
  name: string;
  strength: string;
  form: Form;
  tradeName: string;
  group: string | null;
}

const typed = (text: string) => (text.trim() === '' ? null : text.trim());

/** What the server takes; null without a name. */
export function clinicDrugSaid(
  draft: ClinicDrugDraft,
): Omit<Schemas['AddClinicDrugRequest'], 'commandId'> | null {
  const name = typed(draft.name);
  if (name === null) return null;
  const { form, group } = draft;
  return {
    name,
    strength: typed(draft.strength),
    form,
    tradeName: typed(draft.tradeName),
    group,
  };
}

export function ClinicDrugFields({
  value,
  onChange,
  error,
  groupHint,
  children,
}: {
  value: ClinicDrugDraft;
  onChange: (part: Partial<ClinicDrugDraft>) => void;
  /** Under the name. */
  error: string | null;
  groupHint: string;
  /** What is said of the name, under it. */
  children?: ReactNode;
}) {
  const text = useRxText();
  return (
    <>
      <Input
        label={text('clinicDrugName')}
        dir="auto"
        required
        value={value.name}
        maxLength={DRUG_RULES.nameMax}
        onValueChange={(name) => {
          onChange({ name });
        }}
        {...(error === null ? {} : { error })}
      />
      {children}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Input
          label={text('clinicDrugStrength')}
          dir="auto"
          placeholder="500 mg"
          value={value.strength}
          maxLength={DRUG_RULES.strengthMax}
          onValueChange={(strength) => {
            onChange({ strength });
          }}
        />
        <Select
          label={text('clinicDrugForm')}
          value={value.form}
          items={DrugForm.options.map((f) => ({ value: f, label: text(FORM_WORD[f]) }))}
          onValueChange={(next) => {
            const form = DrugForm.options.find((f) => f === next);
            if (form !== undefined) onChange({ form });
          }}
        />
      </div>
      <Input
        label={text('clinicDrugTrade')}
        dir="auto"
        value={value.tradeName}
        maxLength={DRUG_RULES.tradeNameMax}
        onValueChange={(tradeName) => {
          onChange({ tradeName });
        }}
      />
      <Combobox
        label={text('clinicDrugGroup')}
        placeholder={text('clinicDrugGroupNone')}
        emptyMessage={text('clinicDrugGroupMissing')}
        hint={groupHint}
        value={value.group}
        items={DRUG_GROUPS_2026_1.map((g) => ({ value: g.key, label: g.nameAr }))}
        onValueChange={(group) => {
          onChange({ group });
        }}
      />
    </>
  );
}
