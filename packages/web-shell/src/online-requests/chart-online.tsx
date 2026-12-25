// Booking online on a patient's chart (slice A-11a-05; `A11Marks` states `chart`, `block`, `blocked`):
// the chart like this one while nobody said which they are, and «مسموح بالحجز عبر الإنترنت» with how
// often they stayed away. Nothing stops by itself; a member decides, and their name stays with it.
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  Button,
  Callout,
  type RecordHeaderBadge,
  Switch,
  useToast,
} from '@shifa/ui';
import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { useSignedIn } from '../account/data.ts';
import { useOnline } from '../appointments/book/use-booking.ts';
import { useCommand } from '../messaging/data.ts';
import { ChartCard } from '../patients/chart/cards.tsx';
import type { PatientChart } from '../patients/data.ts';
import { shortDate } from '../patients/format.ts';
import { useShell } from '../providers.tsx';
import { CompareDialog } from './compare-dialog.tsx';
import { decidesRequests } from './data.ts';
import { type RequestText, useRequestText } from './text.ts';

/** «من الإنترنت», «ملف مشابه», «لا يحجز عبر الإنترنت», beside the chart's other badges. */
export function onlineBadges(text: RequestText, chart: PatientChart): RecordHeaderBadge[] {
  return [
    ...(chart.origin === 'online'
      ? [{ label: text('chartOnline'), tone: 'outline' as const }]
      : []),
    ...(chart.similar === undefined
      ? []
      : [{ label: text('markSimilar'), tone: 'warning' as const }]),
    ...(chart.onlineBlocked === null
      ? []
      : [{ label: text('chartBlocked'), icon: 'minus' as const }]),
  ];
}

/** «هذا الملف يشبه ملف 10187.»; joined, the page goes on to the chart that stays. */
export function ChartSimilar({
  tenantId,
  chart,
  onReload,
}: {
  tenantId: string;
  chart: PatientChart;
  onReload: () => void;
}) {
  const text = useRequestText();
  const session = useSignedIn();
  const navigate = useNavigate();
  const toast = useToast();
  const [comparing, setComparing] = useState(false);
  const { similar } = chart;
  if (similar === undefined) return null;
  return (
    <>
      <Callout
        tone="warning"
        title={text('chartSimilarTitle', { number: similar.fileNumber })}
        action={
          decidesRequests(session) ? (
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
      {comparing && (
        <CompareDialog
          tenantId={tenantId}
          patientId={chart.id}
          onClose={() => {
            setComparing(false);
          }}
          onDone={(outcome) => {
            setComparing(false);
            if (outcome.kind === 'joined') {
              toast.show({
                type: 'success',
                title: text('joinedTitle', { number: outcome.fileNumber }),
              });
              void navigate({ to: '/patients/$id', params: { id: outcome.patientId } });
            } else {
              toast.show({ type: 'success', title: text('keptTitle') });
              onReload();
            }
          }}
        />
      )}
    </>
  );
}

export function OnlineBookingCard({
  chart,
  onChart,
  onReload,
}: {
  chart: PatientChart;
  onChart: (chart: PatientChart) => void;
  onReload: () => void;
}) {
  const text = useRequestText();
  const session = useSignedIn();
  const { shell } = useShell();
  const online = useOnline();
  const toast = useToast();
  const { busy, send } = useCommand();
  const [asking, setAsking] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const blocked = chart.onlineBlocked;
  if (!decidesRequests(session) || chart.state !== 'active') return null;

  async function set(block: boolean) {
    setFailed(null);
    const outcome = await send(
      (commandId) =>
        shell.api.PUT('/patients/{id}/online-booking', {
          params: { path: { id: chart.id } },
          body: { commandId, blocked: block, expectedUpdatedAt: chart.updatedAt },
        }),
      `${String(block)} ${chart.updatedAt}`,
    );
    if (outcome.kind === 'ok') {
      onChart(outcome.data);
      toast.show({
        type: 'success',
        title: text(block ? 'blockedTitle' : 'allowedToast', { name: chart.displayName }),
      });
      return;
    }
    if (outcome.code === 'busy') return;
    setFailed(outcome.code);
    if (outcome.code !== 'network') onReload();
  }

  return (
    <ChartCard title={text('onlineCard')}>
      <Switch
        checked={blocked === null}
        disabled={busy || !online}
        description={
          blocked === null ? text('allowCount', { count: chart.noShowCount }) : text('blockedText')
        }
        onCheckedChange={(allowed) => {
          if (allowed) void set(false);
          else setAsking(true);
        }}
      >
        {text('allowSwitch')}
      </Switch>
      {blocked !== null && (
        <p className="m-0 text-caption leading-body text-text-muted">
          {blocked.byName === null
            ? text('blockedSinceNoName', { date: shortDate(blocked.at) })
            : text('blockedSince', { name: blocked.byName, date: shortDate(blocked.at) })}
        </p>
      )}
      {failed !== null && (
        <Callout tone="danger" data-code={failed}>
          {text(failed === 'stale' ? 'blockStale' : 'blockFailed')}
        </Callout>
      )}
      {asking && (
        <AlertDialog open onOpenChange={setAsking}>
          <AlertDialogContent
            title={text('blockTitle')}
            description={
              <span className="flex flex-col gap-3">
                <span>
                  {text('blockAbout', { name: chart.displayName, number: chart.fileNumber })}
                </span>
                <span>{text('blockText')}</span>
              </span>
            }
          >
            <AlertDialogCancel>{text('back')}</AlertDialogCancel>
            <AlertDialogAction onAction={() => set(true)}>{text('blockConfirm')}</AlertDialogAction>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </ChartCard>
  );
}
