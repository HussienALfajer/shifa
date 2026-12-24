// The two small forms of the prescription screen (slice A-08-06; `A08Prescription` state `clinicDrug`;
// spec A-08 criteria 4, 45, 54): a drug the lists do not have, kept for every doctor of the clinic,
// and the lines kept as one's own template. A refusal stands beside its field.
import { DRUG_RULES, PRESCRIPTION_RULES } from '@shifa/contracts';
import type { PrescriptionsKey } from '@shifa/i18n';
import {
  Button,
  Callout,
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
  Input,
} from '@shifa/ui';
import { useRef, useState } from 'react';
import { useShell } from '../../providers.tsx';
import { type ClinicalResult, clinicalResult } from '../data.ts';
import { templateLines } from '../templates/model.ts';
import { type ClinicDrugDraft, ClinicDrugFields, clinicDrugSaid } from './clinic-drug-fields.tsx';
import type { RxTemplate } from './data.ts';
import type { DraftLine, Drug } from './model.ts';
import { useRxText } from './text.ts';

type Refusal = Exclude<ClinicalResult<unknown>, { kind: 'ok' }>;
type Problem = { on: 'name' | 'form'; word: PrescriptionsKey } | null;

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
  const [draft, setDraft] = useState<ClinicDrugDraft>({
    name: searched.slice(0, DRUG_RULES.nameMax),
    strength: '',
    form: 'tablet',
    tradeName: '',
    group: null,
  });
  const [problem, setProblem] = useState<Problem>(null);
  const [busy, setBusy] = useState(false);
  // One command until something is changed: pressed again after a lost answer it adds nothing twice.
  const command = useRef({ id: crypto.randomUUID(), said: '' });

  const save = async () => {
    const said = clinicDrugSaid(draft);
    if (said === null) {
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
        <ClinicDrugFields
          value={draft}
          onChange={(part) => {
            setDraft((d) => ({ ...d, ...part }));
          }}
          error={problem?.on === 'name' ? text(problem.word) : null}
          groupHint={text('clinicDrugGroupHint')}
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
    const said = name.trim();
    if (said === '') {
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
