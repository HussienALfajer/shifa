// «الشاشات» (slice A-05-15; drawing `A05Screens`, approved 2026-12-01; spec A-05 criteria 19, 29,
// 45; screen contract section «الشاشات»): the branch's waiting-room screens as cards (what each
// shows, its state, last seen, last call, the device), the note that the reception's own window
// needs no pairing (tier 1), «إضافة شاشة» in three steps (its own URL, so the TV's QR opens it with
// the code filled, I19), rename and what it shows, «اختبار الشاشة», and revoke asked once (G20).
// `queue.setup.manage`; a support session reads. The card itself, with its sound: `screen-card.tsx`.
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  Button,
  Callout,
  EmptyState,
  SkeletonGroup,
  SkeletonText,
  toWesternDigits,
  useToast,
} from '@shifa/ui';
import { Link, useNavigate, useSearch } from '@tanstack/react-router';
import { useMemo, useState } from 'react';
import { useShell } from '../../providers.tsx';
import { SchedulingFrame, type SchedulingPlace } from '../../scheduling/frame.tsx';
import { useVoiceText } from '../../voice/text.ts';
import { soundTestToast, useHasVoice, useTesting } from '../screen-sound.tsx';
import { useQueueText } from '../text.ts';
import { AddScreenDialog } from './add-screen.tsx';
import { EditScreenDialog } from './edit-screen.tsx';
import { ScreenCard } from './screen-card.tsx';
import type { Pickable } from './screen-form.tsx';
import {
  type QueueScreen,
  setupWrites,
  useBranchZone,
  useQueueScreens,
  useQueueSettings,
} from './setup-data.ts';
import { testToast, useSetupText } from './text.ts';

const PAGE = '/settings/screens';
const ADD = '/settings/screens/add';
const CODE = /^\d{6}$/;

export function QueueScreensPage() {
  return <Screens adding={false} />;
}

/** `/settings/screens/add?code=482913`: the add dialog open, the code filled (I19). */
export function QueueScreenAddPage() {
  return <Screens adding />;
}

function Screens({ adding }: { adding: boolean }) {
  const text = useSetupText();
  return (
    <SchedulingFrame
      tab="screens"
      own={false}
      title={() => text('screensTitle')}
      subtitle={(place) => text('screensLine', { branch: place.branchName })}
    >
      {(place) => <ScreensBody key={place.branchId} place={place} adding={adding} />}
    </SchedulingFrame>
  );
}

type Ask = { kind: 'edit' | 'revoke' | 'pair'; screen: QueueScreen } | null;

