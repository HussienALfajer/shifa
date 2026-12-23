// A doctor's own «بانتظار التوقيع» (slice A-07-12; `A07Unsigned`; spec A-07 criteria 21, 42): the drafts
// past the clinic's hours, the recent ones that are not counted yet, the empty ones to delete at
// once, and the addenda other doctors wrote on one's signed visits.
import { Badge, Button, EmptyState, Icon, useToast } from '@shifa/ui';
import { Link } from '@tanstack/react-router';
import { type ReactNode, useState } from 'react';
import { buttonLinkClass } from '../../admin/button-link.tsx';
import { DEFAULT_ZONE } from '../../appointments/book/use-booking.ts';
import { nearDay, useAppointmentText } from '../../appointments/text.ts';
import { dayIn, todayIn, wallClock } from '../../appointments/time.ts';
import { useShell } from '../../providers.tsx';
import { clinicalResult } from '../data.ts';
import { Nothing, Panel } from '../panel.tsx';
import { dateOn, REASON_WORD, useClinicalText } from '../text.ts';
import { type AddendumNotice, ageWords, type UnsignedVisit, type UnsignedVisits } from './data.ts';
import { ReviewDrawer } from './review-drawer.tsx';

const ROW =
  'flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-border-default py-3 first:border-t-0';

/** «ريم أحمد العلي · ملف 10233». */
function Who({ patient }: { patient: UnsignedVisit['patient'] }) {
  const text = useClinicalText();
  return (
    <span className="text-data leading-body">
      <b>{patient.displayName}</b> ·{' '}
      <span className="tabular-nums">
        {text('unsignedFile', { number: String(patient.fileNumber) })}
      </span>
    </span>
  );
}

function OpenVisit({ id, name }: { id: string; name: string }) {
  const text = useClinicalText();
  return (
    <Link
      to="/visits/$id"
      params={{ id }}
      aria-label={text('unsignedOpenOf', { name })}
      className={buttonLinkClass('ghost')}
    >
      {text('openVisit')}
    </Link>
  );
}

function Draft({
  item,
  late,
  online,
  onReview,
}: {
  item: UnsignedVisit;
  late: boolean;
  online: boolean;
  onReview: () => void;
}) {
  const text = useClinicalText();
  const words = useAppointmentText();
  const name = item.patient.displayName;
  const day = nearDay(words, dayIn(item.startedAt, DEFAULT_ZONE), todayIn(DEFAULT_ZONE));
  return (
    <li className={ROW}>
      <span className="flex min-w-0 flex-1 basis-(--shifa-width-60) flex-col gap-1">
        <Who patient={item.patient} />
        <span className="flex flex-wrap items-center gap-2 text-caption leading-body text-text-muted">
          <span className="tabular-nums">{`${day} ${wallClock(item.startedAt, DEFAULT_ZONE)}`}</span>
          <span>{item.visitType}</span>
          <Badge tone={late ? 'warning' : 'neutral'} icon="clock">
            {ageWords(text, item.ageHours)}
          </Badge>
          <Badge tone={item.ready ? 'success' : 'warning'} icon={item.ready ? 'check' : 'warning'}>
            {text(item.ready ? 'unsignedReady' : 'unsignedNotReady')}
          </Badge>
        </span>
      </span>
      <span className="flex shrink-0 items-center gap-2">
        <Button
          variant="secondary"
          startIcon="eye"
          disabled={!online}
          aria-label={text('unsignedReviewOf', { name })}
          onClick={onReview}
        >
          {text('unsignedReview')}
        </Button>
        <OpenVisit id={item.visitId} name={name} />
      </span>
    </li>
  );
}

function Notice({ notice }: { notice: AddendumNotice }) {
  const text = useClinicalText();
  return (
    <li className={ROW}>
      <Icon name="pencil" />
      <span className="flex min-w-0 flex-1 basis-(--shifa-width-60) flex-col gap-1">
        <Who patient={notice.patient} />
        <span className="text-caption leading-body text-text-muted">
          {text('unsignedAddendumLine', {
            name: notice.authorName,
            reason: text(REASON_WORD[notice.reason]),
            date: `${dateOn(notice.at, DEFAULT_ZONE)} ${wallClock(notice.at, DEFAULT_ZONE)}`,
          })}
        </span>
      </span>
      <OpenVisit id={notice.visitId} name={notice.patient.displayName} />
    </li>
  );
}

const List = ({ children }: { children: ReactNode }) => (
  <ul className="m-0 flex list-none flex-col p-0">{children}</ul>
);

