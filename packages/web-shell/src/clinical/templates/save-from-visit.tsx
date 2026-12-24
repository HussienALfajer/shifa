// «احفظ خطة هذه الزيارة» (slice A-08-07; `A08Templates` state `newFromVisit`; spec A-08 criterion 17): the
// server takes the visit's diagnoses, drugs, advice and booked follow-up, never its note nor whose
// visit it is. Here only the name and whether it is shared; the rest is changed in «قوالبي وباقاتي».
import { BUNDLE_RULES } from '@shifa/contracts';
import { Button, Callout, Checkbox, DialogActions, Input, useToast } from '@shifa/ui';
import { useRef, useState } from 'react';
import { useShell } from '../../providers.tsx';
import { clinicalResult } from '../data.ts';
import { useTemplateText } from './text.ts';

type Problem = 'name' | 'taken' | 'limit' | 'empty' | 'unsaved' | 'failed';

export function SaveFromVisit({
  visitId,
  flush,
  online,
  onSaved,
  onBack,
}: {
  visitId: string;
  /** Saves what is typed on the screen; false when it could not. */
  flush: () => Promise<boolean>;
  online: boolean;
  onSaved: () => void;
  onBack: () => void;
}) {
  const text = useTemplateText();
  const toast = useToast();
  const { shell } = useShell();
  const [name, setName] = useState('');
  const [shared, setShared] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [busy, setBusy] = useState(false);
  const command = useRef({ id: crypto.randomUUID(), said: '' });
  const save = async () => {
    const said = name.trim();
    if (said === '') {
      setProblem('name');
      return;
    }
    const key = JSON.stringify([said, shared]);
    if (command.current.said !== key) command.current = { id: crypto.randomUUID(), said: key };
    setProblem(null);
    setBusy(true);
    if (!(await flush())) {
      setBusy(false);
      setProblem('unsaved');
      return;
    }
    const result = await clinicalResult(() =>
      shell.api.POST('/clinical/bundles', {
        body: { commandId: command.current.id, name: said, shared, fromVisitId: visitId },
      }),
    );
    setBusy(false);
    if (result.kind === 'ok') {
      toast.show({
        type: 'success',
        title: text('saveVisitSaved', { name: said }),
        description: text('saveVisitSavedText'),
      });
      onSaved();
      return;
    }
    if (result.kind === 'noAnswer') setProblem('failed');
    else if (result.code === 'name_taken') setProblem('taken');
    else if (result.code === 'limit_reached') setProblem('limit');
    else setProblem(result.reasons.includes('empty_bundle') ? 'empty' : 'failed');
  };
  const error =
    problem === 'name' ? text('whyName') : problem === 'taken' ? text('bundleNameTaken') : null;
  return (
    <>
      {problem !== null && error === null && (
        <Callout tone={problem === 'failed' ? 'danger' : 'warning'}>
          {problem === 'empty'
            ? text('saveVisitEmpty')
            : problem === 'limit'
              ? text('bundleLimitText')
              : problem === 'unsaved'
                ? text('saveVisitUnsaved')
                : text('saveFailed')}
        </Callout>
      )}
      <Input
        label={text('name')}
        hint={text('nameHint')}
        dir="auto"
        required
        value={name}
        maxLength={BUNDLE_RULES.nameMax}
        onValueChange={setName}
        {...(error === null ? {} : { error })}
      />
      <Checkbox checked={shared} description={text('shareText')} onCheckedChange={setShared}>
        {text('share')}
      </Checkbox>
      {shared && (
        <Callout tone="warning" data-testid="share-warning">
          {text('saveVisitShare')}
        </Callout>
      )}
      <DialogActions>
        <Button variant="secondary" disabled={busy} onClick={onBack}>
          {text('back')}
        </Button>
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
    </>
  );
}
