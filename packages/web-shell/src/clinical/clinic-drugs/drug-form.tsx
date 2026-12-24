// «دواء جديد للعيادة» and «تعديل الدواء» (slice A-08-07; `A08ClinicDrugs` states `add`, `similar`,
// `duplicate`, `dupOff`, `edit`; spec A-08 criteria 4, 54). One the platform's list has is said while
// its name is typed; one in the archive is brought back in a press rather than added twice.
import type { TemplatesKey } from '@shifa/i18n';
import { Button, Callout, Dialog, DialogActions, DialogClose, DialogContent } from '@shifa/ui';
import { useRef, useState } from 'react';
import { useShell } from '../../providers.tsx';
import { clinicalResult } from '../data.ts';
import {
  type ClinicDrugDraft,
  ClinicDrugFields,
  clinicDrugSaid,
} from '../prescription/clinic-drug-fields.tsx';
import { drugWords } from '../prescription/model.ts';
import { FORM_WORD, useRxText } from '../prescription/text.ts';
import { useTemplateText } from '../templates/text.ts';
import { type ClinicDrug, changeClinicDrug, searchClinicDrugs, useSimilar } from './data.ts';

type Problem =
  | { on: 'name' | 'form'; word: TemplatesKey }
  /** In the archive; null: not this member's to bring back. */
  | { on: 'archive'; held: ClinicDrug | null };

const EMPTY: ClinicDrugDraft = {
  name: '',
  strength: '',
  form: 'tablet',
  tradeName: '',
  group: null,
};

const draftOf = ({ drug }: ClinicDrug): ClinicDrugDraft => ({
  name: drug.nameLatin ?? drug.nameAr ?? '',
  strength: drug.strength ?? '',
  form: drug.form,
  tradeName: drug.tradeNames[0] ?? '',
  group: drug.group,
});

export function DrugForm({
  edited,
  name: searched,
  online,
  onSaved,
  onClose,
}: {
  /** Null: a new one. */
  edited: ClinicDrug | null;
  /** What was searched for, of a new one. */
  name: string;
  online: boolean;
  onSaved: (drug: ClinicDrug, how: 'saved' | 'restored') => void;
  onClose: () => void;
}) {
  const text = useTemplateText();
  const rx = useRxText();
  const { shell } = useShell();
  const [draft, setDraft] = useState(() =>
    edited === null ? { ...EMPTY, name: searched } : draftOf(edited),
  );
  const [problem, setProblem] = useState<Problem | null>(null);
  const [busy, setBusy] = useState(false);
  const command = useRef({ id: crypto.randomUUID(), said: '' });
  const similar = useSimilar(draft.name, edited === null && online);

  const save = async () => {
    const said = clinicDrugSaid(draft);
    if (said === null) {
      setProblem({ on: 'name', word: 'whyName' });
      return;
    }
    const key = JSON.stringify(said);
    if (command.current.said !== key) command.current = { id: crypto.randomUUID(), said: key };
    setProblem(null);
    setBusy(true);
    const result = await (edited === null
      ? clinicalResult(() =>
          shell.api.POST('/clinical/clinic-drugs', {
            body: { commandId: command.current.id, ...said },
          }),
        )
      : changeClinicDrug(shell.api, edited.drug.id, { expectVersion: edited.version, ...said }));
    if (result.kind === 'ok') {
      onSaved(result.value, 'saved');
      return;
    }
    let next: Problem = { on: 'form', word: 'saveFailed' };
    if (result.kind === 'refused') {
      const { code, error } = result;
      if (code === 'duplicate_drug' && error.drug?.state === 'archived') {
        // Its version, and whether it is this member's to bring back, are in the archive's list.
        const { id } = error.drug;
        const archive = await searchClinicDrugs(shell.api, {
          query: said.name,
          state: 'archived',
          cursor: null,
        });
        const held =
          archive.kind === 'ok' ? archive.value.items.find((d) => d.drug.id === id) : undefined;
        next = {
          on: 'archive',
          held: held?.allowed.includes('archive_drug') === true ? held : null,
        };
      } else if (code === 'duplicate_drug') next = { on: 'name', word: 'drugDuplicate' };
      else if (code === 'limit_reached') next = { on: 'form', word: 'drugLimit' };
      else if (code === 'stale' || result.status === 404) next = { on: 'form', word: 'drugStale' };
      else if (result.status === 403) next = { on: 'form', word: 'drugForbidden' };
    }
    setProblem(next);
    setBusy(false);
  };

  const restore = async (held: ClinicDrug) => {
    setBusy(true);
    const result = await changeClinicDrug(shell.api, held.drug.id, {
      expectVersion: held.version,
      state: 'active',
    });
    if (result.kind === 'ok') onSaved(result.value, 'restored');
    else {
      setProblem({ on: 'form', word: 'changeFailed' });
      setBusy(false);
    }
  };

  const nameError =
    problem?.on === 'name'
      ? text(problem.word)
      : problem?.on === 'archive'
        ? text(problem.held === null ? 'drugDuplicateArchivedOther' : 'drugDuplicateArchived')
        : null;
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
    >
      <DialogContent
        className="w-(--shifa-width-140)"
        title={text(edited === null ? 'drugNewTitle' : 'drugEditTitle')}
        description={text(edited === null ? 'drugNewText' : 'drugEditText')}
      >
        {problem?.on === 'form' && <Callout tone="danger">{text(problem.word)}</Callout>}
        <ClinicDrugFields
          value={draft}
          onChange={(part) => {
            setProblem(null);
            setDraft((d) => ({ ...d, ...part }));
          }}
          error={nameError}
          groupHint={text(draft.group === null ? 'groupUnknown' : 'groupKnown')}
        >
          {problem?.on === 'archive' && problem.held !== null && (
            <div>
              <Button
                startIcon="check"
                loading={busy}
                disabled={!online}
                onClick={() => (problem.held === null ? undefined : restore(problem.held))}
              >
                {text('drugRestore')}
              </Button>
            </div>
          )}
          {similar.length > 0 && nameError === null && (
            <Callout data-testid="drug-similar" tone="info" title={text('similarTitle')}>
              {text('similarText', {
                list: similar.map((d) => `${drugWords(d)} ${rx(FORM_WORD[d.form])}`).join('، '),
              })}
            </Callout>
          )}
        </ClinicDrugFields>
        <DialogActions>
          <DialogClose>{text('back')}</DialogClose>
          <Button
            variant="primary"
            startIcon="check"
            loading={busy}
            disabled={!online}
            onClick={save}
          >
            {text('save')}
          </Button>
        </DialogActions>
      </DialogContent>
    </Dialog>
  );
}
