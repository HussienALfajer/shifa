// «تسجيل هذا الجهاز» (spec A-05 criterion 27; slice A-05-02; contract row of the reception
// device): a member with `queue.manage` registers the device under a label unique among the
// clinic's active devices (409 `label_taken`) and it is bound to the session; with `deviceId` a
// device the member registered before is bound to this session instead (another member's, or a
// revoked one, answers 403 `device_mismatch`). Every queue move records the session's device.
// Audit rows hold ids only (the label is typed by staff: never in audit data).
import { Inject, Injectable } from '@nestjs/common';
import type { DeviceRef, RegisterDeviceRequest } from '@shifa/contracts';
import { auditEvent } from '@shifa/db';
import { TenantDb } from '../../access/index.ts';
import { ApiError } from '../../platform/errors.ts';
import { memberOfUser } from '../scheduling/index.ts';
import type { Who } from './access.ts';
import { activeDevice, addDevice, bindDevice } from './queue-store.ts';

@Injectable()
export class DevicesService {
  constructor(@Inject(TenantDb) private readonly tenants: TenantDb) {}

  register(who: Who, input: RegisterDeviceRequest, requestId: string): Promise<DeviceRef> {
    const { scope, principal } = who;
    return this.tenants.run(scope, async (tx) => {
      const me = await memberOfUser(tx, scope.userId);
      if (me === null) throw new ApiError(403, 'forbidden');
      const audit = (event: 'queue.device_registered' | 'queue.device_bound', id: string) =>
        tx.insert(auditEvent).values({
          tenantId: scope.tenantId,
          actorId: scope.userId,
          targetId: id,
          event,
          requestId,
          data: {},
        });
      if (input.deviceId !== undefined) {
        const device = await activeDevice(tx, input.deviceId);
        if (device?.memberId !== me) throw new ApiError(403, 'device_mismatch');
        if (principal.sessionId !== null) await bindDevice(tx, device.id, principal.sessionId);
        await audit('queue.device_bound', device.id);
        return { deviceId: device.id, label: device.label };
      }
      const row = await addDevice(tx, scope.tenantId, me, input.label, principal.sessionId);
      if (!row) throw new ApiError(409, 'label_taken');
      await audit('queue.device_registered', row.id);
      return { deviceId: row.id, label: row.label };
    });
  }
}
