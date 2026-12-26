// «أجهزتي» and this phone's notifications (spec A-11b criteria 2, 30, 43, 62, 63; ADR-0038; slice A-11b-04).
// Where push reaches a phone is a secret of its own row: kept, never answered or logged, and held by
// one session at a time. A receipt stops the clinic's next channel only from the chart's own number.
import { randomUUID } from 'node:crypto';
import { Inject, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import type { MyDeviceList, SaveDevice, TestPush, ThisDevice } from '@shifa/contracts';
import { type AuthDb, type PatientDb, patientDevice, patientInbox } from '@shifa/db';
import { and, eq, inArray } from 'drizzle-orm';
import type { PatientPrincipal } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import { FixedWindows } from '../../platform/fixed-windows.ts';
import { AUTH_DB } from '../identity/index.ts';
import { pushReceipt } from '../messaging/index.ts';
import { MyPlaces } from '../online-booking/index.ts';
import {
  AccountPushes,
  forgetToken,
  isShown,
  linesIn,
  PATIENT_DB,
  PatientSessions,
  phoneIn,
} from '../patient-account/index.ts';
import { LinkBooks } from './link-books.ts';

const HOUR = 3_600_000;
const TESTS_IN_AN_HOUR = 10;

type DeviceRow = typeof patientDevice.$inferSelect;

const isReachable = (row: DeviceRow): boolean => row.pushToken !== null && isShown(row);

const deviceView = (row: DeviceRow): ThisDevice => ({
  id: row.id,
  permission: row.permission,
  channel: row.channel,
  battery: row.battery,
  liveTurn: row.liveTurn,
  leaveNow: row.leaveNow,
  reachable: isReachable(row),
  lastReceiptAt: row.lastReceiptAt?.toISOString() ?? null,
});

@Injectable()
export class Devices {
  readonly #tests = new FixedWindows(TESTS_IN_AN_HOUR, HOUR);

  constructor(
    @Inject(PATIENT_DB) private readonly db: PatientDb,
    @Inject(AUTH_DB) private readonly authDb: AuthDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(PatientSessions) private readonly sessions: PatientSessions,
    @Inject(AccountPushes) private readonly pushes: AccountPushes,
    @Inject(LinkBooks) private readonly links: LinkBooks,
    @Inject(MyPlaces) private readonly places: MyPlaces,
  ) {}

  async list({ accountId, sessionId }: PatientPrincipal): Promise<MyDeviceList> {
    const sessions = await this.sessions.list(accountId);
    return {
      items: sessions.map(({ id, model, lastUsedAt }) => ({
        id,
        model,
        lastUsedAt: lastUsedAt.toISOString(),
        current: id === sessionId,
      })),
    };
  }

  async end(patient: PatientPrincipal, id: string, requestId: string): Promise<MyDeviceList> {
    if (!(await this.sessions.end(patient, requestId, id))) throw new NotFoundException();
    return this.list(patient);
  }

  async save({ accountId, sessionId }: PatientPrincipal, body: SaveDevice): Promise<ThisDevice> {
    // Another session of this phone had it, of this account or of the one before.
    if (body.pushToken !== null) await forgetToken(this.authDb, body.pushToken, sessionId);
    const [row] = await this.db.withAccount(accountId, (tx) =>
      tx
        .update(patientDevice)
        .set({ ...body, updatedAt: this.clock.now() })
        .where(eq(patientDevice.id, sessionId))
        .returning(),
    );
    if (!row) throw new NotFoundException();
    return deviceView(row);
  }

  async test({ accountId, sessionId }: PatientPrincipal): Promise<TestPush> {
    const [row] = await this.db.withAccount(accountId, (tx) =>
      tx.select().from(patientDevice).where(eq(patientDevice.id, sessionId)),
    );
    if (!row) throw new NotFoundException();
    const { pushToken: token } = row;
    if (token === null || !isShown(row)) throw new ApiError(409, 'push_off');
    const now = this.clock.now();
    const wait = this.#tests.take(sessionId, now.getTime());
    if (wait !== null) throw ApiError.rateLimited(wait);
    const messageId = randomUUID();
    const endsAt = new Date(now.getTime() + HOUR);
    const test = { event: 'test' as const, messageId, subject: 'test', endsAt };
    const outcome = await this.pushes.sendNow({ token }, test);
    // The service no longer knows this phone: the app asks it for a new address.
    if (outcome === 'dead') throw new ApiError(409, 'push_off');
    if (outcome !== 'sent') throw new ServiceUnavailableException();
    return { sentAt: now.toISOString(), messageId };
  }

  async receipts(patient: PatientPrincipal, ids: readonly string[]): Promise<void> {
    const { accountId, sessionId } = patient;
    const now = this.clock.now();
    const reach = await this.places.withBooked(patient);
    const { phoneE164, lines } = await this.db.withAccount(accountId, async (tx) => {
      await tx
        .update(patientDevice)
        .set({ lastReceiptAt: now })
        .where(eq(patientDevice.id, sessionId));
      return {
        phoneE164: await phoneIn(tx, accountId),
        lines: await tx
          .select({ messageId: patientInbox.sourceId, clinicId: patientInbox.clinicId })
          .from(patientInbox)
          .where(and(inArray(patientInbox.id, [...ids]), linesIn(reach))),
      };
    });
    for (const { messageId, clinicId } of lines) {
      if (clinicId === null) continue;
      await this.links.run(clinicId, 'push-receipt', (tx) =>
        pushReceipt(tx, { messageId, phoneE164 }, now),
      );
    }
  }
}
