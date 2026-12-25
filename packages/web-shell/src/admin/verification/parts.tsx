// What the pages of one request and one place share (slice A-11a-03; `A11VerifyOne`, approved
// 2026-12-24): the path back, the pairs with an old value struck through, why a decision did not
// count, and a dialog that asks for a reason.
import {
  Button,
  Callout,
  type CalloutTone,
  Card,
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
  EmptyState,
  Textarea,
} from '@shifa/ui';
import { Link } from '@tanstack/react-router';
import { type ReactNode, useState } from 'react';
import { TEXT_LINK } from '../../public-page/check-list.tsx';
import { usePublicPageText } from '../../public-page/text.ts';
import { useVerificationText, whenWords } from '../../verification/text.ts';
import { AdminFrame } from '../admin-frame.tsx';
import { buttonLinkClass } from '../button-link.tsx';
import type { QueueList, Undecided } from './data.ts';

/** «توثيق الأطباء» first in the path: back to the list it was opened from. */
export function QueueCrumb({ list }: { list: QueueList }) {
  const text = useVerificationText();
  return (
    <Link to="/verification" search={list === 'waiting' ? {} : { list }} className={TEXT_LINK}>
      {text('queueTitle')}
    </Link>
  );
}

export interface Pair {
  label: string;
  /** What was approved or checked before, struck through while it differs. */
  before?: string | null | undefined;
  value: ReactNode;
}

export function Pairs({ rows }: { rows: readonly Pair[] }) {
  return (
    <dl className="m-0 flex flex-col gap-2 text-data leading-body">
      {rows.map(({ label, before, value }) => (
        <div key={label} className="flex gap-4">
          <dt className="w-(--shifa-width-20) shrink-0 text-text-muted">{label}</dt>
          <dd className="m-0 min-w-0 flex-1 break-words">
            {before && (
              <>
                <del className="text-text-muted">{before}</del>{' '}
              </>
            )}
            {value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** Another decision came first, or the page is old: the state below is already the new one. */
export function UndecidedNote({ undecided }: { undecided: Undecided | null }) {
  const text = useVerificationText();
  const page = usePublicPageText();
  if (undecided === null) return null;
  const say = (tone: CalloutTone, title: string, under: string) => (
    <Callout tone={tone} title={title}>
      {under}
    </Callout>
  );
  switch (undecided.why) {
    case 'decided':
      return say(
        'info',
        text('decidedTitle'),
        undecided.at === null || undecided.byName === null
          ? text('decidedPlain')
          : text('decidedText', {
              name: undecided.byName,
              when: whenWords(text, undecided.at),
            }),
      );
    case 'stale':
      return say('warning', text('staleTitle'), text('staleText'));
    case 'lost':
      return say('danger', page('lostTitle'), page('lostText'));
    case 'refused':
      return say('danger', page('refusedTitle'), page('refusedText'));
  }
}

/** A decision with a reason: stop, refuse, open again. */
export function ReasonDialog({
  title,
  about,
  warn,
  hint,
  action,
  danger = false,
  max,
  busy,
  undecided,
  onGo,
  onClose,
}: {
  title: string;
  about?: string;
  warn?: { title: string; text: string };
  hint: string;
  action: string;
  danger?: boolean;
  max: number;
  busy: boolean;
  /** Only a lost answer is said here: anything else closes the question. */
  undecided: Undecided | null;
  onGo: (reason: string) => void;
  onClose: () => void;
}) {
  const text = useVerificationText();
  const page = usePublicPageText();
  const [reason, setReason] = useState('');
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
    >
      <DialogContent title={title} description={about} closeLabel={page('close')}>
        {warn && (
          <Callout tone="warning" title={warn.title}>
            {warn.text}
          </Callout>
        )}
        <Textarea
          label={text('reason')}
          hint={hint}
          value={reason}
          maxLength={max}
          disabled={busy}
          onValueChange={setReason}
        />
        <UndecidedNote undecided={undecided} />
        <DialogActions>
          <DialogClose>{text('back')}</DialogClose>
          <Button
            variant={danger ? 'danger' : 'primary'}
            loading={busy}
            disabled={reason.trim() === ''}
            onClick={() => {
              onGo(reason.trim());
            }}
          >
            {action}
          </Button>
        </DialogActions>
      </DialogContent>
    </Dialog>
  );
}

/** An id nothing was sent under. */
export function Missing() {
  const text = useVerificationText();
  return (
    <AdminFrame title={text('queueTitle')}>
      <Card className="p-(--shifa-card-padding)">
        <EmptyState
          icon="magnifying-glass"
          headingLevel={2}
          title={text('oneMissingTitle')}
          description={text('oneMissingText')}
          actions={
            <Link to="/verification" className={buttonLinkClass('secondary')}>
              {text('backToQueue')}
            </Link>
          }
        />
      </Card>
    </AdminFrame>
  );
}
