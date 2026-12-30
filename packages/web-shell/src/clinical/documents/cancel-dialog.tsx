// «ألغِها» (slice A-08-06; `A08Documents` states `cancelAsk`, `rxMeds`; spec A-08 criteria 12, 35, 36,
// 49, 50; OD-262): a cancelled document stays in the chart with its number and its reason. Written for
// another person, nothing of it is copied into a replacement. The same request goes again after a
// lost answer.
import { PRESCRIPTION_RULES } from '@shifa/contracts';
import type { DocumentsKey } from '@shifa/i18n';
import { Button, Callout, Checkbox, Dialog, DialogContent, Textarea, ToggleChip } from '@shifa/ui';
import { useRef, useState } from 'react';
import { useOnline } from '../../appointments/book/use-booking.ts';
import { useShell } from '../../providers.tsx';
import { clinicalResult } from '../data.ts';
import { oneLine } from '../prescription/model.ts';
import type { CancelRequest, DocumentView } from './data.ts';
import { type DocumentHead, documentTitle, drugsLine, useDocumentText } from './text.ts';

interface Chip {
  word: DocumentsKey;
  reasonKey: CancelRequest['reasonKey'];
}
const PATIENT: Chip = { word: 'cancelPatient', reasonKey: 'wrong_patient' };
const CONTENT: Chip = { word: 'reasonWrongContent', reasonKey: 'wrong_content' };
const CHIPS: Readonly<Record<DocumentHead['kind'], readonly Chip[]>> = {
  prescription: [
    { word: 'cancelDose', reasonKey: 'wrong_content' },
    { word: 'cancelDrug', reasonKey: 'wrong_content' },
    PATIENT,
  ],
  sick_leave: [{ word: 'reasonWrongDates', reasonKey: 'wrong_dates' }, CONTENT, PATIENT],
  medical_report: [CONTENT, PATIENT],
  referral: [CONTENT, PATIENT],
  dental_chart: [CONTENT, PATIENT],
  // The server offers no cancelling of it: it ends with its plan.
  dental_offer: [],
  // Nor of this one: it is cancelled as a consent (B-02-09).
  dental_consent: [],
};

export interface Cancelled {
  document: DocumentHead;
  /** The replacement's draft. */
  draftId: string | null;
}

export function CancelDialog({
  view,
  onCancelled,
  onStale,
  onClose,
}: {
  view: DocumentView;
  onCancelled: (cancelled: Cancelled) => void;
  /** Cancelled elsewhere meanwhile: it is read again. */
  onStale: () => void;
  onClose: () => void;
}) {
  const { shell } = useShell();
  const online = useOnline();
  const { document, medicationsAdded } = view;
  const text = useDocumentText(document.kind);
  const chips = CHIPS[document.kind];
  const [why, setWhy] = useState('');
  const [ending, setEnding] = useState(false);
  const [missing, setMissing] = useState(false);
  const [busy, setBusy] = useState<'replace' | 'only' | null>(null);
  const [problem, setProblem] = useState<DocumentsKey | null>(null);
  const command = useRef({ id: '', said: '' });
  const said = oneLine(why).trim();
  const chip = chips.find(({ word }) => text(word) === said);
  const wrongPatient = chip?.reasonKey === 'wrong_patient';

  const cancel = async (replace: boolean) => {
    if (said === '') {
      setMissing(true);
      return;
    }
    const body = {
      reasonKey: chip?.reasonKey ?? ('other' as const),
      note: wrongPatient ? null : said,
      endMedications: ending && medicationsAdded.length > 0,
      replace,
    };
    const key = JSON.stringify(body);
    if (command.current.said !== key) command.current = { id: crypto.randomUUID(), said: key };
    setProblem(null);
    setBusy(replace ? 'replace' : 'only');
    const result = await clinicalResult(() =>
      shell.api.POST('/clinical/documents/{id}/cancel', {
        params: { path: { id: document.id } },
        body: { commandId: command.current.id, ...body },
      }),
    );
    setBusy(null);
    if (result.kind === 'ok') onCancelled(result.value);
    else if (result.kind === 'noAnswer') setProblem('cancelLost');
    else if (result.code === 'already_cancelled') onStale();
    else setProblem(result.code === 'patient_archived' ? 'cancelArchived' : 'cancelRefused');
  };

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && busy === null) onClose();
      }}
    >
      <DialogContent
        title={text('cancelTitle', { title: documentTitle(text, document) })}
        description={text('cancelText')}
        closeLabel={text('close')}
      >
        {problem !== null && <Callout tone="danger">{text(problem)}</Callout>}
        <Textarea
          label={text('cancelReason')}
          dir="auto"
          required
          rows={2}
          value={why}
          maxLength={PRESCRIPTION_RULES.cancelNoteMax}
          error={missing && said === '' ? text('cancelReasonMissing') : undefined}
          onValueChange={setWhy}
        />
        <div role="group" aria-label={text('cancelReasons')} className="flex flex-wrap gap-2">
          {chips.map(({ word }) => (
            <ToggleChip
              key={word}
              pressed={text(word) === said}
              onClick={() => {
                setWhy(text(word));
              }}
            >
              {text(word)}
            </ToggleChip>
          ))}
        </div>
        {medicationsAdded.length > 0 && (
          <div role="group" aria-label={text('cancelMedications')} className="flex flex-col">
            <strong className="text-data leading-heading">{text('cancelMedications')}</strong>
            <Checkbox checked={ending} onCheckedChange={setEnding}>
              {text('cancelMedicationsEnd', { drugs: drugsLine(medicationsAdded) })}
            </Checkbox>
          </div>
        )}
        {wrongPatient && (
          <p role="status" className="m-0 text-caption leading-body text-text-muted">
            {text('cancelPatientText')}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-3">
          {document.allowed.includes('replace_document') && (
            <Button
              variant="primary"
              loading={busy === 'replace'}
              disabled={!online || busy !== null || wrongPatient}
              onClick={() => void cancel(true)}
            >
              {text('cancelReplace')}
            </Button>
          )}
          <Button
            variant="danger"
            loading={busy === 'only'}
            disabled={!online || busy !== null}
            onClick={() => void cancel(false)}
          >
            {text('cancelOnly')}
          </Button>
          <Button variant="ghost" disabled={busy !== null} onClick={onClose}>
            {text('back')}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
