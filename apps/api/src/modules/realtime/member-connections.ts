// The open connections of a member who can work in the clinic no more: deactivated, without a role,
// or of an archived branch alone (A-01b criterion 4). Their sessions end with the change; a
// connection would go on until its token does, up to 5 minutes later. Best effort, as for a revoked
// screen: a failure is logged, and the token still ends.
import { Inject, Injectable, Logger } from '@nestjs/common';
import { describeError } from '../../platform/errors.ts';
import { REALTIME_CONFIG, type RealtimeConfig } from './config.ts';
import { DISCONNECT_REVOKED, DISCONNECT_WITH_PATIENT, disconnectUser } from './publisher.ts';

@Injectable()
export class MemberConnections {
  readonly #log = new Logger('MemberConnections');

  constructor(@Inject(REALTIME_CONFIG) private readonly config: RealtimeConfig | null) {}

  /** Ends them, after the change committed. Never throws. */
  end(memberIds: readonly string[]): Promise<void> {
    return this.#cut(memberIds, DISCONNECT_REVOKED);
  }
  /** Those of a member whose device went to a patient (B-02-09); their others come back by themselves. */
  handedOver(memberId: string): Promise<void> {
    return this.#cut([memberId], DISCONNECT_WITH_PATIENT);
  }

  async #cut(
    memberIds: readonly string[],
    code: typeof DISCONNECT_REVOKED | typeof DISCONNECT_WITH_PATIENT,
  ): Promise<void> {
    const { config } = this;
    if (!config) return;
    await Promise.all(
      memberIds.map(async (memberId) => {
        try {
          // The member's id is the user of their token (token.ts).
          await disconnectUser(config, memberId, code);
        } catch (err) {
          this.#log.warn({ err: describeError(err), memberId }, 'member disconnect failed');
        }
      }),
    );
  }
}
