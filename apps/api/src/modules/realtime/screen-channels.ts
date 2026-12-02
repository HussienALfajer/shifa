// A waiting-room screen's realtime (slice A-05-06; contract row «شاشة الانتظار» Live and polling):
// the screen's connection token (HS256, 5 minutes, `sub` `screen:<id>`, `channels` its own
// channel only: a server-side subscription) and, when the screen is revoked, the end of its
// connections at once (best effort: a failure is logged, and the token ends within 5 minutes).
// Without Centrifugo the token answers 503 `realtime_unavailable` (the TV polls).
import { Inject, Injectable, Logger } from '@nestjs/common';
import { REALTIME_RULES, type ScreenRealtimeToken } from '@shifa/contracts';
import { ApiError, describeError } from '../../platform/errors.ts';
import { REALTIME_CONFIG, type RealtimeConfig } from './config.ts';
import { disconnectUser } from './publisher.ts';
import { screenChannel } from './signal.ts';
import { signJwt } from './token.ts';

const userOf = (screenId: string) => `screen:${screenId}`;

@Injectable()
export class ScreenChannels {
  readonly #log = new Logger('ScreenChannels');

  constructor(@Inject(REALTIME_CONFIG) private readonly config: RealtimeConfig | null) {}

  token(tenantId: string, screenId: string): ScreenRealtimeToken {
    if (!this.config) throw new ApiError(503, 'realtime_unavailable');
    const channels = [screenChannel(tenantId, screenId)];
    const iat = Math.floor(Date.now() / 1000);
    const exp = iat + REALTIME_RULES.tokenSeconds;
    const token = signJwt(this.config.tokenSecret, { sub: userOf(screenId), iat, exp, channels });
    return {
      token,
      expiresAt: new Date(exp * 1000).toISOString(),
      channels,
      url: this.config.wsPath,
    };
  }

  /** Ends the screen's connections (after the revoke committed). Never throws. */
  async disconnect(screenId: string): Promise<void> {
    if (!this.config) return;
    try {
      await disconnectUser(this.config, userOf(screenId));
    } catch (err) {
      this.#log.warn({ err: describeError(err), screenId }, 'screen disconnect failed');
    }
  }
}
