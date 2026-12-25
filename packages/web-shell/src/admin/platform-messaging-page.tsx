// «واتساب المنصة» at `/whatsapp` on admin web (slice A-09-05; drawing `A09Platform`, approved
// 2026-12-24; spec A-09 criteria 32, 46, 58): the one number that proves phones, the clinics that need
// someone to look, and the stop of all clinics' sending, which verification outlives.
import {
  Badge,
  Button,
  Callout,
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
  useToast,
} from '@shifa/ui';
import { useQueryClient } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { type Outcome, useCommand } from '../messaging/data.ts';
import { LinkQr } from '../messaging/link-qr.tsx';
import { Columns, Figures, RefusalCallout, Steps } from '../messaging/parts.tsx';
import {
  isolated,
  type MessagingText,
  momentOf,
  seenOf,
  useMessagingText,
} from '../messaging/text.ts';
import { useShell } from '../providers.tsx';
import { AdminFrame } from './admin-frame.tsx';
import { buttonLinkClass } from './button-link.tsx';
import {
  type PlatformMessaging,
  platformMessagingKey,
  ReasonDialog,
  STATE_LOOK,
  type StateLook,
  usePlatformMessaging,
} from './messaging-parts.tsx';
import { TabCard, TabFailed, TabLoading, TabStack } from './tab-parts.tsx';

type Asked = 'stop' | 'allow' | 'unlink';
type Attention = PlatformMessaging['attention'][number];

export function PlatformMessagingPage() {
  const text = useMessagingText();
  const read = usePlatformMessaging();
  return (
    <AdminFrame title={text('adminNav')} description={text('platformText')}>
      {read.data ? (
        <Loaded page={read.data} reread={() => void read.refetch()} />
      ) : read.isError ? (
        <TabFailed retry={read.refetch} />
      ) : (
        <TabLoading label="clinicLoading" />
      )}
    </AdminFrame>
  );
}

const NUMBER_LOOK: Readonly<Record<PlatformMessaging['number']['state'], StateLook>> = {
  not_linked: STATE_LOOK.not_linked,
  scanning: STATE_LOOK.scanning,
  linking: STATE_LOOK.linking,
  linked: { word: 'platformWorks', tone: 'success', icon: 'check-circle' },
  unlinked_by_phone: { word: 'platformStopped', tone: 'danger', icon: 'x-circle' },
  gateway_down: { word: 'platformStopped', tone: 'danger', icon: 'x-circle' },
};

