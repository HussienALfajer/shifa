// «إعدادات الدور» (slice A-05-15; drawing `A05QueueSettings`, approved 2026-12-01; spec A-05
// criteria 5, 14, 29, 44; screen contract section «إعدادات الدور»): a tab beside A-04's settings
// for `queue.setup.manage` (the owner; a support session reads). The branch's doctors, each with
// their walk-in rule, its live example and their default room; the branch's ticket width and
// label with the test ticket. A rule saved applies from the doctor's next occurrence (G16);
// 409 `stale` reads the settings again and says so; nothing is saved without «حفظ».
import { Button, Callout, EmptyState, SkeletonGroup, SkeletonText, useToast } from '@shifa/ui';
import { useQueryClient } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { useMemo, useState } from 'react';
import { useActiveClinic, useSignedIn } from '../../account/data.ts';
import { buttonLinkClass } from '../../admin/button-link.tsx';
import { useShell } from '../../providers.tsx';
import { SchedulingFrame, type SchedulingPlace } from '../../scheduling/frame.tsx';
import type { QueueTicket } from '../data.ts';
import { type Printing, PrintSheet } from '../print-sheet.tsx';
import { BranchCard, type BranchDraft } from './branch-card.tsx';
import { type DoctorDraft, DoctorRow, wallDate } from './doctor-row.tsx';
import {
  type Outcome,
  type QueueSettings,
  settingsKey,
  setupWrites,
  useBranchZone,
  useQueueSettings,
} from './setup-data.ts';
import { type SetupText, useSetupText } from './text.ts';

export function QueueSettingsPage() {
  const text = useSetupText();
  return (
    <SchedulingFrame
      tab="queue"
      own={false}
      title={() => text('settingsTitle')}
      subtitle={(place) => text('settingsLine', { branch: place.branchName })}
    >
      {(place) => <SettingsBody key={place.branchId} place={place} />}
    </SchedulingFrame>
  );
}

function Loading() {
  const text = useSetupText();
  return (
    <SkeletonGroup
      label={text('loading')}
      className="rounded-surface border border-border-default bg-bg-surface p-4"
    >
      <SkeletonText lines={6} />
    </SkeletonGroup>
  );
}

/** What a refusal says (409 `stale` reads again first). */
function refusal<T>(result: Outcome<T>, text: SetupText): string {
  if (result.kind === 'noAnswer') return text('noAnswer');
  if (result.kind === 'refused' && result.code === 'stale') return text('stale');
  return text('refused');
}

