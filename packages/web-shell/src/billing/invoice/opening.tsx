// The invoice drawer's frame and its first step (slice A-06-11a; drawing `A06Invoice`): opened
// for a patient it asks the server for the draft (`POST /billing/invoices`: the appointment's own
// draft comes back, its type's service first); from the chart the doctor is chosen first, as the
// draft needs one. A lost answer keeps the command, so the retry finds the draft it may have made.
import {
  Button,
  Callout,
  Drawer,
  DrawerActions,
  DrawerContent,
  Select,
  SkeletonGroup,
  SkeletonText,
} from '@shifa/ui';
import { useQueryClient } from '@tanstack/react-query';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { useShell } from '../../providers.tsx';
import {
  type Command,
  type Invoice,
  invoiceKey,
  invoiceWrites,
  newCommand,
  type OpenTarget,
} from '../invoice-data.ts';
import { useBillingText } from '../text.ts';

/** Where the drawer opens: a patient's draft, or an invoice by id (with `pay`, the dialog at once). */
export type InvoiceTarget =
  | {
      kind: 'open';
      patientId: string;
      branchId: string;
      /** Null from the chart: the doctor is chosen in the drawer. */
      doctorMemberId: string | null;
      appointmentId?: string | undefined;
      doctors?: readonly { memberId: string; name: string; active: boolean }[] | undefined;
    }
  | { kind: 'read'; invoiceId: string; pay?: boolean | undefined };

export function Frame({
  title,
  description,
  onClose,
  children,
}: {
  title: ReactNode;
  description?: ReactNode;
  onClose: () => void;
  children: ReactNode;
}) {
  const text = useBillingText();
  return (
    <Drawer
      open
      side="end"
      size="wide"
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DrawerContent
        data-testid="invoice-drawer"
        title={title}
        description={description}
        closeLabel={text('invClose')}
      >
        {children}
      </DrawerContent>
    </Drawer>
  );
}

const OPEN_FAILED = {
  offline: ['invOfflineTitle', 'invOfflineText'],
  refused: ['invOpenFailed', 'invOpenFailedText'],
  device: ['invDeviceTitle', 'invDeviceText'],
} as const;

export function Opening({
  tenantId,
  target,
  onOpened,
  onClose,
}: {
  tenantId: string;
  target: Extract<InvoiceTarget, { kind: 'open' }>;
  /** The draft, or the invoice the appointment already has. */
  onOpened: (inv: Invoice) => void;
  onClose: () => void;
}) {
  const text = useBillingText();
  const { shell } = useShell();
  const queryClient = useQueryClient();
  const [doctor, setDoctor] = useState<string | null>(target.doctorMemberId);
  const [failed, setFailed] = useState<keyof typeof OPEN_FAILED | null>(null);
  const command = useRef<Command | null>(null);
  const sent = useRef(false);

  const open = async (doctorMemberId: string) => {
    command.current ??= newCommand();
    setFailed(null);
    const body: OpenTarget = {
      patientId: target.patientId,
      branchId: target.branchId,
      doctorMemberId,
      ...(target.appointmentId === undefined ? {} : { appointmentId: target.appointmentId }),
    };
    const outcome = await invoiceWrites(shell.api).open(body, command.current);
    if (outcome.ok) {
      queryClient.setQueryData(invoiceKey(tenantId, outcome.data.id), outcome.data);
      onOpened(outcome.data);
      return;
    }
    // A lost answer keeps the command, so the retry finds the draft it may have made.
    if (outcome.failure.kind !== 'offline') command.current = null;
    setFailed(
      outcome.failure.kind === 'refused' && outcome.failure.code === 'device_required'
        ? 'device'
        : outcome.failure.kind,
    );
  };

  useEffect(() => {
    if (sent.current || target.doctorMemberId === null) return;
    sent.current = true;
    void open(target.doctorMemberId);
    // Once, for the doctor the drawer was opened with.
  }, []);

  const choosing = target.doctorMemberId === null;
  const doctors = (target.doctors ?? []).filter((d) => d.active);
  return (
    <Frame title={text('invNew')} onClose={onClose}>
      {failed !== null && (
        <Callout
          tone="danger"
          {...(failed === 'offline' ? { icon: 'wifi-slash' as const } : {})}
          data-kind={failed}
          title={text(OPEN_FAILED[failed][0])}
          action={
            doctor === null ? undefined : (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  void open(doctor);
                }}
              >
                {text('invRetry')}
              </Button>
            )
          }
        >
          {text(OPEN_FAILED[failed][1])}
        </Callout>
      )}
      {choosing ? (
        <>
          <Select
            label={text('invChooseDoctor')}
            placeholder={text('invChooseDoctorHint')}
            items={doctors.map((d) => ({ value: d.memberId, label: d.name }))}
            value={doctor}
            onValueChange={(next) => {
              // Another doctor is another draft: a kept command would replay the first (N7).
              if (next !== doctor) command.current = null;
              setDoctor(next);
            }}
          />
          <DrawerActions>
            <Button variant="secondary" onClick={onClose}>
              {text('invCancel')}
            </Button>
            <Button
              variant="primary"
              disabled={doctor === null}
              onClick={() => {
                if (doctor !== null) void open(doctor);
              }}
            >
              {text('invOpenDraft')}
            </Button>
          </DrawerActions>
        </>
      ) : (
        failed === null && <Loading />
      )}
    </Frame>
  );
}

export function Loading() {
  const text = useBillingText();
  return (
    <SkeletonGroup label={text('invLoading')}>
      <SkeletonText lines={6} />
    </SkeletonGroup>
  );
}