function Loaded({ page, reread }: { page: PlatformMessaging; reread: () => void }) {
  const text = useMessagingText();
  const { shell } = useShell();
  const queryClient = useQueryClient();
  const toast = useToast();
  const command = useCommand();
  const [asked, setAsked] = useState<Asked | null>(null);
  const [refused, setRefused] = useState<string | null>(null);
  /** Counts the codes asked for: each is a reading of its own. */
  const [turn, setTurn] = useState(0);

  function take(outcome: Outcome<PlatformMessaging>): boolean {
    if (outcome.kind === 'ok') {
      queryClient.setQueryData(platformMessagingKey, outcome.data);
      setAsked(null);
      return true;
    }
    if (outcome.code !== 'busy') setRefused(outcome.code);
    if (outcome.code === 'already_linked') reread();
    return false;
  }

  async function link() {
    setRefused(null);
    const outcome = await command.send(
      (commandId) => shell.api.POST('/platform/messaging/link', { body: { commandId } }),
      'link',
    );
    if (take(outcome)) setTurn((n) => n + 1);
  }
  async function unlink() {
    setRefused(null);
    take(await command.send(() => shell.api.DELETE('/platform/messaging/link'), 'unlink'));
  }
  async function stopAll(stopped: boolean, reason: string) {
    setRefused(null);
    const outcome = await command.send(
      (commandId) =>
        shell.api.PUT('/platform/messaging/stop-all', { body: { commandId, stopped, reason } }),
      JSON.stringify([stopped, reason]),
    );
    if (take(outcome)) {
      toast.show({
        type: 'success',
        title: text(stopped ? 'platformStoppedDone' : 'platformAllowedDone'),
      });
    }
  }

  const ask = (next: Asked) => () => {
    setRefused(null);
    setAsked(next);
  };
  const close = () => {
    setAsked(null);
  };
  const { stoppedAll, clinics } = page;
  const linkedClinics = text('platformLinkedClinics', { count: clinics.linked });
  return (
    <TabStack>
      {stoppedAll.stopped && (
        <Callout
          tone="danger"
          icon="warning"
          title={text('platformHaltedTitle', {
            when: stoppedAll.at === null ? '' : momentOf(text, stoppedAll.at),
          })}
        >
          {text('platformHaltedText', { reason: stoppedAll.reason ?? '' })}
        </Callout>
      )}
      <NumberCard
        page={page}
        turn={turn}
        busy={command.busy}
        refused={asked === null ? refused : null}
        onLink={() => void link()}
        onStopLinking={() => void unlink()}
        onUnlink={ask('unlink')}
        onMoved={reread}
      />
      <TabCard
        title={text('platformAll')}
        text={[
          linkedClinics,
          text('platformSentToday', { count: clinics.sentToday }),
          text('platformFailedToday', { count: clinics.failedToday }),
        ].join(' · ')}
        actions={
          stoppedAll.stopped ? (
            <Button variant="primary" startIcon="check" onClick={ask('allow')}>
              {text('adminAllow')}
            </Button>
          ) : (
            <Button variant="danger" startIcon="x-circle" onClick={ask('stop')}>
              {text('platformStopAll')}
            </Button>
          )
        }
      >
        <h3 className="m-0 text-data leading-body font-semibold">{text('platformAttention')}</h3>
        {page.attention.length === 0 ? (
          <p className="m-0 text-data leading-body text-text-muted">
            {text(clinics.linked === 0 ? 'platformAttentionNobody' : 'platformAttentionNone')}
          </p>
        ) : (
          <ul className="m-0 list-none overflow-hidden rounded-control border border-border-default p-0">
            {page.attention.map((item) => (
              <AttentionRow key={`${item.clinicId}:${item.state}`} item={item} />
            ))}
          </ul>
        )}
      </TabCard>
      {asked === 'stop' && (
        <ReasonDialog
          title={text('platformStopTitle')}
          description={linkedClinics}
          warning={{
            tone: 'danger',
            title: text('platformStopWaiting', { count: page.waiting }),
            text: text('platformStopText'),
          }}
          hint={text('adminReasonAllHint')}
          confirm={text('platformStopAll')}
          danger
          busy={command.busy}
          refused={refused}
          onClose={close}
          onConfirm={(reason) => void stopAll(true, reason)}
        />
      )}
      {asked === 'allow' && (
        <ReasonDialog
          title={text('platformAllowTitle')}
          description={linkedClinics}
          warning={{
            tone: 'warning',
            title: text('platformAllowWarned'),
            text: text('platformAllowText'),
          }}
          hint={text('adminReasonLogHint')}
          confirm={text('adminAllow')}
          busy={command.busy}
          refused={refused}
          onClose={close}
          onConfirm={(reason) => void stopAll(false, reason)}
        />
      )}
      {asked === 'unlink' && (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open) close();
          }}
        >
          <DialogContent
            title={text('platformUnlinkTitle')}
            description={text('platformUnlinkText')}
            closeLabel={text('close')}
          >
            <Callout tone="danger" icon="warning" title={text('platformUnlinkWarn')}>
              {text('platformUnlinkWarnText')}
            </Callout>
            <RefusalCallout code={refused} />
            <DialogActions>
              <DialogClose>{text('back')}</DialogClose>
              <Button variant="danger" loading={command.busy} onClick={() => void unlink()}>
                {text('unlinkConfirm')}
              </Button>
            </DialogActions>
          </DialogContent>
        </Dialog>
      )}
    </TabStack>
  );
}