export function OwnList({
  tenantId,
  lists,
  online,
  refetch,
}: {
  tenantId: string;
  lists: UnsignedVisits;
  online: boolean;
  refetch: () => Promise<UnsignedVisits | null>;
}) {
  const text = useClinicalText();
  const toast = useToast();
  const { shell } = useShell();
  const [reviewing, setReviewing] = useState<UnsignedVisit | null>(null);
  const [deleting, setDeleting] = useState(false);
  const { overdue, today, empty, newAddenda } = lists;
  const order = [...overdue, ...today];
  const at = order.findIndex((v) => v.visitId === reviewing?.visitId);
  const after = at < 0 ? undefined : order[at + 1];
  const [bySigning, setBySigning] = useState(false);
  const review = (item: UnsignedVisit | null, signedOne = false) => {
    setBySigning(signedOne);
    setReviewing(item);
  };

  const deleteEmpty = async () => {
    setDeleting(true);
    const result = await clinicalResult(() =>
      shell.api.POST('/clinical/visits/delete-empty', {
        body: { visitIds: empty.slice(0, 100).map((v) => v.visitId) },
      }),
    );
    if (result.kind === 'ok')
      toast.show({
        type: 'success',
        title: text('unsignedDeleted', { count: result.value.deleted }),
      });
    else if (result.kind === 'refused' && result.code === 'not_empty')
      toast.show({
        title: text('unsignedDeleteKept'),
        description: text('unsignedDeleteKeptText'),
      });
    else toast.show({ type: 'error', title: text('unsignedDeleteFailed') });
    await refetch();
    setDeleting(false);
  };
  const signed = async (item: UnsignedVisit) => {
    review(after ?? null, true);
    toast.show({
      type: 'success',
      title: text('reviewSigned', { name: item.patient.displayName }),
      description: text('reviewLeft', {
        count: overdue.filter((v) => v.visitId !== item.visitId).length,
      }),
    });
    await refetch();
  };

  const drafts = (items: UnsignedVisit[], late: boolean) => (
    <List>
      {items.map((item) => (
        <Draft
          key={item.visitId}
          item={item}
          late={late}
          online={online}
          onReview={() => {
            review(item);
          }}
        />
      ))}
    </List>
  );
  return (
    <>
      {newAddenda.length > 0 && (
        <Panel
          data-testid="unsigned-addenda"
          title={text('unsignedAddenda', { count: String(newAddenda.length) })}
          caption={text('unsignedAddendaText')}
        >
          <List>
            {newAddenda.map((n) => (
              <Notice key={n.addendumId} notice={n} />
            ))}
          </List>
        </Panel>
      )}
      {order.length === 0 ? (
        <Panel title={text('unsigned')}>
          <EmptyState
            art="star"
            headingLevel={3}
            title={text('unsignedNoneTitle')}
            description={text('unsignedNoneText')}
          />
        </Panel>
      ) : (
        <>
          {overdue.length === 0 ? (
            // One line, not a card: what is to sign comes first.
            <Nothing>{text('unsignedOverdueNone', { hours: lists.afterHours })}</Nothing>
          ) : (
            <Panel
              data-testid="unsigned-overdue"
              title={text('unsignedOverdue', {
                hours: lists.afterHours,
                count: String(overdue.length),
              })}
              caption={text('unsignedOverdueText')}
            >
              {drafts(overdue, true)}
            </Panel>
          )}
          {today.length > 0 && (
            <Panel
              data-testid="unsigned-today"
              title={text('unsignedToday', { count: String(today.length) })}
              caption={text('unsignedTodayText', { hours: lists.afterHours })}
            >
              {drafts(today, false)}
            </Panel>
          )}
        </>
      )}
      {empty.length > 0 && (
        <Panel
          data-testid="unsigned-empty"
          title={text('unsignedEmpty', { count: String(empty.length) })}
          caption={text('unsignedEmptyText')}
          action={
            <Button
              variant="ghost"
              startIcon="trash"
              loading={deleting}
              disabled={!online}
              onClick={() => void deleteEmpty()}
            >
              {text('unsignedDeleteEmpty')}
            </Button>
          }
        >
          {null}
        </Panel>
      )}
      {reviewing !== null && (
        <ReviewDrawer
          key={reviewing.visitId}
          tenantId={tenantId}
          item={reviewing}
          place={after === undefined ? null : { index: at + 2, total: order.length }}
          after={bySigning}
          onNext={() => {
            review(after ?? null);
          }}
          onSigned={() => void signed(reviewing)}
          onChanged={() => {
            review(null);
            void refetch();
          }}
          onClose={() => {
            review(null);
          }}
        />
      )}
    </>
  );
}
