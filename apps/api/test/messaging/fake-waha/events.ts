// Webhook bodies in the shapes the real gateway sent on the S5 manual day (spikes/s5-whatsapp; the
// captured fixtures are replayed in fixture-replay.test.ts): an `evt_` id, the time in ms, the
// session, `me` once linked, the payload, the GOWS engine.
import { randomBytes } from 'node:crypto';

export type EventName =
  | 'message'
  | 'message.ack'
  | 'message.edited'
  | 'message.revoked'
  | 'message.reaction'
  | 'session.status';

export type SessionStatus =
  | 'STOPPED'
  | 'STARTING'
  | 'SCAN_QR_CODE'
  | 'PASSKEY_REQUIRED'
  | 'WORKING'
  | 'FAILED';

export interface Me {
  id: string;
  pushName: string;
  lid: string;
  jid: string;
  reachoutTimelock: {
    enforcementType: string;
    isActive: boolean;
    timeEnforcementEnds: number | null;
  } | null;
  messageCapping: Record<string, unknown> | null;
}

export type Payload = Record<string, unknown>;

export interface Envelope {
  id: string;
  timestamp: number;
  event: EventName;
  session: string;
  me: Me | null;
  payload: Payload;
  engine: 'GOWS';
  environment: Record<string, unknown>;
}

/** The capping block the real gateway sends on every event. */
export const cappingBlock = (status: string, nowSeconds: number) => ({
  cappingStatus: status,
  totalQuota: status === 'NONE' ? -1 : 1000,
  usedQuota: status === 'NONE' ? 0 : 990,
  cycleStart: nowSeconds,
  cycleEnd: nowSeconds + 30 * 86_400,
  mvStatus: 'NOT_ELIGIBLE',
  oteStatus: 'NOT_ELIGIBLE',
});

/** A linked account as the real `me` shows it, without a warning. */
export const meOf = (digits: string, lid: string, nowSeconds: number): Me => ({
  id: `${digits}@c.us`,
  pushName: 'clinic',
  lid,
  jid: `${digits}:7@s.whatsapp.net`,
  reachoutTimelock: null,
  messageCapping: cappingBlock('NONE', nowSeconds),
});

/** WhatsApp's message key: 20 upper-case hex characters. */
export const messageKey = (): string => randomBytes(10).toString('hex').toUpperCase();

export const envelope = (
  event: EventName,
  session: string,
  me: Me | null,
  payload: Payload,
  now: number,
): Envelope => ({
  id: `evt_${randomBytes(13).toString('hex')}`,
  timestamp: now,
  event,
  session,
  me,
  payload,
  engine: 'GOWS',
  environment: {
    version: '2026.10.1',
    engine: 'GOWS',
    tier: 'CORE',
    browser: null,
    platform: 'linux/x64',
    worker: { id: null },
  },
});

/** `session.status`: `data` holds the capping once linked, and the reason of a logout. */
export function statusPayload(
  name: string,
  status: SessionStatus,
  statuses: { status: SessionStatus; timestamp: number }[],
  of: { capping?: boolean; loggedOut?: boolean; nowSeconds?: number } = {},
): Payload {
  const data: Payload = {};
  if (of.capping) data['messageCapping'] = cappingBlock('NONE', of.nowSeconds ?? 0);
  if (of.loggedOut) data['reason'] = { OnConnect: false, Reason: 0, event: 'LoggedOut' };
  return { name, status, statuses, data: Object.keys(data).length > 0 ? data : null };
}

export interface InboundInput {
  /** `<digits>@c.us`, `<digits>@lid`, a group, a channel or a broadcast. */
  from: string;
  body?: string;
  kind?: 'message' | 'edited' | 'revoked' | 'reaction';
  participant?: string | undefined;
  fromMe?: boolean;
  hasMedia?: boolean;
  /** The id of the message it quotes: the real one names its key alone. */
  replyTo?: string;
  /** Unix seconds; the fake's clock by default. */
  timestamp?: number;
}

const bareKey = (messageId: string): string => messageId.split('_').at(-1) ?? messageId;

/** `to` and `participant` are null but in groups; `body` only on text; group ids end with the sender. */
export function inboundPayload(
  input: InboundInput,
  nowSeconds: number,
): { event: EventName; payload: Payload } {
  const { from, kind = 'message', fromMe = false } = input;
  const group = from.endsWith('@g.us');
  const participant = input.participant ?? null;
  const tail = group && participant !== null ? `_${participant}` : '';
  const head = {
    id: `${String(fromMe)}_${from}_${messageKey()}${tail}`,
    timestamp: input.timestamp ?? nowSeconds,
    from,
    fromMe,
    source: 'app',
    to: group ? from : null,
    participant: group ? participant : null,
  };
  if (kind === 'reaction') {
    const reaction = { text: '👍', messageId: `false_${from}_${messageKey()}` };
    return { event: 'message.reaction', payload: { ...head, reaction } };
  }
  const message = {
    ...head,
    ...(input.body === undefined ? {} : { body: input.body }),
    hasMedia: input.hasMedia === true,
    media: null,
    ack: 2,
    location: null,
    vCards: null,
    ackName: 'DEVICE',
    replyTo: input.replyTo === undefined ? null : { id: bareKey(input.replyTo) },
    _data: {},
  };
  if (kind === 'edited') {
    return {
      event: 'message.edited',
      payload: { ...message, body: input.body ?? '', editedMessageId: messageKey() },
    };
  }
  if (kind === 'revoked') {
    return {
      event: 'message.revoked',
      payload: { after: message, before: null, revokedMessageId: messageKey(), _data: {} },
    };
  }
  return { event: 'message', payload: message };
}

const ACK_NAMES: Record<number, string> = {
  [-1]: 'ERROR',
  0: 'PENDING',
  1: 'SERVER',
  2: 'DEVICE',
  3: 'READ',
  4: 'PLAYED',
};

/**
 * `message.ack`: the real one names the recipient's `@lid` chat though the send returned
 * `<phone>@c.us`; with `lidChat` only the key stays. `false_…` is our receipt for their message.
 */
export function ackPayload(
  messageId: string,
  ack: number,
  of: { error?: number; lidChat?: string | undefined } = {},
): Payload {
  const [, side = 'true', chat = '', key = ''] =
    /^(true|false)_(.+)_([0-9A-Za-z]+)$/.exec(messageId) ?? [];
  const named = of.lidChat ?? chat;
  return {
    id: `${side}_${named}_${key}`,
    from: named,
    to: null,
    participant: null,
    fromMe: side === 'true',
    ack,
    ackName: ACK_NAMES[ack] ?? 'PENDING',
    _data: of.error === undefined ? {} : { error: `server returned error ${String(of.error)}` },
  };
}

/** What a send answers when WhatsApp refuses it. */
export const refusal = (code: number) => ({
  statusCode: 500,
  exception: { message: `server returned error ${String(code)}`, name: 'Error' },
});