function NumberCard({
  page,
  turn,
  busy,
  refused,
  onLink,
  onStopLinking,
  onUnlink,
  onMoved,
}: {
  page: PlatformMessaging;
  turn: number;
  busy: boolean;
  refused: string | null;
  onLink: () => void;
  onStopLinking: () => void;
  onUnlink: () => void;
  onMoved: () => void;
}) {
  const text = useMessagingText();
  const { number } = page;
  const { state } = number;
  const look = NUMBER_LOOK[state];
  const scanning = state === 'scanning' || state === 'linking';
  const broken = state === 'unlinked_by_phone' || state === 'gateway_down';
  const sub = scanning
    ? text('platformScanSub')
    : number.phoneMasked === null
      ? text('platformNone')
      : `${text('stateNumber')} ${isolated(number.phoneMasked)}`;
  return (
    <TabCard
      title={text('platformNumber')}
      text={sub}
      actions={
        <span data-testid="platform-number" data-state={state}>
          <Badge tone={look.tone} icon={look.icon}>
            {text(look.word)}
          </Badge>
        </span>
      }
    >
      {broken && (
        <Callout tone="danger" icon="warning" title={text('platformDownTitle')}>
          {text(state === 'gateway_down' ? 'platformGatewayText' : 'platformUnlinkedText')}
        </Callout>
      )}
      {scanning && (
        <Columns even>
          <LinkQr
            key={turn}
            of="platform"
            linking={state === 'linking'}
            expiredText={text('scanExpired', { minutes: 5 })}
            busy={busy}
            onMoved={onMoved}
            onAgain={onLink}
          />
          <Steps
            items={[
              text('platformStepOpen'),
              text('platformStepDevices'),
              text('platformStepScan'),
            ]}
          />
        </Columns>
      )}
      {!scanning && state !== 'not_linked' && (
        <Figures
          items={[
            { key: 'seen', value: seenOf(text, number.lastSeenAt), label: text('statSeen') },
            {
              key: 'verified',
              value: String(number.today.verified),
              label: text('platformVerified'),
            },
            {
              key: 'incomplete',
              value: String(number.today.incomplete),
              label: text('platformIncomplete'),
            },
            { key: 'hidden', value: String(number.today.hidden), label: text('platformHidden') },
          ]}
        />
      )}
      <RefusalCallout code={refused} />
      <div className="flex flex-wrap gap-3">
        {(state === 'not_linked' || state === 'unlinked_by_phone') && (
          <Button variant="primary" startIcon="phone" loading={busy} onClick={onLink}>
            {text(state === 'not_linked' ? 'platformLink' : 'platformLinkAgain')}
          </Button>
        )}
        {scanning && (
          <Button variant="ghost" disabled={busy} onClick={onStopLinking}>
            {text('scanStop')}
          </Button>
        )}
        {(state === 'linked' || state === 'gateway_down') && (
          <Button variant="ghost" startIcon="x-circle" onClick={onUnlink}>
            {text('unlinkOpen')}
          </Button>
        )}
      </div>
      <p className="m-0 text-caption leading-body text-text-muted">{text('platformNever')}</p>
    </TabCard>
  );
}

function sinceLine(text: MessagingText, item: Attention): string {
  const when = momentOf(text, item.since);
  switch (item.state) {
    case 'unlinked_by_phone':
      return text('platformSinceUnlinked', { when });
    case 'gateway_down':
      return text('platformSinceDown', { when });
    case 'unseen':
      return text('platformSinceUnseen', { when });
    case 'paused':
    case 'awaiting_resume':
      return text('platformSinceWarned', { when });
  }
}

function AttentionRow({ item }: { item: Attention }) {
  const text = useMessagingText();
  const look = STATE_LOOK[item.state];
  return (
    <li
      data-clinic={item.clinicId}
      className="flex flex-wrap items-center gap-3 border-b border-border-default px-4 py-3 last:border-b-0"
    >
      <div className="flex min-w-0 flex-1 basis-(--shifa-width-60) flex-col">
        <span className="text-data leading-body font-medium">{item.name}</span>
        <span className="text-caption leading-body text-text-muted">{sinceLine(text, item)}</span>
      </div>
      <Badge tone={look.tone} icon={look.icon}>
        {text(look.word)}
      </Badge>
      <Link
        to="/clinics/$id"
        params={{ id: item.clinicId }}
        search={{ tab: 'messages' }}
        aria-label={text('platformOpenOf', { clinic: item.name })}
        className={buttonLinkClass('ghost')}
      >
        {text('platformOpen')}
      </Link>
    </li>
  );
}
