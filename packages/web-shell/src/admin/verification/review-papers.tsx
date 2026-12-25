// The papers of one request (slice A-11a-03; `A11VerifyOne`, approved 2026-12-24; spec A-11a criteria 3,
// 5): each with where it stands and when it is deleted, opened one at a time, and marked to go back
// with what the doctor must change.
import { VERIFICATION_RULES } from '@shifa/contracts';
import {
  Badge,
  type BadgeTone,
  Button,
  Card,
  Checkbox,
  cn,
  type IconName,
  Textarea,
} from '@shifa/ui';
import { dayDate } from '../../auth/dates.ts';
import { PAPER } from '../../verification/papers-card.tsx';
import { useVerificationText, type VerificationText } from '../../verification/text.ts';
import type { Review, ReviewPaper } from './data.ts';

export type Kind = ReviewPaper['kind'];
/** A note a paper that goes back, by its kind. */
export type Notes = Partial<Record<Kind, string>>;

/** The one of its kind that a return sends back: what was sent, or what was accepted before. */
export const returnable = (review: Review, paper: ReviewPaper): boolean =>
  paper.state === 'in_review' ||
  (paper.state === 'accepted' &&
    !review.papers.some((p) => p.kind === paper.kind && p.state === 'in_review'));

/** Sent anew after the last decision gave it back: the one paper of the request not read before. */
export const isResent = (review: Review, paper: ReviewPaper): boolean =>
  review.kind === 'resent' &&
  paper.state === 'in_review' &&
  review.decided !== null &&
  Date.parse(paper.uploadedAt) > Date.parse(review.decided.at);

type Look = readonly [BadgeTone, IconName, string];

function lookOf(text: VerificationText, review: Review, paper: ReviewPaper, marked: boolean): Look {
  const day = (iso: string) => dayDate(Date.parse(iso));
  if (paper.deletedAt !== null)
    return ['neutral', 'minus', text('paperDeleted', { date: day(paper.deletedAt) })];
  if (marked) return ['warning', 'warning', text('paperBack')];
  if (paper.state === 'returned') return ['warning', 'warning', text('paperWasBack')];
  if (isResent(review, paper)) return ['info', 'clock', text('paperResent')];
  if (paper.state === 'in_review') return ['neutral', 'clock', text('paperWaiting')];
  if (paper.deleteAfter !== null)
    return ['neutral', 'clock', text('paperDeletes', { date: day(paper.deleteAfter) })];
  return paper.state === 'accepted'
    ? ['success', 'check-circle', text('paperOk')]
    : ['neutral', 'clock', text('paperWaiting')];
}

export function ReviewPapers({
  review,
  open,
  onOpen,
  notes,
  onNotes,
  wrong,
  busy,
}: {
  review: Review;
  open: string | null;
  onOpen: (paper: ReviewPaper) => void;
  /** Null: nothing is being sent back now. */
  notes: Notes | null;
  onNotes: (notes: Notes) => void;
  /** A paper marked without a word of what is wrong. */
  wrong: boolean;
  busy: boolean;
}) {
  const text = useVerificationText();
  return (
    <Card className="overflow-hidden">
      <ul
        aria-label={text('reviewPapers')}
        className="m-0 flex list-none flex-col divide-y divide-border-default p-0"
      >
        {review.papers.map((paper) => {
          const name = text(PAPER[paper.kind]);
          const note = notes?.[paper.kind];
          const may = notes !== null && returnable(review, paper);
          const marked = may && note !== undefined;
          const [tone, icon, word] = lookOf(text, review, paper, marked);
          const shown = paper.id === open;
          return (
            <li
              key={paper.id}
              data-open={shown}
              className={cn(
                'flex flex-col gap-3 border-s-2 border-s-transparent px-4 py-3 text-data leading-body',
                shown && 'border-s-brand-primary bg-selection-subtle',
              )}
            >
              <div className="flex items-center justify-between gap-3">
                <span className="flex min-w-0 flex-col items-start gap-1">
                  <span className="font-semibold">{name}</span>
                  <Badge tone={tone} icon={icon}>
                    {word}
                  </Badge>
                </span>
                {paper.deletedAt === null && (
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={text('paperShowOf', { paper: name })}
                    aria-pressed={shown}
                    onClick={() => {
                      onOpen(paper);
                    }}
                  >
                    {text('paperShow')}
                  </Button>
                )}
              </div>
              {paper.note !== null && paper.state === 'returned' && (
                <p className="m-0 break-words">{`«${paper.note}»`}</p>
              )}
              {may && (
                <Checkbox
                  checked={marked}
                  disabled={busy}
                  onCheckedChange={(on) => {
                    const rest = Object.entries(notes).filter(([kind]) => kind !== paper.kind);
                    onNotes(Object.fromEntries(on ? [...rest, [paper.kind, '']] : rest));
                  }}
                >
                  <span aria-hidden="true">{text('paperReturnIt')}</span>
                  <span className="sr-only">{text('paperReturnOf', { paper: name })}</span>
                </Checkbox>
              )}
              {marked && (
                <Textarea
                  label={
                    <>
                      <span aria-hidden="true">{text('paperNote')}</span>
                      <span className="sr-only">{text('paperNoteOf', { paper: name })}</span>
                    </>
                  }
                  hint={text('paperNoteHint')}
                  value={note}
                  maxLength={VERIFICATION_RULES.noteMax}
                  disabled={busy}
                  error={wrong && note.trim() === '' ? text('noteError') : undefined}
                  onValueChange={(next) => {
                    onNotes({ ...notes, [paper.kind]: next });
                  }}
                />
              )}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
