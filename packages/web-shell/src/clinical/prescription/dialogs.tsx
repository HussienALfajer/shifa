// The two small forms of the prescription screen (slice A-08-06; `A08Prescription` state `clinicDrug`;
// spec A-08 criteria 4, 45, 54): a drug the lists do not have, kept for every doctor of the clinic,
// and the lines kept as one's own template. A refusal stands beside its field.
import { DRUG_GROUPS_2026_1 } from '@shifa/clinical-templates/drug-groups';
import { DRUG_RULES, DrugForm, PRESCRIPTION_RULES } from '@shifa/contracts';
import type { PrescriptionsKey } from '@shifa/i18n';
import {
  Button,
  Callout,
  Combobox,
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
  Input,
  Select,
} from '@shifa/ui';
import { useRef, useState } from 'react';
import { useShell } from '../../providers.tsx';
import { type ClinicalResult, clinicalResult } from '../data.ts';
import type { RxTemplate } from './data.ts';
import { type DraftLine, type Drug, type DrugForm as Form, inputOf } from './model.ts';
import { FORM_WORD, useRxText } from './text.ts';

type Refusal = Exclude<ClinicalResult<unknown>, { kind: 'ok' }>;
type Problem = { on: 'name' | 'form'; word: PrescriptionsKey } | null;

const typed = (text: string) => (text.trim() === '' ? null : text.trim());

function drugProblem(result: Refusal): Problem {
  if (result.kind === 'refused') {
    if (result.code === 'duplicate_drug') {
      const archived = result.error.drug?.state === 'archived';
      return { on: 'name', word: archived ? 'clinicDrugArchived' : 'clinicDrugExists' };
    }
    if (result.code === 'limit_reached') return { on: 'form', word: 'clinicDrugLimit' };
  }
  return { on: 'form', word: 'clinicDrugFailed' };
}

export function ClinicDrugDialog({
  name: searched,
  online,
  onAdded,
  onClose,
}: {
  /** What was searched for. */
  name: string;
  online: boolean;
  onAdded: (drug: Drug) => void;
  onClose: () => void;
}) {
  const text = useRxText();
  const { shell } = useShell();
  const [name, setName] = useState(searched.slice(0, DRUG_RULES.nameMax));
  const [strength, setStrength] = useState('');
  const [form, setForm] = useState<Form>('tablet');
  const [tradeName, setTradeName] = useState('');
  const [group, setGroup] = useState<string | null>(null);
  const [problem, setProblem] = useState<Problem>(null);
  const [busy, setBusy] = useState(false);
  // One command until something is changed: pressed again after a lost answer it adds nothing twice.
  const command = useRef({ id: crypto.randomUUID(), said: '' });

  const save = async () => {
    const said = {
      name: typed(name) ?? '',
      strength: typed(strength),
      form,
      tradeName: typed(tradeName),
      group,
    };
    if (said.name === '') {
      setProblem({ on: 'name', word: 'clinicDrugNameMissing' });
      return;
    }
    const key = JSON.stringify(said);
    if (command.current.said !== key) command.current = { id: crypto.randomUUID(), said: key };
    setProblem(null);
    setBusy(true);
    const result = await clinicalResult(() =>
      shell.api.POST('/clinical/clinic-drugs', {
        body: { commandId: command.current.id, ...said },
      }),
    );
    setBusy(false);
    if (result.kind === 'ok') onAdded(result.value.drug);
    else setProblem(drugProblem(result));
  };

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
    >
      <DialogContent title={text('clinicDrugTitle')} description={text('clinicDrugText')}>
        {problem?.on === 'form' && <Callout tone="danger">{text(problem.word)}</Callout>}
        <Input
          label={text('clinicDrugName')}
          dir="auto"
          required
          value={name}
          maxLength={DRUG_RULES.nameMax}
          onValueChange={setName}
          {...(problem?.on === 'name' ? { error: text(problem.word) } : {})}
        />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Input
            label={text('clinicDrugStrength')}
            dir="auto"
            placeholder="500 mg"
            value={strength}
            maxLength={DRUG_RULES.strengthMax}
            onValueChange={setStrength}
          />
          <Select
            label={text('clinicDrugForm')}
            value={form}
            items={DrugForm.options.map((f) => ({ value: f, label: text(FORM_WORD[f]) }))}
            onValueChange={(value) => {
              const next = DrugForm.options.find((f) => f === value);
              if (next !== undefined) setForm(next);
            }}
          />
        </div>
        <Input
          label={text('clinicDrugTrade')}
          dir="auto"
          value={tradeName}
          maxLength={DRUG_RULES.tradeNameMax}
          onValueChange={setTradeName}
        />
        <Combobox
          label={text('clinicDrugGroup')}
          placeholder={text('clinicDrugGroupNone')}
          emptyMessage={text('clinicDrugGroupMissing')}
          hint={text('clinicDrugGroupHint')}
          value={group}
          items={DRUG_GROUPS_2026_1.map((g) => ({ value: g.key, label: g.nameAr }))}
          onValueChange={setGroup}
        />
        <DialogActions>
          <DialogClose>{text('cancel')}</DialogClose>
          <Button
            variant="primary"
            startIcon="plus"
            loading={busy}
            disabled={!online}
            onClick={save}
          >
            {text('clinicDrugAdd')}
          </Button>
        </DialogActions>
      </DialogContent>
    </Dialog>
  );
}

