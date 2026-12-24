// Events of the platform's own number (spec A-09 criteria 24–27, 31; ADR-0036): its session's state,
// and the messages that prove a phone. The number starts no chat: it answers one message once, in
// the chat that message came from.
import { Inject, Injectable } from '@nestjs/common';
import { PhoneProofs, PlatformNumber } from '../identity/index.ts';
import { Background } from './background.ts';
import type { Handled } from './clinic-events.ts';
import { PLATFORM_SESSION, WhatsAppGateway } from './gateway.ts';
import { chatKind, type GatewayEvent, numberOf, phoneOfChat } from './gateway-events.ts';
import { provenText } from './reply-texts.ts';
import { onStatus } from './session-state.ts';
import { GATEWAY } from './tokens.ts';

type Of<K extends GatewayEvent['kind']> = Extract<GatewayEvent, { kind: K }>;

@Injectable()
export class PlatformEvents {
  constructor(
    @Inject(GATEWAY) private readonly gateway: WhatsAppGateway | null,
    @Inject(PlatformNumber) private readonly number: PlatformNumber,
    @Inject(PhoneProofs) private readonly proofs: PhoneProofs,
    @Inject(Background) private readonly background: Background,
  ) {}

  async handle(event: GatewayEvent, requestId: string): Promise<Handled> {
    switch (event.kind) {
      case 'ignored':
        return 'done';
      case 'status':
        await this.#status(event);
        return 'done';
      case 'ack':
        if (event.ack >= 2) await this.#seen(event);
        return 'done';
      case 'inbound':
        return this.#inbound(event, requestId);
    }
  }

  async #status(event: Of<'status'>): Promise<void> {
    const row = await this.number.read();
    if (row !== null && onStatus(row, event) === 'stray') {
      this.background.run(PLATFORM_SESSION, () => this.#removeStray());
      return;
    }
    await this.number.change((now) => {
      const change = onStatus(now, event);
      return change === null || change === 'stray' ? null : { ...change, gatewayDownAt: null };
    });
  }

  /** A session nobody linked here: the gateway must not keep the account. */
  async #removeStray(): Promise<void> {
    if ((await this.number.read())?.status !== 'not_linked') return;
    await this.gateway?.remove('platform', PLATFORM_SESSION);
  }

  async #seen(event: GatewayEvent): Promise<void> {
    const account = numberOf(event.me);
    await this.number.change((row) => {
      if (row.status !== 'linked' || account === null || account !== row.numberE164) return null;
      if (row.lastSeenAt !== null && row.lastSeenAt >= event.at) return null;
      return { lastSeenAt: event.at };
    });
  }

  async #inbound(event: Of<'inbound'>, requestId: string): Promise<Handled> {
    const { gateway } = this;
    if (gateway === null) return 'again';
    let phoneE164 = phoneOfChat(event.chat);
    if (chatKind(event.chat) === 'lid') {
      const found = await gateway.phoneChatOf('platform', PLATFORM_SESSION, event.chat);
      if (found.kind === 'down') return 'again';
      phoneE164 = found.chat === null ? null : phoneOfChat(found.chat);
    }
    await this.#seen(event);
    const { hash, text, sentAt } = event;
    const proved = await this.proofs.receive({ hash, phoneE164, text, sentAt }, requestId);
    if (proved === null || phoneE164 === null) return 'done';
    const to = {
      phoneE164,
      chat: event.chat,
      ...(event.messageId === null ? {} : { replyTo: event.messageId }),
    };
    // Taken in the message's own transaction and sent at most once, whatever the outcome.
    this.background.run(PLATFORM_SESSION, () =>
      gateway.send('platform', PLATFORM_SESSION, to, provenText(proved)),
    );
    return 'done';
  }
}
