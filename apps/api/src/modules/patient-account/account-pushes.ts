// Push to an account's own phones (spec A-11b criteria 16 to 18, 29, 58, 62, 63; ADR-0038; slice A-11b-04):
// the line in the inbox first, then a notification to each phone that says only its kind. Sent after
// the answer or the transaction it follows; without the push service the inbox alone has it.
import { Inject, Injectable } from '@nestjs/common';
import type { AuthDb, PatientDb } from '@shifa/db';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { AUTH_DB } from '../identity/index.ts';
import {
  Background,
  PUSH,
  type PushAbout,
  type PushMessage,
  type PushOutcome,
  type PushService,
  type SilentPush,
  type VisiblePush,
} from '../messaging/index.ts';
import {
  type AccountDevice,
  type AccountReach,
  forgetToken,
  type InboxLine,
  reachOf,
  writeLine,
} from './inbox-store.ts';
import { PATIENT_DB } from './patient-accounts.ts';

const DAY = 86_400_000;

@Injectable()
export class AccountPushes {
  constructor(
    @Inject(PATIENT_DB) private readonly db: PatientDb,
    @Inject(AUTH_DB) private readonly authDb: AuthDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(PUSH) private readonly push: PushService | null,
    @Inject(Background) private readonly background: Background,
  ) {}

  reach(accountIds: readonly string[]): Promise<ReadonlyMap<string, AccountReach>> {
    return reachOf(this.authDb, accountIds, this.clock.now());
  }

  /** Writes the line; its id is the message's. */
  line(accountId: string, line: InboxLine): Promise<string> {
    return writeLine(this.db, accountId, line, this.clock.now());
  }

  /** Later, one after another for an account; a token the service forgot is forgotten. */
  send(devices: readonly AccountDevice[], message: PushMessage): void {
    for (const device of devices) {
      this.background.run(`app-${device.accountId}`, () => this.sendNow(device, message));
    }
  }

  async sendNow(
    { token }: Pick<AccountDevice, 'token'>,
    message: PushMessage,
  ): Promise<PushOutcome> {
    const now = this.clock.now();
    if (this.push === null || message.endsAt <= now) return 'failed';
    const outcome = await this.push.send(token, message, now);
    if (outcome === 'dead') await forgetToken(this.authDb, token);
    return outcome;
  }

  /** A visible one, of a line. */
  tell(
    devices: readonly AccountDevice[],
    messageId: string,
    event: VisiblePush,
    about: PushAbout,
  ): void {
    this.send(devices, { ...about, event, messageId });
  }

  hint(devices: readonly AccountDevice[], event: SilentPush, about: PushAbout): void {
    this.send(devices, { ...about, event });
  }

  /**
   * A sign-in to an account that was there, or its number moved to another phone: its other phones
   * hear of it, after the answer; once for `sourceId`.
   */
  newDevice(accountId: string, sessionId: string, sourceId = sessionId): void {
    this.background.run(`app-${accountId}`, () => this.#newDevice(accountId, sessionId, sourceId));
  }

  async #newDevice(accountId: string, sessionId: string, sourceId: string): Promise<void> {
    const event = 'new_device';
    const messageId = await this.line(accountId, {
      sourceId,
      event,
      personId: null,
      clinic: null,
      subject: null,
      target: null,
    });
    const devices = (await this.reach([accountId])).get(accountId)?.devices ?? [];
    this.tell(
      devices.filter((d) => d.id !== sessionId),
      messageId,
      event,
      { subject: event, endsAt: new Date(this.clock.now().getTime() + 7 * DAY) },
    );
  }
}