function templateProblem(result: Refusal): Problem {
  if (result.kind === 'refused') {
    if (result.code === 'name_taken') return { on: 'name', word: 'templateNameTaken' };
    if (result.code === 'limit_reached') return { on: 'form', word: 'templateLimit' };
  }
  return { on: 'form', word: 'templateFailed' };
}

/** What a template keeps of the lines: free text without its words is not one. */
export const templateLines = (lines: readonly DraftLine[]) =>
  lines.flatMap((line) => {
    const input = inputOf(line);
    if (input === null) return [];
    const { drug, freeText, dose, quantity, note } = input;
    return [{ drug, freeText, dose, quantity, note }];
  });

export function TemplateDialog({
  lines,
  online,
  onSaved,
  onClose,
}: {
  lines: readonly DraftLine[];
  online: boolean;
  onSaved: (template: RxTemplate) => void;
  onClose: () => void;
}) {
  const text = useRxText();
  const { shell } = useShell();
  const [name, setName] = useState('');
  const [problem, setProblem] = useState<Problem>(null);
  const [busy, setBusy] = useState(false);
  const command = useRef({ id: crypto.randomUUID(), said: '' });
  const save = async () => {
    const said = typed(name);
    if (said === null) {
      setProblem({ on: 'name', word: 'templateNameMissing' });
      return;
    }
    if (command.current.said !== said) command.current = { id: crypto.randomUUID(), said };
    setProblem(null);
    setBusy(true);
    const result = await clinicalResult(() =>
      shell.api.POST('/me/prescription-templates', {
        body: { commandId: command.current.id, name: said, lines: templateLines(lines) },
      }),
    );
    setBusy(false);
    if (result.kind === 'ok') onSaved(result.value);
    else setProblem(templateProblem(result));
  };
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
    >
      <DialogContent title={text('templateTitle')} description={text('templateText')}>
        {problem?.on === 'form' && <Callout tone="danger">{text(problem.word)}</Callout>}
        <Input
          label={text('templateName')}
          dir="auto"
          required
          value={name}
          maxLength={PRESCRIPTION_RULES.templateNameMax}
          hint={text('templateNameHint')}
          onValueChange={setName}
          {...(problem?.on === 'name' ? { error: text(problem.word) } : {})}
        />
        <DialogActions>
          <DialogClose>{text('cancel')}</DialogClose>
          <Button
            variant="primary"
            startIcon="check"
            loading={busy}
            disabled={!online}
            onClick={save}
          >
            {text('templateConfirm')}
          </Button>
        </DialogActions>
      </DialogContent>
    </Dialog>
  );
}
