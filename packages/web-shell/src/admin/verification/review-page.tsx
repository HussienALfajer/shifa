// One doctor's request at `/verification/$id` on admin web (slice A-11a-03; `A11VerifyOne`, approved
// 2026-12-24; spec A-11a criteria 2 to 5, 48, 63): what was sent beside what is approved, the papers
// read one at a time, and the four decisions. The first paper opens by itself only while the request
// waits, since each opening is written under the reader's name.
import { VERIFICATION_RULES } from '@shifa/contracts';
import { Button } from '@shifa/ui';
import { useParams } from '@tanstack/react-router';
import { type ReactNode, useRef, useState } from 'react';
import { dayDate } from '../../auth/dates.ts';
import type { ClinicalResult } from '../../clinical/data.ts';
import { useShell } from '../../providers.tsx';
import { Failed, Loading } from '../../public-page/frame.tsx';
import { useVerificationText } from '../../verification/text.ts';
import { AdminFrame } from '../admin-frame.tsx';
import { ApproveDialog, type Specialty } from './approve-dialog.tsx';
import {
  type Decision,
  type Review,
  type ReviewPaper,
  reviewKey,
  useDecision,
  useReview,
} from './data.ts';
import { PaperViewer } from './paper-viewer.tsx';
import { Missing, QueueCrumb, ReasonDialog } from './parts.tsx';
import { useQueueList } from './queue-page.tsx';
import { DataCard, Notices, OtherAccount, type Said, StateBadge, waits } from './review-data.tsx';
import { isResent, type Kind, type Notes, ReviewPapers, returnable } from './review-papers.tsx';

type Asking = 'approve' | 'stop' | 'refuse' | 'reopen' | null;

/** The four decisions as the API takes them, each with the version it was read in. */
function useDecisions(review: Review, decision: Decision<Review>) {
  const { shell } = useShell();
  const params = { path: { id: review.id } };
  const expectVersion = review.version;
  return {
    giveBack: (papers: { kind: Kind; note: string }[]) =>
      decision.decide(['return', expectVersion, papers], (commandId) =>
        shell.api.POST('/platform/verifications/{id}/return', {
          params,
          body: { commandId, expectVersion, papers },
        }),
      ),
    approve: (specialty: Specialty) =>
      decision.decide(['approve', expectVersion, specialty], (commandId) =>
        shell.api.POST('/platform/verifications/{id}/approve', {
          params,
          body: { commandId, expectVersion, specialty },
        }),
      ),
    stop: (reason: string) =>
      decision.decide(['stop', expectVersion, reason], (commandId) =>
        shell.api.POST('/platform/verifications/{id}/stop', {
          params,
          body: { commandId, expectVersion, reason },
        }),
      ),
    reopen: (reason: string) =>
      decision.decide(['reopen', expectVersion, reason], (commandId) =>
        shell.api.POST('/platform/verifications/{id}/reopen', {
          params,
          body: { commandId, expectVersion, reason },
        }),
      ),
  };
}

