// What an appointment booked online adds to its detail (slice A-11a-05; `A11Marks` states `detail` and
// `joined`): that it waits for the clinic and where it is answered, the chart like its own with
// «قارن الملفين», who booked, the price they saw and, once declined, the reason they read.
import { Button, Callout, type DescriptionListRow } from '@shifa/ui';
import { Link } from '@tanstack/react-router';
import { type ReactNode, useState } from 'react';
import { useSignedIn } from '../account/data.ts';
import type { AppointmentDetail } from '../appointments/data.ts';
import { isOnline, SOURCE_WORD, useAppointmentText } from '../appointments/text.ts';
import { useBillingText } from '../billing/text.ts';
import { useNow } from '../messaging/reception-frame.tsx';
import { feeWords, usePublicPageText } from '../public-page/text.ts';
import { CompareDialog, type ComparedOutcome } from './compare-dialog.tsx';
import { decidesRequests } from './data.ts';
import { leftOf, REASON, useRequestText } from './text.ts';

export function OnlineNotices({
  d,
  zone,
  tenantId,
  onReload,
}: {
  d: AppointmentDetail;
  zone: string;
  tenantId: string;
  onReload: () => void;
}) {
  const text = useRequestText();
  const days = useAppointmentText();
  const now = useNow();
  const session = useSignedIn();
  const [comparing, setComparing] = useState(false);
  const [compared, setCompared] = useState<ComparedOutcome | null>(null);
  const decides = decidesRequests(session);
  const { approval, similar } = d;
  return (
    <>
      {compared !== null && (
        <Callout
          tone="success"
          title={
            compared.kind === 'joined'
              ? text('joinedTitle', { number: compared.fileNumber })
              : text('keptTitle')
          }
        >
          {text(compared.kind === 'joined' ? 'joinedText' : 'keptText')}
        </Callout>
      )}
      {approval !== null && (
        <Callout
          tone="warning"
          icon="clock"
          title={
            decides
              ? text(approval.moveOf === null ? 'waitsTitle' : 'waitsTitleMove')
              : text('waitsTitleOther')
          }
          action={
            decides ? (
              <Link
                to="/appointments/requests"
                className="text-data font-medium text-text-default underline"
              >
                {text('openRequests')}
              </Link>
            ) : undefined
          }
        >
          {decides
            ? text('waitsBy', { left: leftOf(text, days, approval.decideBy, { zone, now }).words })
            : text('waitsTextOther')}
        </Callout>
      )}
      {similar !== null && (
        <Callout
          tone="warning"
          title={text('similarTitle', { number: similar.fileNumber })}
          action={
            decides ? (
              <Button
                size="sm"
                onClick={() => {
                  setComparing(true);
                }}
              >
                {text('compare')}
              </Button>
            ) : undefined
          }
        >
          {similar.noShows === 0
            ? text('similarText')
            : text('similarNoShows', { number: similar.fileNumber, count: similar.noShows })}
        </Callout>
      )}
      {comparing && (
        <CompareDialog
          tenantId={tenantId}
          patientId={d.patient.id}
          onClose={() => {
            setComparing(false);
          }}
          onDone={(outcome) => {
            setComparing(false);
            setCompared(outcome);
            onReload();
          }}
        />
      )}
    </>
  );
}

const Two = ({ children, under }: { children: ReactNode; under: string }) => (
  <span className="flex flex-col">
    <span>{children}</span>
    <span className="text-caption text-text-muted">{under}</span>
  </span>
);

/** «المصدر», «السعر المعروض» and the reason of a refusal, for the detail's list. */
export function useOnlineRows(d: AppointmentDetail): DescriptionListRow[] {
  const text = useRequestText();
  const days = useAppointmentText();
  const billing = useBillingText();
  const fees = usePublicPageText();
  const { online } = d;
  const rows: DescriptionListRow[] = [];
  if (isOnline(d.source) && online !== null) {
    let how = text('sourceSelf');
    if (online.bookedFor === 'family') {
      how =
        online.bookerName === null
          ? text('sourceFamily')
          : text('sourceFamilyName', { name: online.bookerName });
    }
    const { name, amount, currency } = online.shownFee;
    rows.push(
      {
        id: 'online-source',
        label: text('source'),
        value: (
          <Two under={online.phoneVerified ? `${how}، ${text('sourceVerified')}` : how}>
            {days(SOURCE_WORD[d.source])}
          </Two>
        ),
      },
      {
        id: 'online-fee',
        label: text('shownFee'),
        value: (
          <Two under={text('feeNote')}>
            {name !== undefined && amount !== undefined && currency !== undefined
              ? feeWords(
                  fees,
                  { name, amount, currency },
                  { SYP: billing('symbolSYP'), TRY: billing('symbolTRY') },
                )
              : text('feeAtClinic')}
          </Two>
        ),
      },
    );
  }
  if (d.declineReason !== null) {
    rows.push({
      id: 'online-declined',
      label: text('declinedLabel'),
      value: text(REASON[d.declineReason]),
    });
  }
  return rows;
}
