// «الملصق» at `/settings/poster` (slice A-11a-03; `A11Poster`, approved 2026-12-24; spec A-11a criterion
// 13): the clinic's poster or one doctor's, for the door or for the desk. The paper on the screen is
// the one that is printed.
import { publicPageUrl } from '@shifa/contracts';
import { Button, Callout, Card, EmptyState, SegmentedControl, Select } from '@shifa/ui';
import { Link } from '@tanstack/react-router';
import { type ReactNode, useState } from 'react';
import { useSignedIn } from '../account/data.ts';
import { buttonLinkClass } from '../admin/button-link.tsx';
import { HtmlPreview } from '../clinical/documents/paper.tsx';
import { Panel } from '../clinical/panel.tsx';
import { nationalPhone } from '../patients/format.ts';
import { posterPaper, printHtml } from '../print/document-page.ts';
import { useReadOnly } from '../support/support-banner.tsx';
import { usePosterData } from './data.ts';
import { Denied, Failed, Loading, PublicFrame } from './frame.tsx';
import { specialtyWord, titled, usePublicPageText } from './text.ts';

const ALL = 'all';
type Data = NonNullable<ReturnType<typeof usePosterData>['data']>;

function Frame({
  allowed,
  beside,
  children,
}: {
  allowed: boolean;
  beside?: ReactNode;
  children: ReactNode;
}) {
  const text = usePublicPageText();
  return (
    <PublicFrame
      from={
        <Link key="settings" to="/settings">
          {text('settings')}
        </Link>
      }
      title={text('tabPoster')}
      text={text('posterText')}
      beside={beside}
      tab="poster"
      allowed={allowed}
    >
      {children}
    </PublicFrame>
  );
}

function Whole({ data }: { data: Data }) {
  const text = usePublicPageText();
  const support = useReadOnly();
  const [who, setWho] = useState(ALL);
  const [paper, setPaper] = useState<'a4' | 'a5'>('a4');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  // A doctor no longer listed leaves the clinic's own poster.
  const doctor = data.doctors.find((d) => d.slug === who);
  const html = posterPaper({
    paper,
    clinicName: data.clinicName,
    url: publicPageUrl(data.site, data.address, doctor?.slug),
    phone: data.phone === null ? null : nationalPhone(data.phone),
    doctor: doctor
      ? {
          name: titled(text, doctor.name),
          specialty: specialtyWord(text, doctor.specialty),
        }
      : null,
  });
  // Printing needs no line: the paper is whole on the device.
  const print = async () => {
    setBusy(true);
    setFailed(false);
    try {
      await printHtml(html);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Frame
      allowed
      beside={
        <Button
          variant="primary"
          startIcon="printer"
          loading={busy}
          disabled={support}
          onClick={() => void print()}
        >
          {text('posterPrint')}
        </Button>
      }
    >
      {failed && <Callout tone="danger">{text('posterPrintFailed')}</Callout>}
      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-3">
        <Panel title={text('posterWhat')}>
          <Select
            label={text('posterWho')}
            items={[
              { value: ALL, label: text('posterAll') },
              ...data.doctors.map((d) => ({
                value: d.slug,
                label: titled(text, d.name),
              })),
            ]}
            value={doctor?.slug ?? ALL}
            onValueChange={(value) => {
              setWho(value ?? ALL);
            }}
          />
          <SegmentedControl
            aria-label={text('posterSize')}
            items={[
              { value: 'a4', label: text('posterDoor', { paper: 'A4' }) },
              { value: 'a5', label: text('posterDesk', { paper: 'A5' }) },
            ]}
            value={paper}
            onValueChange={(value) => {
              setPaper(value === 'a5' ? 'a5' : 'a4');
            }}
          />
          <p className="m-0 text-caption leading-body text-text-muted">{text('posterStays')}</p>
        </Panel>
        <div className="flex min-w-0 justify-center rounded-surface bg-bg-surface-raised p-4 xl:col-span-2">
          <HtmlPreview
            html={html}
            size={paper}
            label={text('posterPreview')}
            caption={paper.toUpperCase()}
            wide={paper === 'a4'}
            live
          />
        </div>
      </div>
    </Frame>
  );
}

export function PagePosterPage() {
  const text = usePublicPageText();
  const session = useSignedIn();
  const tenantId = session?.tenantId ?? '';
  const allowed = session?.permissions.includes('public.page.manage') === true;
  const read = usePosterData(tenantId, allowed);
  if (!session) return null;
  if (allowed && read.data) return <Whole data={read.data} />;
  let body: ReactNode;
  if (!allowed)
    body = <Denied title={text('posterDeniedTitle')}>{text('posterDeniedText')}</Denied>;
  else if (read.data === null)
    body = (
      <Card className="p-(--shifa-card-padding)">
        <EmptyState
          icon="printer"
          headingLevel={2}
          title={text('posterFirstTitle')}
          description={text('posterFirstText')}
          actions={
            <Link to="/settings/public-page" className={buttonLinkClass('primary')}>
              {text('posterFirstGo')}
            </Link>
          }
        />
      </Card>
    );
  else if (read.isError) body = <Failed retry={() => void read.refetch()} />;
  else body = <Loading />;
  return <Frame allowed={allowed}>{body}</Frame>;
}
