// The three writes of «القوائم السريرية» (slice A-07-15; spec A-07 criteria 60, 61): «سجّل المراجعة»
// (once per version), and «فعّلها للعيادات» and «إخفاء القائمة», each with its reason. What another
// admin did meanwhile (409) closes the dialog and reads the list again. The review of a list of A-08
// says the reviewer's profession too (spec A-08 criterion 57).
import { CLINICAL_LIST_RULES, DEFAULT_TIME_ZONE, REVIEWER_ROLE_LISTS } from '@shifa/contracts';
import {
  Button,
  Callout,
  DatePicker,
  Input,
  Radio,
  RadioGroup,
  Textarea,
  useToast,
} from '@shifa/ui';
import { useState } from 'react';
import { dayIn, fullDate } from '../../appointments/time.ts';
import { type ClinicalResult, clinicalResult } from '../../clinical/data.ts';
import { type SetupText, useSetupText } from '../../clinical/setup/text.ts';
import { useShell } from '../../providers.tsx';
import {
  type ClinicalList,
  LIST_WORDS,
  type ListVersion,
  PROFESSION_WORD,
  type Profession,
  REVIEWER_HINT,
  ROLE_WORD,
} from './data.ts';
import { FormDialog, overtaken, type WriteProps } from './form-dialog.tsx';

const { reasonMin, reasonMax, reviewerMax, noteMax } = CLINICAL_LIST_RULES;

const NAMES_ROLE = new Set<string>(REVIEWER_ROLE_LISTS);
const ROLES = ['pharmacist', 'doctor'] as const;

/** Whose review of a consent's texts it is. */
interface ReviewedAs {
  readonly profession: Profession;
  /** The other one is there. */
  readonly isLast: boolean;
  /** Then clinics have it at once; a list that was hidden waits for its enabling. */
  readonly opens: boolean;
}

export function ReviewDialog({
  list,
  version,
  as = null,
  onDone,
  onClose,
}: WriteProps & { version: string; as?: ReviewedAs | null }) {
  const text = useSetupText();
  const toast = useToast();
  const { shell } = useShell();
  const today = dayIn(new Date().toISOString(), DEFAULT_TIME_ZONE);
  const [reviewer, setReviewer] = useState('');
  const [role, setRole] = useState<(typeof ROLES)[number] | null>(null);
  const asksRole = NAMES_ROLE.has(list);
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
    if (name === '' || day === null || (asksRole && role === null)) return;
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
          ...(asksRole && role !== null ? { reviewerRole: role } : {}),
          ...(as === null ? {} : { profession: as.profession }),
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
              ...savedAs(result.kind === 'ok' ? result.value.state : null),
            }
          : { type: 'warning', title: already },
      );
      onDone();
      return;
    }
    if (result.kind === 'refused' && result.reasons.includes('future_date')) setFuture(true);
    else setFailed(true);
  }

  function savedAs(state: ListVersion['state'] | null): { description?: string } {
    if (as !== null) {
      if (state === 'live') return { description: text('reviewOpened') };
      return { description: text(as.isLast ? 'reviewSavedText' : 'reviewWaitsOther') };
    }
    return state === 'live' ? {} : { description: text('reviewSavedText') };
  }

  const dayError = future
    ? text('reviewedOnFuture')
    : tried && day === null
      ? text('reviewedOnMissing')
      : undefined;
  return (
    <FormDialog
      title={
        as === null
          ? text('reviewTitle', { list: named, version })
          : text(`reviewTitle_${as.profession}`, { version })
      }
      description={text(as === null ? 'reviewText' : 'reviewTextRead')}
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
        {...(asksRole || as !== null ? {} : { hint: text(REVIEWER_HINT[list] ?? 'reviewerHint') })}
        required
        maxLength={reviewerMax}
        value={reviewer}
        onValueChange={setReviewer}
        error={tried && name === '' ? text('reviewerMissing') : undefined}
      />
      {asksRole && (
        <RadioGroup
          label={text('reviewerRole')}
          value={role}
          onValueChange={(next) => {
            setRole(next as (typeof ROLES)[number]);
          }}
          error={tried && role === null ? text('roleMissing') : undefined}
        >
          {ROLES.map((key) => (
            <Radio key={key} value={key}>
              {text(ROLE_WORD[key])}
            </Radio>
          ))}
        </RadioGroup>
      )}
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
      {as?.isLast === true && as.opens && <Callout tone="info">{text('reviewOpens')}</Callout>}
    </FormDialog>
  );
}

function ReasonDialog<T>({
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
  send: (reason: string) => Promise<ClinicalResult<T>>;
  onSent: (answer: T) => void;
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
      onSent(result.value);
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
  version: { version, review, reviews },
  onDone,
  onClose,
}: Omit<WriteProps, 'list'> & { state: ClinicalList; version: ListVersion }) {
  const text = useSetupText();
  const toast = useToast();
  const { shell } = useShell();
  const { key: list, hidden } = state;
  const facts = review && { name: review.reviewerName, date: fullDate(review.reviewedOn) };
  const role = review?.reviewerRole ?? null;
  const professions = reviews.flatMap(({ profession, reviewerName, reviewedOn }) =>
    profession === null
      ? []
      : [
          text('professionBy', {
            profession: text(PROFESSION_WORD[profession]),
            name: reviewerName,
            date: fullDate(reviewedOn),
          }),
        ],
  );
  const single =
    facts === null
      ? []
      : role === null
        ? [text('enableReview', facts)]
        : [text('enableReviewRole', { ...facts, role: text(ROLE_WORD[role]) })];
  const who = professions.length > 0 ? [`${professions.join(' · ')}.`] : single;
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
  also,
  onDone,
  onClose,
}: WriteProps & {
  /** The prescription templates go with the drugs they use (spec A-08 criterion 58). */
  also: boolean;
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
        ...(also ? [text('hideDrugsAlso')] : []),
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
      onSent={({ alsoHidden }) => {
        toast.show({
          type: 'success',
          title: text('hidden', { list: named }),
          ...(alsoHidden.includes('rx_templates') ? { description: text('hiddenAlso') } : {}),
        });
      }}
      onDone={onDone}
      onClose={onClose}
    />
  );
}
