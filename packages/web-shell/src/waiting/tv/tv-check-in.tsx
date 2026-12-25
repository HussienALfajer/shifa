// «وصلت؟» beside the columns of the waiting-room screen (slice A-11b-06; drawing `A11bTv`, approved
// 2026-12-24; spec A-11b criteria 33, 35): the day's code as a picture to scan and four characters to
// type. While the screen cannot read, the code may be yesterday's: the patient is sent to reception.
// The code opens nothing by itself, and nothing of a patient is here.
import type { ScreenState } from '@shifa/contracts';
import { QrCode } from '@shifa/ui';
import type { CSSProperties } from 'react';
import { useWaitingText } from '../public-frame.tsx';

/** The drawing's margins: 5 units above and below, 12 from the screen's edge, none to the columns. */
const PLACE: CSSProperties = {
  marginBlock: 'calc(var(--tv-unit) * 5)',
  marginInlineEnd: 'calc(var(--tv-unit) * 12)',
};

export function TvCheckIn({
  checkIn,
  failed,
}: {
  checkIn: NonNullable<ScreenState['checkIn']>;
  failed: boolean;
}) {
  const t = useWaitingText();
  return (
    <aside
      data-slot="tv-check-in"
      aria-label={t('tvCheckIn')}
      style={PLACE}
      className="flex shrink-0 flex-col items-center justify-center tv-gap-3 tv-w-92 tv-p-4 tv-rounded-6 border-2 border-brand-accent text-center tv-text-9 leading-body font-medium"
    >
      <b className="tv-text-16 leading-heading font-bold">{t('tvCheckInTitle')}</b>
      {failed ? (
        <>
          <span>{t('tvCheckInOffline')}</span>
          <span className="text-text-muted">{t('tvCheckInBack')}</span>
        </>
      ) : (
        <>
          <span>{t('tvCheckInScan')}</span>
          <span className="inline-flex rounded-control bg-scan-bg tv-p-3 *:tv-h-76 *:tv-w-76">
            <QrCode value={checkIn.qr} label={t('tvCheckInQr')} />
          </span>
          <span>{t('tvCheckInType')}</span>
          <b dir="ltr" className="tv-text-20 leading-heading font-bold tracking-widest">
            {checkIn.code}
          </b>
        </>
      )}
    </aside>
  );
}