function Whole({ review, decision }: { review: Review; decision: Decision<Review> }) {
  const text = useVerificationText();
  const to = useDecisions(review, decision);
  const waiting = waits(review);
  const viewer = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState<ReviewPaper['id'] | null>(() => {
    if (!waiting) return null;
    const unread = review.papers.filter((p) => p.state === 'in_review');
    return (unread.find((p) => isResent(review, p)) ?? unread[0])?.id ?? null;
  });
  const [notes, setNotes] = useState<Notes | null>(null);
  const [wrong, setWrong] = useState(false);
  const [asking, setAsking] = useState<Asking>(null);
  const [said, setSaid] = useState<Said | null>(null);
  const name = (review.sent ?? review.approved)?.name ?? '';

  const settle = async (answer: Promise<ClinicalResult<Review>>, done: Said | null) => {
    const { kind } = await answer;
    // A lost answer keeps the question: pressed again, it is the same decision.
    if (kind === 'noAnswer') return;
    setAsking(null);
    setNotes(null);
    if (kind === 'ok') setSaid(done);
  };
  const ask = (next: Asking) => {
    decision.clear();
    setSaid(null);
    setAsking(next);
  };
  const giveBack = () => {
    const papers = Object.entries(notes ?? {}).map(([kind, note]) => ({
      kind: kind as Kind,
      note: note.trim(),
    }));
    const lacks = papers.some((p) => p.note === '');
    setWrong(lacks);
    if (!lacks) void settle(to.giveBack(papers), 'returned');
  };
  const dialog = {
    busy: decision.busy,
    undecided: decision.undecided,
    onClose: () => {
      ask(null);
    },
  };
  const press = (label: string, next: Asking, variant?: 'primary' | 'ghost' | 'danger') => (
    <Button
      {...(variant ? { variant } : {})}
      onClick={() => {
        ask(next);
      }}
    >
      {label}
    </Button>
  );

  let actions: ReactNode = null;
  if (notes !== null)
    actions = (
      <>
        <Button
          variant="primary"
          loading={decision.busy}
          disabled={Object.keys(notes).length === 0}
          onClick={giveBack}
        >
          {text('giveBackGo')}
        </Button>
        <Button
          variant="ghost"
          disabled={decision.busy}
          onClick={() => {
            decision.clear();
            setNotes(null);
          }}
        >
          {text('back')}
        </Button>
      </>
    );
  else if (review.state === 'stopped') actions = press(text('reopen'), 'reopen', 'primary');
  else if (waiting)
    actions = (
      <>
        {review.sameLicence.length === 1 && <OtherAccount other={review.sameLicence[0]} primary />}
        {press(text('approve'), 'approve', review.sameLicence.length === 1 ? undefined : 'primary')}
        <Button
          onClick={() => {
            ask(null);
            setWrong(false);
            const shown = review.papers.find((p) => p.id === open);
            setNotes(shown && returnable(review, shown) ? { [shown.kind]: '' } : {});
          }}
        >
          {text('giveBack')}
        </Button>
        {review.state === 'verified'
          ? press(text('stopDoctor'), 'stop', 'ghost')
          : press(text('refuse'), 'refuse', 'ghost')}
      </>
    );
  else if (review.state === 'verified') actions = press(text('stopDoctor'), 'stop', 'danger');

  const paper = review.papers.find((p) => p.id === open && p.deletedAt === null) ?? null;
  return (
    <>
      <Notices
        review={review}
        said={said}
        undecided={asking === null ? decision.undecided : null}
      />
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-5">
        <div className="flex min-w-0 flex-col gap-5 lg:col-span-2">
          <DataCard review={review} />
          {review.papers.length > 0 && (
            <ReviewPapers
              review={review}
              open={paper?.id ?? null}
              onOpen={(next) => {
                setOpen(next.id);
                // On a phone the paper opens below the list.
                viewer.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
              }}
              notes={notes}
              onNotes={setNotes}
              wrong={wrong}
              busy={decision.busy}
            />
          )}
          {actions !== null && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
        <div ref={viewer} className="min-w-0 lg:col-span-3">
          <PaperViewer reviewId={review.id} paper={paper} />
        </div>
      </div>
      {asking === 'approve' && (
        <ApproveDialog
          review={review}
          {...dialog}
          onGo={(specialty) => void settle(to.approve(specialty), 'approved')}
        />
      )}
      {asking === 'stop' && (
        <ReasonDialog
          title={text('stopTitle')}
          about={text('stopAbout', { name, count: review.clinics.length })}
          warn={{
            title: text('stopWarn'),
            text: text('stopWarnBooked', { count: review.onlineBookings }),
          }}
          hint={text('stopReasonHint')}
          action={text('stopDoctor')}
          danger
          max={VERIFICATION_RULES.reasonMax}
          {...dialog}
          onGo={(reason) => void settle(to.stop(reason), null)}
        />
      )}
      {asking === 'refuse' && (
        <ReasonDialog
          title={text('refuseTitle')}
          about={name}
          warn={{ title: text('refuseWarn'), text: text('refuseWarnText') }}
          hint={text('refuseReasonHint')}
          action={text('refuse')}
          danger
          max={VERIFICATION_RULES.reasonMax}
          {...dialog}
          onGo={(reason) => void settle(to.stop(reason), null)}
        />
      )}
      {asking === 'reopen' && (
        <ReasonDialog
          title={text('reopenTitle')}
          about={text('reopenText')}
          hint={text('reopenReasonHint')}
          action={text('reopen')}
          max={VERIFICATION_RULES.reasonMax}
          {...dialog}
          onGo={(reason) => void settle(to.reopen(reason), 'reopened')}
        />
      )}
    </>
  );
}

const KIND = {
  first: 'kindFirst',
  resent: 'kindResent',
  change: 'kindChange',
  place: 'kindPlace',
  licence: 'kindFirst',
} as const satisfies Record<Review['kind'], string>;

function One({ id }: { id: string }) {
  const text = useVerificationText();
  const list = useQueueList();
  const read = useReview(id);
  const decision = useDecision<Review>(reviewKey(id));
  const review = read.data;
  if (review === null) return <Missing />;
  if (!review)
    return (
      <AdminFrame title={text('queueTitle')}>
        {read.isError ? <Failed retry={() => void read.refetch()} /> : <Loading />}
      </AdminFrame>
    );
  const name = (review.sent ?? review.approved)?.name ?? text('queueTitle');
  const under = [
    ...(review.clinics[0] ? [review.clinics[0].name] : []),
    text(KIND[review.kind]),
    ...(review.sentAt === null
      ? []
      : [text('sentOn', { date: dayDate(Date.parse(review.sentAt)) })]),
  ].join(' · ');
  return (
    <AdminFrame
      crumbs={[<QueueCrumb key="queue" list={list} />, name]}
      title={name}
      description={under}
      actions={<StateBadge review={review} />}
    >
      <Whole review={review} decision={decision} />
    </AdminFrame>
  );
}

export function VerificationReviewPage() {
  const params: Record<string, string | undefined> = useParams({ strict: false });
  const id = params['id'] ?? '';
  // Another request opened from this one starts from nothing.
  return <One key={id} id={id} />;
}
