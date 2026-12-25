// «الملصق والبطاقة» at `/settings/whatsapp/poster` (slice A-09-05; drawing `A09Poster`, approved
// 2026-12-24; spec A-09 criteria 15, 50): the poster as it is printed, A4 for the wall or A5 for the
// desk, and the card reception shows. The clinic's own number is on both, so a support session gets
// neither.
import { Button, Callout, EmptyState, ToggleChip } from '@shifa/ui';
import { Link } from '@tanstack/react-router';
import { useMemo, useState } from 'react';
import { isOwner, useSignedIn } from '../account/data.ts';
import { buttonLinkClass } from '../admin/button-link.tsx';
import { HtmlPreview } from '../clinical/documents/paper.tsx';
import { PageDenied, PageFailed, PageLoading } from '../clinical/printing/page-parts.tsx';
import { useSameMember } from '../clinical/same-member.ts';
import { isSupport } from '../guard.ts';
import { nationalPhone } from '../patients/format.ts';
import { posterPaperHtml, printHtml } from '../print/document-page.ts';
import { type OptInPoster, useOptIn } from './data.ts';
import { OptInCardDialog } from './opt-in-card.tsx';
import { Column, Columns, MessagingCard, MessagingFrame, mayOpen, Points } from './parts.tsx';
import { useMessagingText } from './text.ts';

export function PosterPage() {
  const text = useMessagingText();
  const session = useSignedIn();
  const allowed = mayOpen(session, 'poster');
  const read = useOptIn(session?.tenantId ?? '', allowed);
  const invite = read.data;
  return (
    <MessagingFrame
      tab="poster"
      title="posterTitle"
      description="posterText"
      offline={text('posterOfflineText')}
    >
      {!allowed ? (
        <Column>
          {isSupport(session) ? (
            <PageDenied title={text('posterSupportTitle')} text={text('posterSupportText')} />
          ) : (
            <PageDenied title={text('posterDeniedTitle')} text={text('posterDeniedText')} />
          )}
        </Column>
      ) : invite ? (
        <Ready invite={invite} />
      ) : (
        <Column>
          {invite === null ? (
            <NoNumber owner={isOwner(session)} />
          ) : read.isError ? (
            <PageFailed title={text('posterFailedTitle')} retry={() => void read.refetch()} />
          ) : (
            <PageLoading />
          )}
        </Column>
      )}
    </MessagingFrame>
  );
}

function NoNumber({ owner }: { owner: boolean }) {
  const text = useMessagingText();
  return (
    <MessagingCard title={text('posterPreview')}>
      <EmptyState
        icon="phone"
        headingLevel={3}
        title={text('posterNoNumberTitle')}
        description={text('posterNoNumberText')}
        actions={
          owner ? (
            <Link to="/settings/whatsapp" className={buttonLinkClass('primary')}>
              {text('waTitle')}
            </Link>
          ) : undefined
        }
      />
    </MessagingCard>
  );
}

type Paper = 'a4' | 'a5';

function Ready({ invite }: { invite: OptInPoster }) {
  const text = useMessagingText();
  const [paper, setPaper] = useState<Paper>('a4');
  const [print, setPrint] = useState<'idle' | 'busy' | 'done' | 'failed'>('idle');
  const [card, setCard] = useState(false);
  const sameMember = useSameMember();
  const stopWord = text('stopWord');
  const html = useMemo(
    () => posterPaperHtml({ ...invite, phone: nationalPhone(invite.phone) }, stopWord, paper),
    [invite, stopWord, paper],
  );

  async function send() {
    setPrint('busy');
    try {
      // Whoever sits here once it is laid out may not be who asked: nothing opens over their page.
      await printHtml(html, sameMember());
      setPrint('done');
    } catch {
      setPrint('failed');
    }
  }

  const size = (value: Paper, label: string) => (
    <ToggleChip
      pressed={paper === value}
      onClick={() => {
        setPaper(value);
        setPrint('idle');
      }}
    >
      {label}
    </ToggleChip>
  );
  return (
    <Columns>
      <div className="min-w-0 lg:col-span-3">
        <HtmlPreview
          html={html}
          size={paper}
          label={text('posterPreview')}
          caption={text(paper === 'a4' ? 'posterA4' : 'posterA5')}
        />
      </div>
      <div className="flex min-w-0 flex-col gap-4 lg:col-span-2">
        <MessagingCard title={text('posterPrintTitle')}>
          <div role="group" aria-label={text('posterSizes')} className="flex flex-wrap gap-2">
            {size('a4', text('posterA4'))}
            {size('a5', text('posterA5'))}
          </div>
          <Button
            variant="primary"
            startIcon="printer"
            loading={print === 'busy'}
            onClick={() => void send()}
          >
            {text('posterPrint')}
          </Button>
          {print === 'done' && (
            <Callout tone="success" title={text('posterPrintedTitle')}>
              {text('posterPrintedText')}
            </Callout>
          )}
          {print === 'failed' && <Callout tone="danger">{text('posterPrintFailed')}</Callout>}
          <p className="m-0 text-caption leading-body text-text-muted">{text('posterChanged')}</p>
        </MessagingCard>
        <MessagingCard title={text('posterAlsoTitle')}>
          <Points items={[text('posterAlsoPapers')]} />
          <Button
            variant="secondary"
            startIcon="eye"
            onClick={() => {
              setCard(true);
            }}
          >
            {text('posterShowCard')}
          </Button>
        </MessagingCard>
      </div>
      {card && (
        <OptInCardDialog
          invite={invite}
          onClose={() => {
            setCard(false);
          }}
        />
      )}
    </Columns>
  );
}
