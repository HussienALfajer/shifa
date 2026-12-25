// «الرسائل» on the clinic page (slice A-09-05; drawing `A09ClinicMessaging`, approved 2026-12-24; spec
// A-09 criteria 31, 46): how the clinic's WhatsApp stands, what left and what did not in 30 days, and
// the stop of this clinic's sending with a reason its owner reads.
import { Badge, Button, Callout, UsageChart, useToast } from '@shifa/ui';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useCommand } from '../messaging/data.ts';
import { Figures, RefusalCallout } from '../messaging/parts.tsx';
import { type MessagingText, momentOf, seenOf, useMessagingText } from '../messaging/text.ts';
import { useShell } from '../providers.tsx';
import {
  type ClinicMessaging,
  clinicMessagingKey,
  ReasonDialog,
  STATE_LOOK,
  useClinicMessaging,
} from './messaging-parts.tsx';
import { TabCard, TabFailed, TabLoading, TabStack } from './tab-parts.tsx';

export function MessagingTab({ clinicId, name }: { clinicId: string; name: string }) {
  const read = useClinicMessaging(clinicId);
  if (read.isPending) return <TabLoading label="clinicLoading" />;
  if (!read.data) return <TabFailed retry={read.refetch} />;
  return (
    <Loaded
      clinicId={clinicId}
      name={name}
      messaging={read.data}
      reread={() => void read.refetch()}
    />
  );
}

/** Where nothing was ever linked there is nothing to stop and nothing to count. */
const NEVER: ReadonlySet<ClinicMessaging['state']> = new Set(['not_included', 'not_linked']);

/** Why it does not send, in one callout; null while it does. */
function trouble(text: MessagingText, m: ClinicMessaging) {
  const when = m.since === null ? '' : momentOf(text, m.since);
  switch (m.state) {
    case 'paused':
      return {
        title: text('adminPausedTitle', { when }),
        body: text('adminPausedText', {
          until: m.pausedUntil === null ? '' : momentOf(text, m.pausedUntil),
        }),
      };
    case 'awaiting_resume':
      return { title: text('adminAwaitingTitle'), body: text('adminAwaitingText') };
    case 'unlinked_by_phone':
      return { title: text('adminUnlinkedTitle', { when }), body: text('adminUnlinkedText') };
    case 'gateway_down':
      return { title: text('adminDownTitle', { when }), body: text('adminDownText') };
    case 'stopped_by_platform':
      return m.stopped
        ? {
            title: text('adminStoppedTitle', {
              when: m.stoppedAt === null ? when : momentOf(text, m.stoppedAt),
            }),
            body: text('adminStoppedText', { reason: m.stopReason ?? '' }),
          }
        : { title: text('adminStoppedAll'), body: null };
    case 'linked':
    case 'linking':
    case 'scanning':
    case 'not_linked':
    case 'not_included':
      return null;
  }
}

function subLine(text: MessagingText, m: ClinicMessaging): string | undefined {
  if (m.state === 'not_included') return text('adminNotIncluded');
  if (m.state === 'not_linked') return text('adminNeverLinked');
  return m.since === null ? undefined : text('adminSince', { when: momentOf(text, m.since) });
}