function ScreensBody({ place, adding }: { place: SchedulingPlace; adding: boolean }) {
  const text = useSetupText();
  const { shell } = useShell();
  const toast = useToast();
  const navigate = useNavigate();
  const search: { code?: unknown } = useSearch({ strict: false });
  const { tenantId, branchId, access } = place;
  const list = useQueueScreens(tenantId, branchId);
  const settings = useQueueSettings(tenantId, branchId);
  const zone = useBranchZone(tenantId, branchId);
  const writes = useMemo(() => setupWrites(shell.api), [shell.api]);
  const [ask, setAsk] = useState<Ask>(null);
  const [revoked, setRevoked] = useState<string | null>(null);
  const readOnly = access.readOnly;
  const words = useQueueText();
  const voiceText = useVoiceText();
  const testing = useTesting();
  const hasVoice = useHasVoice(
    tenantId,
    branchId,
    (list.data ?? []).some((s) => s.sound.state !== 'off'),
    (list.data ?? []).length > 0,
  );
  const pick: Pickable = {
    doctors: (settings.data?.doctors ?? []).map((d) => ({ id: d.memberId, name: d.name })),
    rooms: settings.data?.rooms ?? [],
  };
  // The router reads `?code=482913` as a number; a code with a leading zero stays a string.
  const raw =
    typeof search.code === 'string'
      ? toWesternDigits(search.code)
      : typeof search.code === 'number'
        ? String(search.code)
        : '';
  const code = CODE.test(raw) ? raw : '';
  const reread = () => void list.refetch();
  const openAdd = () => {
    void navigate({ to: ADD });
  };
  const closeAdd = () => {
    void navigate({ to: PAGE, search: {} });
  };

  const test = async (screen: QueueScreen) => {
    const result = await writes.test(screen.id);
    toast.show(testToast(text, screen.name, result));
  };
  const testSound = async (screen: QueueScreen) => {
    const result = await writes.test(screen.id, true);
    if (result.kind === 'ok') testing.start(screen.id);
    // Refused: the screen or its sound is not what the card says.
    else if (result.kind === 'refused') reread();
    toast.show(soundTestToast(words, screen.name, result) ?? testToast(text, screen.name, result));
  };
  const revoke = async (screen: QueueScreen) => {
    const result = await writes.revoke(screen.id);
    setAsk(null);
    if (result.kind === 'ok' || (result.kind === 'refused' && result.status === 404)) {
      setRevoked(screen.name);
      await list.refetch();
      return;
    }
    toast.show({ title: text(result.kind === 'noAnswer' ? 'noAnswer' : 'refused'), type: 'error' });
  };

  const addButton = (
    <Button variant="primary" startIcon="plus" onClick={openAdd}>
      {text('add')}
    </Button>
  );

  let body;
  if (list.isPending || settings.isPending) {
    body = (
      <SkeletonGroup
        label={text('loading')}
        className="rounded-surface border border-border-default bg-bg-surface p-4"
      >
        <SkeletonText lines={6} />
      </SkeletonGroup>
    );
  } else if (!list.data || !settings.data) {
    // The doctors and rooms a screen may show come from the settings read: without it no screen
    // can be added (the QR's add page included) or changed.
    body = (
      <EmptyState
        icon="warning"
        title={text('screensFailed')}
        description={text('loadFailedBody')}
        headingLevel={2}
        actions={
          <Button
            variant="primary"
            onClick={() => {
              void list.refetch();
              void settings.refetch();
            }}
          >
            {text('retry')}
          </Button>
        }
      />
    );
  } else if (list.data.length === 0) {
    body = (
      <EmptyState
        art="star"
        title={text('none')}
        description={text('noneBody')}
        headingLevel={2}
        actions={readOnly ? undefined : addButton}
      />
    );
  } else {
    body = (
      <div className="grid items-start gap-4 lg:grid-cols-2">
        {list.data.map((screen) => (
          <ScreenCard
            key={screen.id}
            screen={screen}
            zone={zone}
            readOnly={readOnly}
            hasVoice={hasVoice}
            testing={testing.id === screen.id}
            onAction={(action) => {
              if (action === 'test') void test(screen);
              else if (action === 'sound') void testSound(screen);
              else setAsk({ kind: action, screen });
            }}
          />
        ))}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {!readOnly && list.data !== undefined && list.data.length > 0 && (
        <div className="flex justify-end">{addButton}</div>
      )}
      {hasVoice && (
        <Link to="/settings/voice" className="self-start text-data font-medium text-brand-primary">
          {voiceText('settingsLink')}
        </Link>
      )}
      <Callout data-testid="screens-tier1" tone="info">
        {text('tier1Note')}
      </Callout>
      {revoked !== null && (
        <Callout data-testid="screens-revoked" tone="success" icon="check-circle">
          {text('revoked', { name: revoked })}
        </Callout>
      )}
      {body}
      {!readOnly && adding && settings.data && (
        <AddScreenDialog
          branchId={branchId}
          branchName={place.branchName}
          pick={pick}
          writes={writes}
          code={code}
          resume={null}
          onSaved={reread}
          onClose={closeAdd}
        />
      )}
      {ask?.kind === 'pair' && (
        <AddScreenDialog
          branchId={branchId}
          branchName={place.branchName}
          pick={pick}
          writes={writes}
          code=""
          resume={ask.screen}
          onSaved={reread}
          onClose={() => {
            setAsk(null);
          }}
        />
      )}
      {ask?.kind === 'edit' && (
        <EditScreenDialog
          screen={ask.screen}
          pick={pick}
          writes={writes}
          onSaved={reread}
          onClose={() => {
            setAsk(null);
          }}
        />
      )}
      {ask?.kind === 'revoke' && (
        <AlertDialog
          open
          onOpenChange={(open) => {
            if (!open) setAsk(null);
          }}
        >
          <AlertDialogContent
            title={text('revokeTitle', { name: ask.screen.name })}
            description={text('revokeBody')}
          >
            <AlertDialogCancel>{text('back')}</AlertDialogCancel>
            <AlertDialogAction onAction={() => revoke(ask.screen)}>
              {text('revoke')}
            </AlertDialogAction>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </div>
  );
}
