// «إنهاء الزيارة» (slice A-07-11; `A07Visit`'s bar): «توقيع» with its question, «التالي» of the
// doctor's own queue while this patient is the one in the room, and one line that says why
// something is off or that signing can wait.
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  Button,
  Callout,
  cn,
} from '@shifa/ui';
import { type ReactNode, useState } from 'react';
import type { TeethSending } from '../../patient-app/release/use-teeth-sending.tsx';
import type { Visit } from '../data.ts';
import { DraftsQuestion } from '../prescription/visit-card.tsx';
import { type ClinicalText, momentOn, sectionTitle, useClinicalText } from '../text.ts';
import { PROBLEM_WORD, type Signing, type SignProblem } from './use-signing.ts';

const list = (names: string[]) =>
  new Intl.ListFormat('ar', { type: 'conjunction' }).format(names.map((n) => `«${n}»`));

export interface TeethBar {
  /** Why signing waits for the teeth. */
  readonly holds?: string | undefined;
  /** To an assistant who records on them. */
  readonly assistant?: string | undefined;
  /** While the teeth are in front, in place of the words about a draft. */
  readonly ready?: string | undefined;
  /** What signing does to them, for its question. */
  readonly asked: readonly string[];
  /** What was recorded on them and is not in the note: it is shown and added from the bar. */
  readonly add?: { readonly label: string; readonly run: () => void };
  /** The question offers to add it first (spec B-01b criterion 17). */
  readonly signs?: { readonly with: string; readonly without: string; readonly add: () => void };
}

export function VisitBar({
  visit,
  writing,
  conflict,
  online,
  copying,
  signing,
  problem,
  next,
  teeth = null,
  sending = null,
}: {
  visit: Visit;
  writing: boolean;
  conflict: boolean;
  online: boolean;
  /** The last visit's text is on its way into the note: not signed before it is seen. */
  copying: boolean;
  signing: Signing;
  /** Why the last press did not sign, while it stands. */
  problem: SignProblem | null;
  /** «التالي», when this visit's patient is in the doctor's room. */
  next: ReactNode;
  /** What the teeth say of signing, where the clinic has a dental chart. */
  teeth?: TeethBar | null;
  /** The teeth of a signed visit on their way to the patient. */
  sending?: Pick<TeethSending, 'bar' | 'open'> | null;
}) {
  const text = useClinicalText();
  const maySign = writing && visit.allowed.includes('sign');
  const { signed } = visit;
  const send = sending?.bar?.action ?? null;
  let note: string | null = null;
  /** Only a reminder: on a phone the mouth needs its place. */
  let isHint = false;
  if (signed !== null)
    note = [
      text('barSigned', { time: momentOn(signed.at, visit), name: signed.byName }),
      ...(sending?.bar?.words ? [sending.bar.words] : []),
    ].join(' ');
  else if (teeth?.holds !== undefined) note = teeth.holds;
  else if (!visit.own) note = teeth?.assistant ?? text('barOther');
  else if (writing && !online) note = text('barOffline');
  else if (writing && conflict) note = text('barConflict');
  else if (writing && problem !== null) note = text(PROBLEM_WORD[problem]);
  else if (writing) {
    isHint = true;
    note = teeth?.ready ?? text(next === null ? 'barDraftAlone' : 'barDraft');
  }
  if (!maySign && next === null && note === null) return null;
  return (
    <section
      aria-label={text('bar')}
      data-testid="visit-bar"
      className="sticky bottom-0 z-1 -mx-4 flex flex-wrap items-center gap-3 border-t border-border-default bg-bg-surface px-4 py-3 md:mx-0 md:rounded-surface md:border"
    >
      {maySign && (
        <Button
          variant="primary"
          size="lg"
          startIcon="check"
          loading={signing.preparing}
          disabled={!online || conflict || copying || teeth?.holds !== undefined}
          onClick={signing.start}
        >
          {text('sign')}
        </Button>
      )}
      {maySign && teeth?.add !== undefined && (
        <Button
          size="lg"
          className="max-md:hidden"
          disabled={conflict || signing.locked}
          onClick={teeth.add.run}
        >
          {teeth.add.label}
        </Button>
      )}
      {sending !== null && send !== null && (
        <Button variant="primary" size="lg" disabled={!online} onClick={sending.open}>
          {send}
        </Button>
      )}
      {next}
      {note !== null && (
        <span
          className={cn(
            'min-w-0 flex-1 basis-(--shifa-width-60) text-caption leading-body text-text-muted',
            isHint && maySign && 'max-md:hidden',
          )}
        >
          {note}
        </span>
      )}
      {signing.asked !== null && (
        <SignQuestion visit={signing.asked} signing={signing} teeth={teeth} />
      )}
      {signing.drafts.length > 0 && (
        <DraftsQuestion visitId={visit.id} drafts={signing.drafts} signing={signing} />
      )}
    </section>
  );
}

/** What signing does to this visit: what is locked, what joins the problems, what was copied. */
export function signingWords(text: ClinicalText, visit: Visit): string {
  const problems = visit.diagnoses
    .filter((d) => d.status === 'active')
    .map((d) => d.list?.nameAr ?? d.text ?? '');
  const copied = visit.sections
    .filter((s) => s.copiedFrom !== null)
    .map((s) => sectionTitle(text, s.linkId));
  return [
    problems.length > 0 ? text('signTextProblems', { names: list(problems) }) : text('signText'),
    ...(copied.length > 0 ? [text('signCopied', { sections: list(copied) })] : []),
  ].join(' ');
}

function SignQuestion({
  visit,
  signing,
  teeth,
}: {
  visit: Visit;
  signing: Signing;
  teeth: TeethBar | null;
}) {
  const text = useClinicalText();
  const lines = teeth?.asked ?? [];
  const signs = teeth?.signs;
  // The lines are in the note after the press, so nothing is offered any more: the button stays, or
  // why it did not sign would leave with it. Pressed again, it adds nothing twice.
  const [pressed, setPressed] = useState<string | null>(null);
  const withWord = signs?.with ?? pressed;
  // The visit changed while the lines were saved: it is asked about as it is now.
  const [first] = useState(visit);
  return (
    <AlertDialog
      open
      onOpenChange={(open) => {
        if (!open) signing.cancel(visit);
      }}
    >
      <AlertDialogContent
        tone="info"
        title={text('signTitle', { name: visit.patient.displayName })}
        description={signingWords(text, visit)}
      >
        {visit !== first && (
          <Callout tone="warning" className="basis-full">
            {text('staleText')}
          </Callout>
        )}
        {lines.length > 0 && (
          <ul className="m-0 flex basis-full list-disc flex-col gap-1 ps-5 text-data leading-body">
            {lines.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        )}
        <AlertDialogCancel>{text('back')}</AlertDialogCancel>
        <AlertDialogAction
          variant={withWord === null ? 'primary' : 'secondary'}
          errorText={text('signFailed')}
          onAction={signing.confirm}
        >
          {signs?.without ?? text('signConfirm')}
        </AlertDialogAction>
        {withWord !== null && (
          <AlertDialogAction
            variant="primary"
            errorText={text('signFailed')}
            onAction={() => {
              setPressed(withWord);
              return signing.confirmWith(() => signs?.add());
            }}
          >
            {withWord}
          </AlertDialogAction>
        )}
      </AlertDialogContent>
    </AlertDialog>
  );
}
