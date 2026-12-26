// Who may tell the API something about WhatsApp (ADR-0036), checked in this order and before
// anything of the body is read: a known container called by the private host, the container's
// signature over the raw bytes, an event made in the last ten minutes (a word to a clinic: in the
// last twelve hours), and a session that is this container's. Only then is the event acted on.
// Nothing of a refused request is logged but its container and the check it failed.
import { createHmac, timingSafeEqual } from 'node:crypto';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { WhatsAppContainer } from '@shifa/contracts';
import type { WhatsAppConfig } from '../../config/whatsapp.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import type { RequestMeta } from '../../platform/request-meta.ts';
import { ClinicEvents, type Handled } from './clinic-events.ts';
import { PLATFORM_SESSION, tenantOfSession } from './gateway.ts';
import { type GatewayEvent, readEvent } from './gateway-events.ts';
import { isKnownWord } from './keywords.ts';
import { PlatformEvents } from './platform-events.ts';
import { WHATSAPP_CONFIG } from './tokens.ts';

/** An event older, or further ahead, than this is not believed: a captured one dies with it. */
const FRESH_MS = 10 * 60_000;
/**
 * But a person's word to a clinic («إيقاف», «إلغاء») written while the API was away is still heard
 * (audit M-2): it counts by its own time, and its receipt, kept for a day (`ClinicEvents`), lets it
 * through once. The gateway's tries end before this (infra/whatsapp/compose.yml).
 */
const LATE_WORD_MS = 12 * 60 * 60_000;

function inTime(container: WhatsAppContainer, event: GatewayEvent, now: Date): boolean {
  const age = now.getTime() - event.at.getTime();
  if (Math.abs(age) <= FRESH_MS) return true;
  if (container !== 'clinics' || event.kind !== 'inbound' || event.text === null) return false;
  return age > 0 && age <= LATE_WORD_MS && isKnownWord(event.text);
}

function signedBy(key: string, body: Buffer, signature: string | undefined): boolean {
  if (signature === undefined || !/^[0-9a-f]{128}$/i.test(signature)) return false;
  const expected = createHmac('sha512', key).update(body).digest();
  return timingSafeEqual(expected, Buffer.from(signature, 'hex'));
}

@Injectable()
export class Webhooks {
  readonly #log = new Logger('WhatsAppWebhook');

  constructor(
    @Inject(WHATSAPP_CONFIG) private readonly config: WhatsAppConfig | null,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(ClinicEvents) private readonly clinics: ClinicEvents,
    @Inject(PlatformEvents) private readonly platform: PlatformEvents,
  ) {}

  async receive(
    rawContainer: string,
    body: unknown,
    request: Pick<RequestMeta, 'host' | 'webhookSignature' | 'requestId'>,
  ): Promise<Handled | 'unknown' | 'unsigned'> {
    const container = WhatsAppContainer.safeParse(rawContainer);
    if (this.config === null || !container.success) return 'unknown';
    if (request.host?.toLowerCase() !== this.config.webhookHost) return 'unknown';
    const { hmacKey } = this.config.containers[container.data];
    const refused = (check: string) => {
      this.#log.warn({ container: container.data, check }, 'webhook refused');
    };
    if (!Buffer.isBuffer(body) || !signedBy(hmacKey, body, request.webhookSignature)) {
      refused('signature');
      return 'unsigned';
    }
    const event = readEvent(body);
    // Signed, but no event of ours: nothing to do, and no reason to send it again.
    if (event === null) return 'done';
    if (!inTime(container.data, event, this.clock.now())) {
      refused('time');
      return 'unsigned';
    }
    let handled: Handled;
    if (container.data === 'platform') {
      handled =
        event.session === PLATFORM_SESSION
          ? await this.platform.handle(event, request.requestId)
          : 'foreign';
    } else {
      const tenantId = tenantOfSession(event.session);
      handled =
        tenantId === null
          ? 'foreign'
          : await this.clinics.handle(tenantId, event, request.requestId);
    }
    if (handled === 'foreign') refused('session');
    return handled;
  }
}
