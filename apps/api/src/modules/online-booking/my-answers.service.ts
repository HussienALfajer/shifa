// «تأكيد» in the app or its reminder, and taking back a move that waits (spec A-11b criterion 19 and the
// contract's «مواعيدي»; slice A-11b-04). A time the patient has not seen is never confirmed: the version
// comes with the reminder. Confirming twice, and taking back the same move twice, change nothing more.
import { Inject, Injectable } from '@nestjs/common';
import type { ConfirmMyAppointment, MyAppointment } from '@shifa/contracts';
import { ApiError } from '../../platform/errors.ts';
import {
  applyChange,
  confirmColumns,
  endAskedMove,
  hasPassed,
  isWaiting,
} from '../appointments/index.ts';
import { settleReplies } from '../messaging/index.ts';
import { type Changed, type MyChange, MyChanges, type Target } from './my-changes.service.ts';

@Injectable()
export class MyAnswers {
  constructor(@Inject(MyChanges) private readonly changes: MyChanges) {}

  confirm(
    change: MyChange,
    { commandId, expectedUpdatedAt, pressedAt }: ConfirmMyAppointment,
  ): Promise<MyAppointment> {
    return this.changes.change(change, commandId, expectedUpdatedAt, (of) =>
      this.#confirm(of, commandId, pressedAt),
    );
  }

  /** Its own state answers a repeated one: once no move waits, there is nothing to take back. */
  withdraw(change: MyChange): Promise<MyAppointment> {
    return this.changes.change(change, null, null, async ({ tx, scope, row }) => {
      const ended = await endAskedMove(tx, scope.tenantId, row.id, change.requestId);
      if (!ended) throw new ApiError(409, 'request_handled');
      return [ended];
    });
  }

  async #confirm(
    { tx, scope, row, change, now }: Target,
    commandId: string,
    pressedAt: string | undefined,
  ): Promise<Changed> {
    const active = row.status === 'booked' || row.status === 'confirmed';
    if (!active || isWaiting(row) || hasPassed(row, now)) {
      throw new ApiError(409, 'not_active');
    }
    // An «إلغاء» they wrote before this is taken back by it: nobody cancels on it (audit PUB-03). One
    // they wrote after they pressed stays: the phone may have had no internet until now.
    const { tenantId } = scope;
    const confirmed = row.status === 'confirmed';
    const pressed = pressedAt === undefined ? now : new Date(pressedAt);
    // Without its time, one of a confirmed appointment may be the first sent again: it settles nothing.
    if (!confirmed || pressedAt !== undefined) {
      await settleReplies(tx, {
        tenantId,
        appointmentId: row.id,
        outcome: 'confirmed',
        userId: null,
        now,
        until: pressed < now ? pressed : now,
      });
    }
    if (confirmed) return [];
    const written = await applyChange(
      tx,
      scope,
      row.id,
      {
        set: confirmColumns('app'),
        kind: 'confirmed',
        event: 'appointment.confirmed',
        data: { channel: 'app', source: change.source, commandId },
      },
      change.requestId,
    );
    return [row, written];
  }
}
