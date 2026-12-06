// The reception desk around «الدور اليوم» and «العمل دون اتصال» (slice A-05-13; OD-180, OD-181;
// spec A-05 criteria 21, 27): the device of this browser (bound to the session, or asked for with
// «تسجيل هذا الجهاز») and, for a member with `queue.offline`, the offline store and its sync. A
// doctor on their own queue and a support session are no desk: no device, no store.
import type { ReactNode } from 'react';
import { isSupport } from '../guard.ts';
import { type DeviceState, useDevice } from '../offline/device.ts';
import { DeviceDialog } from '../offline/device-dialog.tsx';
import { OfflineProvider } from '../offline/use-offline.tsx';
import type { SessionView } from '../session.ts';

/**
 * A reception desk writes from a registered device (OD-180): a member with `queue.manage` or
 * `queue.offline`, not a doctor on their own queue (their only role), never a support session.
 */
export function isReceptionDesk(session: SessionView): boolean {
  if (isSupport(session)) return false;
  const keys = session.permissions;
  if (!keys.includes('queue.manage') && !keys.includes('queue.offline')) return false;
  const roles = session.roles.filter((r) => r.tenantId === session.tenantId);
  return !roles.every((r) => r.role === 'doctor');
}

export function Desk({
  session,
  branchId,
  askAtOnce,
  children,
}: {
  session: SessionView;
  branchId: string;
  /** The board asks for the device at its first open; the offline page waits for a write. */
  askAtOnce: boolean;
  children: (device: DeviceState) => ReactNode;
}) {
  const tenantId = session.tenantId ?? '';
  const desk = isReceptionDesk(session);
  const owner = { tenantId, userId: session.userId };
  const device = useDevice(owner, session.sessionId, desk, askAtOnce);
  const offline = desk && session.permissions.includes('queue.offline');
  return (
    <OfflineProvider
      storeKey={offline ? { tenantId, branchId, userId: session.userId } : null}
      deviceId={device.kept?.deviceId ?? null}
      deviceBound={device.device !== null}
      onDeviceMismatch={() => {
        device.ask('mismatch');
      }}
    >
      {children(device)}
      <DeviceDialog device={device} owner={owner} />
    </OfflineProvider>
  );
}
