// The three writes of «القوائم السريرية» (slice A-07-15; spec A-07 criteria 60, 61): «سجّل المراجعة»
// (once per version), and «فعّلها للعيادات» and «إخفاء القائمة», each with its reason. What another
// admin did meanwhile (409) closes the dialog and reads the list again.
import { CLINICAL_LIST_RULES, DEFAULT_TIME_ZONE } from '@shifa/contracts';
import {
  Button,
  Callout,
  DatePicker,
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
  Input,
  Textarea,
  useToast,
} from '@shifa/ui';
import { type ReactNode, useState } from 'react';
import { dayIn, fullDate } from '../../appointments/time.ts';
import { type ClinicalResult, clinicalResult } from '../../clinical/data.ts';
import { type SetupText, useSetupText } from '../../clinical/setup/text.ts';
import { useShell } from '../../providers.tsx';
import { type ClinicalList, LIST_WORDS, type ListKey, type ListVersion } from './data.ts';

const { reasonMin, reasonMax, reviewerMax, noteMax } = CLINICAL_LIST_RULES;

/** What another admin did first, in words; null for a refusal the dialog keeps. */
function overtaken(text: SetupText, result: ClinicalResult<unknown>): string | null {
  if (result.kind !== 'refused') return null;
  if (result.code === 'already_reviewed') return text('reviewAlready');
  if (result.code === 'not_reviewed') return text('enableNotReviewed');
  return result.code === 'list_hidden' ? text('hideAlready') : null;
}

function FormDialog({
  title,
  description,
  busy,
  failed,
  submit,
  onSubmit,
  onClose,
  children,
}: {
  title: string;
  description: string;
  busy: boolean;
  failed: boolean;
  submit: ReactNode;
  onSubmit: () => void;
  onClose: () => void;
  children: ReactNode;
}) {
  const text = useSetupText();
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
    >
      <DialogContent title={title} description={description} closeLabel={text('close')}>
        <form
          noValidate
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (!busy) onSubmit();
          }}
        >
          {children}
          {failed && <Callout tone="danger">{text('sendFailed')}</Callout>}
          <DialogActions>
            <DialogClose>{text('back')}</DialogClose>
            {submit}
          </DialogActions>
        </form>
      </DialogContent>
    </Dialog>
  );
}

interface WriteProps {
  list: ListKey;
  /** Done, or overtaken by another admin: closes and reads again. */
  onDone: () => void;
  onClose: () => void;
}

export function ReviewDialog({ list, version, onDone, onClose }: WriteProps & { version: string }) {
  const text = useSetupText();
  const toast = useToast();
  const { shell } = useShell();
  const today = dayIn(new Date().toISOString(), DEFAULT_TIME_ZONE);
  const [reviewer, setReviewer] = useState('');
  const [day, setDay] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [tried, setTried] = useState(false);
  const [future, setFuture] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const name = reviewer.trim();
  // Said in every dialog and answer: the lists share their version numbers.
  const named = text(LIST_WORDS[list].tab);

  async function save() {
    setTried(true);
    setFailed(false);
    if (name === '' || day === null) return;
    if (day > today) {
      setFuture(true);
      return;
    }
    setBusy(true);
    const result = await clinicalResult(() =>
      shell.api.POST('/platform/clinical-lists/{key}/versions/{version}/review', {
        params: { path: { key: list, version } },
        body: {
          reviewerName: name,
          reviewedOn: day,
          ...(note.trim() === '' ? {} : { note: note.trim() }),
        },
      }),
    );
    setBusy(false);
    const already = overtaken(text, result);
    if (result.kind === 'ok' || already !== null) {
      toast.show(
        already === null
          ? {
              type: 'success',
              title: text('reviewSaved', { list: named, version }),
              // The first vital ranges are in force before their review: nothing to enable.
              ...(result.kind === 'ok' && result.value.state === 'live'
                ? {}
                : { description: text('reviewSavedText') }),
            }
          : { type: 'warning', title: already },
      );
      onDone();
      return;
    }
    if (result.kind === 'refused' && result.reasons.includes('future_date')) setFuture(true);
    else setFailed(true);
  }

  const dayError = future
    ? text('reviewedOnFuture')
    : tried && day === null
      ? text('reviewedOnMissing')
      : undefined;
  return (
    <FormDialog
      title={text('reviewTitle', { list: named, version })}
      description={text('reviewText')}
      busy={busy}
      failed={failed}
      onSubmit={() => void save()}
      onClose={onClose}
      submit={
        <Button type="submit" variant="primary" startIcon="check" loading={busy}>
          {text('reviewSave')}
        </Button>
      }
    >
      <Input
        label={text('reviewer')}
        hint={text('reviewerHint')}
        required
        maxLength={reviewerMax}
        value={reviewer}
        onValueChange={setReviewer}
        error={tried && name === '' ? text('reviewerMissing') : undefined}
      />
      <DatePicker
        label={text('reviewedOn')}
        required
        max={today}
        maxMessage={text('reviewedOnFuture')}
        value={day}
        onValueChange={(next) => {
          setDay(next);
          setFuture(false);
        }}
        error={dayError}
      />
      <Textarea label={text('note')} maxLength={noteMax} value={note} onValueChange={setNote} />
    </FormDialog>
  );
}