function Loaded({
  clinicId,
  name,
  messaging: m,
  reread,
}: {
  clinicId: string;
  name: string;
  messaging: ClinicMessaging;
  reread: () => void;
}) {
  const text = useMessagingText();
  const { shell } = useShell();
  const queryClient = useQueryClient();
  const toast = useToast();
  const command = useCommand();
  const [asking, setAsking] = useState(false);
  const [refused, setRefused] = useState<string | null>(null);
  const look = STATE_LOOK[m.state];
  const why = trouble(text, m);

  async function set(stopped: boolean, reason: string | null) {
    setRefused(null);
    const outcome = await command.send(
      (commandId) =>
        shell.api.PUT('/platform/clinics/{id}/messaging/stop', {
          params: { path: { id: clinicId } },
          body: { commandId, expectVersion: m.version, stopped, reason },
        }),
      JSON.stringify([stopped, reason, m.version]),
    );
    if (outcome.kind === 'ok') {
      setAsking(false);
      queryClient.setQueryData(clinicMessagingKey(clinicId), outcome.data.messaging);
      toast.show({
        type: 'success',
        title: text(stopped ? 'adminStoppedDone' : 'adminAllowedDone'),
        description: stopped
          ? text('adminStoppedMoved', { count: outcome.data.movedToTasks })
          : text('adminAllowedText'),
      });
      return;
    }
    if (outcome.code === 'busy') return;
    setRefused(outcome.code);
    if (outcome.code === 'stale') reread();
  }

  const sum = (key: 'sent' | 'failed') => m.days.reduce((n, d) => n + d[key], 0);
  const chart = (key: 'sent' | 'failed') => (
    <TabCard
      title={text(key === 'sent' ? 'adminSentTitle' : 'adminFailedDaysTitle')}
      text={text(key === 'sent' ? 'adminDaysSent' : 'adminDaysFailed', { count: sum(key) })}
    >
      <UsageChart
        aria-label={text(key === 'sent' ? 'adminSentTitle' : 'adminFailedDaysTitle')}
        days={m.days.map((d) => ({ date: d.date, count: d[key] }))}
        unit={(count) => text('adminMessages', { count })}
      />
    </TabCard>
  );

  return (
    <TabStack>
      <TabCard
        title={text('adminClinicTitle')}
        text={subLine(text, m)}
        actions={
          <span data-testid="clinic-messaging" data-state={m.state}>
            <Badge tone={look.tone} icon={look.icon}>
              {text(look.word)}
            </Badge>
          </span>
        }
      >
        {why !== null && (
          <Callout
            tone={look.tone === 'danger' ? 'danger' : 'warning'}
            icon="warning"
            title={why.title}
          >
            {why.body}
          </Callout>
        )}
        <Figures
          items={[
            { key: 'seen', value: seenOf(text, m.lastSeenAt), label: text('statSeen') },
            { key: 'warnings', value: String(m.warnings30d), label: text('adminWarnings') },
            { key: 'hidden', value: String(m.hiddenNumbers), label: text('adminHidden') },
            { key: 'optIns', value: String(m.optIns), label: text('adminOptIns') },
          ]}
        />
        {!asking && <RefusalCallout code={refused} />}
        {m.stopped ? (
          <div>
            <Button
              variant="primary"
              startIcon="check"
              loading={command.busy}
              onClick={() => void set(false, null)}
            >
              {text('adminAllow')}
            </Button>
          </div>
        ) : (
          !NEVER.has(m.state) && (
            <div>
              <Button
                variant="danger"
                startIcon="x-circle"
                onClick={() => {
                  setRefused(null);
                  setAsking(true);
                }}
              >
                {text('adminStop')}
              </Button>
            </div>
          )
        )}
      </TabCard>
      {(!NEVER.has(m.state) || sum('sent') + sum('failed') > 0) && (
        <div className="grid items-start gap-5 xl:grid-cols-2">
          {chart('sent')}
          {chart('failed')}
        </div>
      )}
      <p className="m-0 text-caption leading-body text-text-muted">{text('adminNoPatients')}</p>
      {asking && (
        <ReasonDialog
          title={text('adminStopTitle', { clinic: name })}
          description={text('adminStopText')}
          warning={{ tone: 'warning', title: text('adminStopWaits'), text: text('adminStopOwner') }}
          hint={text('adminReasonHint')}
          confirm={text('adminStopConfirm')}
          danger
          busy={command.busy}
          refused={refused}
          onClose={() => {
            setAsking(false);
          }}
          onConfirm={(reason) => void set(true, reason)}
        />
      )}
    </TabStack>
  );
}
