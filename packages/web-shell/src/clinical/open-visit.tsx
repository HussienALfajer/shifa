// The ways into a visit (slice A-07-11; spec A-07 criteria 1–3, 62): «فتح الزيارة» of the patient in
// the room («في الغرفة» opened it already; opening it here is the fallback), and «زيارة بدون موعد»
// from the chart, for a doctor who writes notes.
import {
  Button,
  Callout,
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
  Icon,
  Select,
  useToast,
} from '@shifa/ui';
import { Link, useNavigate } from '@tanstack/react-router';
import { useRef, useState } from 'react';
import { useSignedIn } from '../account/data.ts';
import { buttonLinkClass } from '../admin/button-link.tsx';
import { useOnline } from '../appointments/book/use-booking.ts';
import { useTypes } from '../appointments/data.ts';
import { useShell } from '../providers.tsx';
import type { QueueEntry } from '../queue/data.ts';
import { clinicalResult, opensVisits } from './data.ts';
import { useClinicalText } from './text.ts';

export function OpenVisitButton({
  entry,
  branchId,
}: {
  entry: QueueEntry;
  /** The branch «دوري» shows, when it is not the session's. */
  branchId: string | null;
}) {
  const text = useClinicalText();
  const toast = useToast();
  const navigate = useNavigate();
  const session = useSignedIn();
  const online = useOnline();
  const { shell } = useShell();
  const [busy, setBusy] = useState(false);
  const branch = branchId ?? session?.branchId ?? null;
  if (entry.visit)
    return (
      <Link
        data-testid="my-queue-visit"
        to="/visits/$id"
        params={{ id: entry.visit.id }}
        className={buttonLinkClass('secondary')}
      >
        <Icon name="stethoscope" />
        {text('openVisit')}
      </Link>
    );
  if (!opensVisits(session) || branch === null) return null;
  const open = async () => {
    setBusy(true);
    const result = await clinicalResult(() =>
      shell.api.POST('/clinical/visits', {
        body: {
          commandId: crypto.randomUUID(),
          patientId: entry.patient.id,
          appointmentId: entry.appointmentId,
          branchId: branch,
        },
      }),
    );
    setBusy(false);
    if (result.kind === 'ok') {
      await navigate({ to: '/visits/$id', params: { id: result.value.id } });
      return;
    }
    const left = result.kind === 'refused' && result.reasons.includes('appointment_not_in_room');
    toast.show({ type: 'error', title: text(left ? 'openVisitNotInRoom' : 'openVisitFailed') });
  };
  return (
    <Button
      variant="secondary"
      startIcon="stethoscope"
      loading={busy}
      disabled={!online}
      onClick={open}
    >
      {text('openVisit')}
    </Button>
  );
}

/** «زيارة بدون موعد» on a chart; nothing for who writes no notes or works in no branch. */
export function WalkInVisitButton({ patientId, name }: { patientId: string; name: string }) {
  const text = useClinicalText();
  const session = useSignedIn();
  const online = useOnline();
  const [open, setOpen] = useState(false);
  if (!session || !opensVisits(session) || session.branchId === null) return null;
  return (
    <>
      <Button
        variant="secondary"
        startIcon="stethoscope"
        disabled={!online}
        onClick={() => {
          setOpen(true);
        }}
      >
        {text('walkInOpen')}
      </Button>
      {open && (
        <WalkInDialog
          tenantId={session.tenantId ?? ''}
          branchId={session.branchId}
          patientId={patientId}
          name={name}
          onClose={() => {
            setOpen(false);
          }}
        />
      )}
    </>
  );
}

function WalkInDialog({
  tenantId,
  branchId,
  patientId,
  name,
  onClose,
}: {
  tenantId: string;
  branchId: string;
  patientId: string;
  name: string;
  onClose: () => void;
}) {
  const text = useClinicalText();
  const navigate = useNavigate();
  const online = useOnline();
  const { shell } = useShell();
  const types = useTypes(tenantId, true);
  const [typeId, setTypeId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [failed, setFailed] = useState<'walkInFailed' | 'walkInRefused' | null>(null);
  // The same visit after a lost answer, never a second one.
  const commandId = useRef(crypto.randomUUID());

  const open = async () => {
    if (typeId === null) {
      setError(text('walkInTypeMissing'));
      return;
    }
    setBusy(true);
    setFailed(null);
    const result = await clinicalResult(() =>
      shell.api.POST('/clinical/visits', {
        body: { commandId: commandId.current, patientId, visitTypeId: typeId, branchId },
      }),
    );
    setBusy(false);
    if (result.kind === 'ok') {
      await navigate({ to: '/visits/$id', params: { id: result.value.id } });
      return;
    }
    if (result.kind === 'refused' && result.reasons.includes('not_offered'))
      setError(text('walkInTypeNotOffered'));
    else setFailed(result.kind === 'refused' ? 'walkInRefused' : 'walkInFailed');
  };

  return (
    <Dialog
      open
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <DialogContent title={text('walkInTitle', { name })} description={text('walkInText')}>
        <div className="flex flex-col gap-4">
          {failed !== null && <Callout tone="danger">{text(failed)}</Callout>}
          {types.isError && (
            <Callout
              tone="danger"
              action={
                <Button variant="secondary" size="sm" onClick={() => void types.refetch()}>
                  {text('retry')}
                </Button>
              }
            >
              {text('walkInTypesFailed')}
            </Callout>
          )}
          <Select
            label={text('walkInType')}
            required
            placeholder={text('walkInTypePlaceholder')}
            value={typeId}
            disabled={busy || types.data === undefined}
            items={(types.data ?? []).map((t) => ({ value: t.id, label: t.name }))}
            onValueChange={(value) => {
              commandId.current = crypto.randomUUID();
              setTypeId(value);
              setError(null);
              setFailed(null);
            }}
            {...(error === null ? {} : { error })}
          />
        </div>
        <DialogActions>
          <DialogClose>{text('cancel')}</DialogClose>
          <Button variant="primary" loading={busy} disabled={!online} onClick={open}>
            {text('walkInConfirm')}
          </Button>
        </DialogActions>
      </DialogContent>
    </Dialog>
  );
}
