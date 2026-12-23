// Writing one of «عباراتي» (slice A-07-11; `A07Phrases` states `add`, `fromVisit`, `dup`, `edit`;
// spec A-07 criterion 41): the section, a short name for the chip, the text. On «عباراتي» the form
// stands in the page; in a visit the same form is a dialog that keeps the selected text without
// leaving the visit, and says plainly that a phrase follows the doctor to every clinic and must
// hold nothing of a patient. A refusal stands beside its field.
import { PHRASE_RULES } from '@shifa/contracts';
import {
  Button,
  Callout,
  Dialog,
  DialogContent,
  Input,
  Select,
  Textarea,
  useToast,
} from '@shifa/ui';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useOnline } from '../../appointments/book/use-booking.ts';
import { useShell } from '../../providers.tsx';
import {
  type ClinicalResult,
  clinicalResult,
  type DoctorPhrase,
  type PhraseBook,
  phrasesKey,
} from '../data.ts';
import { type ClinicalText, sectionTitle, useClinicalText } from '../text.ts';

export interface PhraseStart {
  linkId: string;
  label: string;
  text: string;
}

type Problem = { on: 'text' | 'section' | 'form'; words: string } | null;

function problemOf(
  text: ClinicalText,
  result: Exclude<ClinicalResult<unknown>, { kind: 'ok' }>,
  section: string,
  limit: number,
): Problem {
  if (result.kind === 'refused') {
    if (result.code === 'duplicate_phrase')
      return { on: 'text', words: text('phraseDuplicate', { section }) };
    if (result.code === 'phrase_limit')
      return { on: 'section', words: text('phraseLimit', { section, limit }) };
    if (result.code === 'stale' || result.code === 'not_found')
      return { on: 'form', words: text('phraseStale') };
  }
  return { on: 'form', words: text('phraseFailed') };
}

export interface PhraseFormProps {
  tenantId: string;
  book: PhraseBook | undefined;
  start: PhraseStart;
  /** The phrase being changed; a new one without it. */
  edited?: DoctorPhrase;
  /** Saved or given up. */
  onClose: () => void;
}

export function PhraseForm({ tenantId, book, start, edited, onClose }: PhraseFormProps) {
  const text = useClinicalText();
  const toast = useToast();
  const online = useOnline();
  const queryClient = useQueryClient();
  const { shell } = useShell();
  const [form, setForm] = useState(start);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Problem>(null);
  const change = (part: Partial<PhraseStart>) => {
    setForm((f) => ({ ...f, ...part }));
    setProblem(null);
  };
  const section = sectionTitle(text, form.linkId);
  const limit = book?.sections.find((s) => s.linkId === form.linkId)?.limit ?? 0;
  const links = book?.sections.map((s) => s.linkId) ?? [start.linkId];

  const save = async () => {
    const body = form.text.trim();
    const label = form.label.trim() === '' ? null : form.label.trim();
    if (body === '') {
      setProblem({ on: 'text', words: text('phraseMissing') });
      return;
    }
    // A selection may be longer than a phrase: it is shown whole, to be shortened here.
    if (body.length > PHRASE_RULES.textMax) {
      setProblem({ on: 'text', words: text('phraseTooLong', { max: PHRASE_RULES.textMax }) });
      return;
    }
    setBusy(true);
    const result = await clinicalResult(() =>
      edited
        ? shell.api.PATCH('/me/phrases/{id}', {
            params: { path: { id: edited.id } },
            body: { expectVersion: edited.version, label, text: body, linkId: form.linkId },
          })
        : shell.api.POST('/me/phrases', { body: { linkId: form.linkId, label, text: body } }),
    );
    setBusy(false);
    // Changed or deleted elsewhere too: the list shows it as it is now.
    if (result.kind !== 'noAnswer')
      void queryClient.invalidateQueries({ queryKey: phrasesKey(tenantId) });
    if (result.kind !== 'ok') {
      setProblem(problemOf(text, result, section, limit));
      return;
    }
    toast.show({
      type: 'success',
      title: text('phraseSaved'),
      description: text('phraseSavedText', { section }),
    });
    onClose();
  };

  return (
    <div className="flex flex-col gap-4">
      {problem?.on === 'form' && <Callout tone="danger">{problem.words}</Callout>}
      {!online && (
        <Callout tone="warning" icon="wifi-slash" title={text('offlineTitle')}>
          {text('phrasesOffline')}
        </Callout>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        <Select
          label={text('phraseSection')}
          value={form.linkId}
          disabled={busy}
          items={links.map((linkId) => ({ value: linkId, label: sectionTitle(text, linkId) }))}
          onValueChange={(value) => {
            if (value !== null) change({ linkId: value });
          }}
          {...(problem?.on === 'section' ? { error: problem.words } : {})}
        />
        <Input
          label={text('phraseLabel')}
          value={form.label}
          maxLength={PHRASE_RULES.labelMax}
          disabled={busy}
          hint={text('phraseLabelHint')}
          onValueChange={(value) => {
            change({ label: value });
          }}
        />
      </div>
      <Textarea
        label={text('phraseBody')}
        required
        dir="auto"
        value={form.text}
        disabled={busy}
        maxLength={PHRASE_RULES.textMax}
        onValueChange={(value) => {
          change({ text: value });
        }}
        {...(problem?.on === 'text' ? { error: problem.words } : {})}
      />
      <div className="flex flex-wrap justify-end gap-3">
        <Button variant="secondary" disabled={busy} onClick={onClose}>
          {text('cancel')}
        </Button>
        <Button
          variant="primary"
          startIcon="check"
          loading={busy}
          disabled={!online}
          onClick={() => save()}
        >
          {text(edited ? 'save' : 'phraseSave')}
        </Button>
      </div>
    </div>
  );
}

/** «احفظ النص المحدد في عباراتي», from a visit. */
export function KeepPhraseDialog(props: Omit<PhraseFormProps, 'edited'>) {
  const text = useClinicalText();
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) props.onClose();
      }}
    >
      <DialogContent title={text('phraseKeepTitle')} description={text('phraseKeepText')}>
        <PhraseForm {...props} />
      </DialogContent>
    </Dialog>
  );
}
