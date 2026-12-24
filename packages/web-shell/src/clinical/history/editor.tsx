// Adding to a chart's history and changing an item of it (slice A-07-13; `A07History` states
// `allergy`, `nkaClash`, `dupAgent`, `chronic`, `med`, `preg`; spec A-07 criteria 14, 49). What was
// typed stays through every refusal. An item another changed meanwhile is shown as it is now, and
// saving again sends only what was changed here.
import { HISTORY_RULES } from '@shifa/contracts';
import {
  Button,
  Callout,
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
  SegmentedControl,
  useToast,
} from '@shifa/ui';
import { useState } from 'react';
import { DEFAULT_ZONE, useOnline } from '../../appointments/book/use-booking.ts';
import { todayIn } from '../../appointments/time.ts';
import type { ClinicalResult } from '../data.ts';
import { type ClinicalText, useClinicalText } from '../text.ts';
import { EditorFields } from './editor-fields.tsx';
import {
  additionOf,
  changeOf,
  emptyForm,
  type FormErrors,
  formOfItem,
  type HistoryCard,
  type HistoryForm,
  type HistoryItem,
  problemsOf,
  readItem,
} from './model.ts';
import type { HistoryWrites } from './use-history-writes.ts';

type Refusal = Exclude<ClinicalResult<unknown>, { kind: 'ok' }>;

/** What went wrong, over the form or at its first field. */
type Problem =
  | { on: 'form' | 'stale'; words: string }
  | { on: 'main' | 'expectedDate'; words: string }
  | null;

export const historyRefusal = (text: ClinicalText, result: Refusal): string => {
  if (result.kind === 'noAnswer') return text('historyLost');
  if (result.code === 'patient_archived' || result.code === 'patient_merged')
    return text('historyClosed');
  if (result.reasons.includes('history_full'))
    return text('historyFull', { count: HISTORY_RULES.itemsMax });
  return text(result.status === 403 ? 'historyForbidden' : 'historyRefused');
};

function problemOf(text: ClinicalText, result: Refusal, form: HistoryForm): Problem {
  if (result.kind === 'refused') {
    const name = result.error.stale?.updatedByName ?? null;
    if (result.code === 'duplicate_agent')
      return { on: 'main', words: text('historyDuplicate', { name: form.main.trim() }) };
    if (result.code === 'stale')
      return {
        on: 'stale',
        words: name === null ? text('historyStaleNoName') : text('historyStale', { name }),
      };
    if (result.reasons.includes('expected_date_past'))
      return { on: 'expectedDate', words: text('historyExpectedPast') };
    if (result.reasons.includes('unknown_diagnosis'))
      return { on: 'main', words: text('historyDiseaseUnknown') };
  }
  return { on: 'form', words: historyRefusal(text, result) };
}

const TYPE_WORD = { family: 'historyFamily', social: 'historySocial' } as const;

/** What the item says now, while a form of it is open; `sent` is the version that was refused. */
function Stale({ words, item, sent }: { words: string; item: HistoryItem | null; sent: number }) {
  const text = useClinicalText();
  const stands = item?.ended === null ? item : null;
  // Reading it again failed: what is held is not what it says now.
  if (stands?.version === sent)
    return (
      <Callout tone="warning" title={words}>
        {text('historyStaleUnread')}
      </Callout>
    );
  const now = stands && readItem(text, stands.type, stands);
  return (
    <Callout tone="warning" title={words}>
      {now === null
        ? text('historyStaleEnded')
        : text('historyStaleText', { now: [now.name, ...now.detail].join(' · ') })}
    </Callout>
  );
}

export function HistoryEditor({
  tenantId,
  card,
  item,
  noKnownAllergy,
  writes,
  quiet = false,
  onClose,
}: {
  tenantId: string;
  card: HistoryCard;
  /** No toast: the page behind says it, and a toast would cover what it asks. */
  quiet?: boolean;
  /** The item being changed, as the history holds it now; null for a new one. */
  item: HistoryItem | null;
  /** «لا حساسية معروفة» stands: a new allergy ends it. */
  noKnownAllergy: boolean;
  writes: HistoryWrites;
  onClose: () => void;
}) {
  const text = useClinicalText();
  const toast = useToast();
  const online = useOnline();
  const today = todayIn(DEFAULT_ZONE);
  const [before] = useState(() => (item === null ? null : formOfItem(item)));
  const [form, setForm] = useState<HistoryForm>(() => before ?? emptyForm(card.types[0]));
  const [errors, setErrors] = useState<FormErrors>({});
  const [problem, setProblem] = useState<Problem>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(0);
  // Ended, or joined to another item by a merge, while its form was open.
  const gone = before !== null && item?.ended !== null;

  const save = async () => {
    const wrong = problemsOf(form, today, before);
    setErrors(wrong);
    setProblem(null);
    if (Object.keys(wrong).length > 0) return;
    const change = before === null ? null : changeOf(form, before);
    if (change !== null && Object.keys(change).length === 0) {
      onClose();
      return;
    }
    setBusy(true);
    setSent(item?.version ?? 0);
    const result =
      item === null || change === null
        ? await writes.add(additionOf(form))
        : await writes.change(item, change);
    setBusy(false);
    if (result.kind !== 'ok') {
      setProblem(problemOf(text, result, form));
      return;
    }
    const { name } = readItem(text, result.value.type, result.value);
    if (!quiet)
      toast.show({
        type: 'success',
        title: text(before === null ? 'historyAdded' : 'historyChanged', { name }),
        description: text('historySavedText'),
      });
    onClose();
  };

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
    >
      <DialogContent
        title={
          before === null
            ? text(card.add)
            : text('historyEditOf', { name: item ? readItem(text, item.type, item).name : '' })
        }
        description={text('historyEditorText')}
      >
        <div data-testid="history-editor" className="flex flex-col gap-4">
          {!online && (
            <Callout tone="warning" icon="wifi-slash" title={text('offlineTitle')}>
              {text('historyOffline')}
            </Callout>
          )}
          {problem?.on === 'form' && (
            <Callout tone="danger" title={text('historyFailedTitle')}>
              {problem.words}
            </Callout>
          )}
          {problem?.on === 'stale' && <Stale words={problem.words} item={item} sent={sent} />}
          {before === null && card.types.length > 1 && (
            <SegmentedControl
              aria-label={text('historyNoteType')}
              value={form.type}
              disabled={busy}
              items={(['family', 'social'] as const).map((value) => ({
                value,
                label: text(TYPE_WORD[value]),
              }))}
              onValueChange={(value) => {
                setForm({ ...form, type: value === 'social' ? 'social' : 'family' });
              }}
            />
          )}
          <EditorFields
            tenantId={tenantId}
            form={form}
            errors={errors}
            serverError={problem?.on === 'main' || problem?.on === 'expectedDate' ? problem : null}
            disabled={busy || gone}
            today={today}
            onChange={(part) => {
              setForm((f) => ({ ...f, ...part }));
              setErrors({});
              // What another saved stays said until this one is saved over it.
              setProblem((p) => (p?.on === 'stale' ? p : null));
            }}
          />
          {form.type === 'allergy' && before === null && noKnownAllergy && (
            <Callout tone="warning" title={text('historyClashTitle')}>
              {text('historyClashText')}
            </Callout>
          )}
        </div>
        <DialogActions>
          <DialogClose>{text('cancel')}</DialogClose>
          <Button
            variant="primary"
            startIcon="check"
            loading={busy}
            disabled={!online || gone}
            onClick={() => save()}
          >
            {text('save')}
          </Button>
        </DialogActions>
      </DialogContent>
    </Dialog>
  );
}