function ReasonDialog({
  title,
  description,
  go,
  danger = false,
  send,
  onSent,
  onDone,
  onClose,
}: {
  title: string;
  description: string;
  go: string;
  danger?: boolean;
  send: (reason: string) => Promise<ClinicalResult<unknown>>;
  onSent: () => void;
  onDone: () => void;
  onClose: () => void;
}) {
  const text = useSetupText();
  const toast = useToast();
  const [reason, setReason] = useState('');
  const [short, setShort] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  // Characters as the server counts them (an emoji is one).
  const enough = (value: string) => Array.from(value.trim()).length >= reasonMin;

  async function save() {
    setFailed(false);
    if (!enough(reason)) {
      setShort(true);
      return;
    }
    setBusy(true);
    const result = await send(reason.trim());
    setBusy(false);
    const already = overtaken(text, result);
    if (result.kind === 'ok') {
      onSent();
      onDone();
    } else if (already !== null) {
      toast.show({ type: 'warning', title: already });
      onDone();
    } else if (result.kind === 'refused' && result.reasons.includes('reason_too_short'))
      setShort(true);
    else setFailed(true);
  }

  return (
    <FormDialog
      title={title}
      description={description}
      busy={busy}
      failed={failed}
      onSubmit={() => void save()}
      onClose={onClose}
      submit={
        <Button type="submit" variant={danger ? 'danger' : 'primary'} loading={busy}>
          {go}
        </Button>
      }
    >
      <Textarea
        label={text('reason', { min: reasonMin })}
        required
        maxLength={reasonMax}
        value={reason}
        onValueChange={(next) => {
          setReason(next);
          if (enough(next)) setShort(false);
        }}
        error={short ? text('reasonShort', { min: reasonMin }) : undefined}
      />
    </FormDialog>
  );
}

/**
 * What enabling does: a list is every clinic's at once. New vital ranges wait for each owner, but
 * enabling any version also ends the hiding, so every clinic marks by its own version again.
 */
function effectOf(text: SetupText, list: ClinicalList, version: string): string[] {
  const { key, live, hidden } = list;
  if (key === 'vital_ranges' && hidden)
    return [
      text('enableRangesBack'),
      ...(version === live ? [] : [text('enableRangesBackNew', { version })]),
    ];
  const now = live === null || hidden ? [] : [text('enableNow', { version: live })];
  return [...now, text(LIST_WORDS[key].enable)];
}

export function EnableDialog({
  state,
  version: { version, review },
  onDone,
  onClose,
}: Omit<WriteProps, 'list'> & { state: ClinicalList; version: ListVersion }) {
  const text = useSetupText();
  const toast = useToast();
  const { shell } = useShell();
  const { key: list, hidden } = state;
  const who =
    review === null
      ? []
      : [text('enableReview', { name: review.reviewerName, date: fullDate(review.reviewedOn) })];
  const named = text(LIST_WORDS[list].tab);
  const effect =
    list !== 'vital_ranges' ? 'enabledText' : hidden ? 'enabledRangesBack' : 'enabledRangesText';
  return (
    <ReasonDialog
      title={text('enableTitle', { list: named, version })}
      description={[...effectOf(text, state, version), ...who].join(' ')}
      go={text('enableGo')}
      send={(reason) =>
        clinicalResult(() =>
          shell.api.POST('/platform/clinical-lists/{key}/versions/{version}/enable', {
            params: { path: { key: list, version } },
            body: { reason },
          }),
        )
      }
      onSent={() => {
        toast.show({
          type: 'success',
          title: text('enabled', { list: named, version }),
          description: text(effect),
        });
      }}
      onDone={onDone}
      onClose={onClose}
    />
  );
}

export function HideDialog({
  list,
  unreviewed,
  onDone,
  onClose,
}: WriteProps & {
  /** The live version has no review, and enabling needs one: hiding is not undone at once. */
  unreviewed: boolean;
}) {
  const text = useSetupText();
  const toast = useToast();
  const { shell } = useShell();
  const named = text(LIST_WORDS[list].tab);
  return (
    <ReasonDialog
      danger
      title={text('hideTitle', { list: named })}
      description={[
        text(LIST_WORDS[list].hide),
        ...(unreviewed ? [text('hideNoReturn')] : []),
      ].join(' ')}
      go={text('hideGo')}
      send={(reason) =>
        clinicalResult(() =>
          shell.api.POST('/platform/clinical-lists/{key}/hide', {
            params: { path: { key: list } },
            body: { reason },
          }),
        )
      }
      onSent={() => {
        toast.show({ type: 'success', title: text('hidden', { list: named }) });
      }}
      onDone={onDone}
      onClose={onClose}
    />
  );
}
