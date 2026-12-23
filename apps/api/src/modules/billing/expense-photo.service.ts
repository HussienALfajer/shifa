// An expense's photo after the expense (spec A-07 criterion 57; slice A-07-09): attached later while
// the session is not closed (the drawer was busy, the net was down), and opened through a link that
// writes one audit row. The session's own cashier or an approver in its branch; anyone else gets the
// 404 of a movement that is not there.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { FileLink, SessionMovement } from '@shifa/contracts';
import { cashMovement, type Tx } from '@shifa/db';
import { eq } from 'drizzle-orm';
import { TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import { StoredFiles } from '../files/index.ts';
import { attachPhoto, auditPhoto, photosOf } from './expense-photos.ts';
import { modeFor, readableSession, type Who } from './session-access.ts';
import { lockSession, movementView } from './sessions-store.ts';
import { saveSession } from './sessions-writes.ts';
import { nameOfUser } from './settings-store.ts';

@Injectable()
export class BillingExpensePhotoService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(StoredFiles) private readonly files: StoredFiles,
  ) {}

  put(who: Who, id: string, fileId: string, requestId: string): Promise<SessionMovement> {
    const { scope } = who;
    return this.tenants.run(scope, async (tx) => {
      const { movement, me } = await this.#reach(tx, who, id);
      // Held before its state is read: a close waits, or this one sees it closed.
      const session = await lockSession(tx, movement.sessionId);
      if (!session) throw new NotFoundException();
      if (movement.kind !== 'expense') throw new ApiError(409, 'not_expense');
      if (session.state === 'closed') throw new ApiError(409, 'session_closed');
      // The same photo sent again (its answer was lost) changes nothing.
      if ((await photosOf(tx, [id])).get(id) !== fileId) {
        const at = this.clock.now();
        const input = { movement, fileId, requestId, at };
        if (!(await attachPhoto(tx, scope, this.files, input))) {
          throw new ApiError(404, 'file_not_found');
        }
        await saveSession(tx, session, at, {});
      }
      const byName = await nameOfUser(tx, movement.createdBy);
      return movementView(movement, modeFor(who, me, session), byName, fileId);
    });
  }

  link(who: Who, id: string, requestId: string): Promise<FileLink> {
    const { scope } = who;
    return this.tenants.run(scope, async (tx) => {
      const { movement } = await this.#reach(tx, who, id);
      const fileId = (await photosOf(tx, [id])).get(id);
      if (fileId === undefined) throw new NotFoundException();
      const link = this.files.link(scope, fileId);
      await auditPhoto(tx, scope, 'billing.expense_photo_opened', { movement, fileId, requestId });
      return link;
    });
  }

  async #reach(tx: Tx, who: Who, id: string) {
    const [movement] = await tx.select().from(cashMovement).where(eq(cashMovement.id, id));
    if (!movement) throw new NotFoundException();
    const { me } = await readableSession(tx, who, movement.sessionId);
    return { movement, me };
  }
}