function SettingsBody({ place }: { place: SchedulingPlace }) {
  const text = useSetupText();
  const { shell } = useShell();
  const toast = useToast();
  const queryClient = useQueryClient();
  const session = useSignedIn();
  const clinic = useActiveClinic(session);
  const { tenantId, branchId, branchName, access } = place;
  const read = useQueueSettings(tenantId, branchId);
  const writes = useMemo(() => setupWrites(shell.api), [shell.api]);
  const [busy, setBusy] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [printing, setPrinting] = useState<Printing | null>(null);
  // Rows start again from the server's values after a fresh read (`stale`); the ticket card also
  // after its own save, leaving the doctors' unsaved edits as they are.
  const [round, setRound] = useState(0);
  const [branchRound, setBranchRound] = useState(0);
  const readOnly = access.readOnly;
  const key = settingsKey(tenantId, branchId);
  // `QueueSettings` carries no zone: the branch's, from GET /branches.
  const zone = useBranchZone(tenantId, branchId);

  if (read.isPending) return <Loading />;
  if (!read.data) {
    return (
      <EmptyState
        icon="warning"
        title={text('loadFailed')}
        description={text('loadFailedBody')}
        headingLevel={2}
        actions={
          <Button variant="primary" onClick={() => void read.refetch()}>
            {text('retry')}
          </Button>
        }
      />
    );
  }
  const settings = read.data;

  const afterRefusal = async (result: Outcome<unknown>) => {
    if (result.kind === 'refused' && result.code === 'stale') {
      await queryClient.invalidateQueries({ queryKey: key });
      setRound((r) => r + 1);
      toast.show({ title: text('stale'), type: 'warning' });
      return;
    }
    toast.show({ title: refusal(result, text), type: 'error' });
  };

  const saveDoctor = async (memberId: string, name: string, draft: DoctorDraft) => {
    setBusy(memberId);
    setSaved(null);
    const result = await writes.saveDoctor(branchId, memberId, {
      ...draft,
      expectedUpdatedAt: settings.updatedAt,
    });
    setBusy(null);
    if (result.kind !== 'ok') {
      await afterRefusal(result);
      return;
    }
    const { doctor, appliesFrom, updatedAt } = result.value;
    queryClient.setQueryData<QueueSettings>(key, (held) =>
      held
        ? {
            ...held,
            updatedAt,
            doctors: held.doctors.map((d) => (d.memberId === doctor.memberId ? doctor : d)),
          }
        : held,
    );
    setSaved(text('saved', { doctor: name, date: wallDate(appliesFrom, zone) }));
  };

  const saveBranch = async (draft: BranchDraft) => {
    setBusy('branch');
    const result = await writes.saveBranch(branchId, {
      ...draft,
      expectedUpdatedAt: settings.updatedAt,
    });
    setBusy(null);
    if (result.kind !== 'ok') {
      await afterRefusal(result);
      return;
    }
    const { branch, updatedAt } = result.value;
    queryClient.setQueryData<QueueSettings>(key, (held) =>
      held ? { ...held, branch, updatedAt } : held,
    );
    setBranchRound((r) => r + 1);
    toast.show({ title: text('branchSaved'), type: 'success' });
  };

  const first = settings.doctors[0];
  const room =
    settings.rooms.find((r) => r.id === first?.defaultRoomId)?.name ??
    settings.rooms[0]?.name ??
    text('noRoom');
  const sample = {
    clinicName: clinic?.name ?? '',
    branchName,
    doctorName: first?.name ?? text('sampleDoctor'),
    roomName: room,
  };

  return (
    <div className="flex flex-col gap-5">
      {saved !== null && (
        <Callout data-testid="queue-settings-saved" tone="success" icon="check-circle">
          {saved}
        </Callout>
      )}
      <section aria-label={text('doctorsTitle')} className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <h2 className="m-0 text-heading-sm font-semibold">{text('doctorsTitle')}</h2>
          <p className="m-0 text-caption text-text-muted">{text('doctorsBody')}</p>
        </div>
        {settings.doctors.length === 0 ? (
          <EmptyState
            art="jasmine"
            title={text('noDoctors')}
            description={text('noDoctorsBody')}
            headingLevel={3}
            actions={
              <Link to="/team" className={buttonLinkClass('primary')}>
                {text('toTeam')}
              </Link>
            }
          />
        ) : (
          <div className="flex flex-col rounded-surface border border-border-default bg-bg-surface">
            {settings.doctors.map((doctor) => (
              <DoctorRow
                key={`${doctor.memberId}-${String(round)}`}
                doctor={doctor}
                rooms={settings.rooms}
                timeZone={zone}
                readOnly={readOnly}
                busy={busy === doctor.memberId}
                onSave={(draft) => {
                  void saveDoctor(doctor.memberId, doctor.name, draft);
                }}
              />
            ))}
          </div>
        )}
      </section>
      <BranchCard
        key={`branch-${String(round)}-${String(branchRound)}`}
        settings={settings}
        place={sample}
        timeZone={zone}
        readOnly={readOnly}
        busy={busy === 'branch'}
        onSave={(draft) => {
          void saveBranch(draft);
        }}
        onPrint={(ticket: QueueTicket) => {
          setPrinting({ kind: 'ticket', ticket, timeZone: zone });
        }}
      />
      {printing && (
        <PrintSheet
          key={printing.kind === 'ticket' ? printing.ticket.printedAt : ''}
          printing={printing}
        />
      )}
    </div>
  );
}
