// What the API reads from a WAHA webhook, as pure functions (ADR-0036; the shapes come from the S5
// manual day and its captured fixtures, which the tests replay). A one-to-one chat arrives as
// `@lid`; the ticks of our own sends name the `@lid` chat while the send returned
// `<phone>@c.us`, so the two share only the message key.
import { createHash } from 'node:crypto';

/** What was made or written longer ago, or is further ahead, than this is not fresh. */
export const FRESH_MS = 10 * 60_000;

const record = (v: unknown): Record<string, unknown> =>
  v !== null && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};

export type ChatKind = 'phone' | 'lid' | 'group' | 'newsletter' | 'broadcast' | 'none' | 'other';

export function chatKind(chat: unknown): ChatKind {
  if (typeof chat !== 'string' || chat === '') return 'none';
  if (/^\d{6,15}@(c\.us|s\.whatsapp\.net)$/.test(chat)) return 'phone';
  if (/^\d+@lid$/.test(chat)) return 'lid';
  if (chat.endsWith('@g.us')) return 'group';
  if (chat.endsWith('@newsletter')) return 'newsletter';
  if (chat.endsWith('@broadcast')) return 'broadcast';
  return 'other';
}

/** `true|false_<chat>_<key>`, with `_<participant>` after it in groups. */
const MESSAGE_ID = /^(true|false)_([^_]+@[a-z.]+)_([0-9A-Za-z]{1,128})(?:_[^_]+@[a-z.]+)?$/;

/** The part of a message's id that its ticks share with it. */
export const messageKeyOf = (id: string): string | null => MESSAGE_ID.exec(id)?.[3] ?? null;

/** `<digits>@c.us` → `+<digits>`; anything else → null. */
export function phoneOfChat(chat: string): string | null {
  const digits = /^([1-9]\d{7,14})@(c\.us|s\.whatsapp\.net)$/.exec(chat)?.[1];
  return digits === undefined ? null : `+${digits}`;
}

export const chatOfPhone = (phoneE164: string): string => `${phoneE164.replace(/^\+/, '')}@c.us`;

/** 463 (reach-out lock) or 475 (capped), only in the gateway's own phrase: never digits elsewhere. */
export function refusalCode(text: string): 'restricted' | 'capped' | null {
  const code = /server returned error (463|475)\b/.exec(text)?.[1];
  if (code === undefined) return null;
  return code === '463' ? 'restricted' : 'capped';
}

/** WhatsApp's standing warning on an account, from `me` or a status's `data`; null without one. */
export function warningOf(me: unknown, data: unknown = null): string | null {
  for (const source of [record(me), record(data)]) {
    const capping = record(source['messageCapping'])['cappingStatus'];
    if (typeof capping === 'string' && capping !== 'NONE') {
      // WAHA calls the values open: an unknown one is a warning too, kept to a safe word.
      const word = capping.toLowerCase().replace(/[^a-z0-9_]/g, '_');
      return `capping_${word}`.slice(0, 64);
    }
    if (record(source['reachoutTimelock'])['isActive'] === true) return 'reachout_timelock';
  }
  return null;
}

/** The linked account's number from `me`, or null while it has none. */
export function numberOf(me: unknown): string | null {
  const id = record(me)['id'];
  return typeof id === 'string' ? phoneOfChat(id) : null;
}

interface EventBase {
  session: string;
  /** When the gateway made the event. */
  at: Date;
  /** The same for an exact or renewed delivery of one event. */
  hash: string;
  /** The account behind the session, as the gateway sends it on every event. */
  me: unknown;
}

export type GatewayStatus =
  | 'STOPPED'
  | 'STARTING'
  | 'SCAN_QR_CODE'
  | 'PASSKEY_REQUIRED'
  | 'PASSKEY_CONFIRMATION_REQUIRED'
  | 'WORKING'
  | 'FAILED';

export type GatewayEvent = EventBase &
  (
    | {
        kind: 'inbound';
        /** `<digits>@c.us` or `<digits>@lid`. */
        chat: string;
        /** The message's own time. */
        sentAt: Date;
        /** Set for a plain message only: an edit, a reaction or a deletion says no word. */
        text: string | null; // Its first TEXT_MAX characters.
        messageId: string | null;
        /** The key of the message it quotes; null for none, or one that names no message. */
        quoted: string | null;
      }
    | {
        kind: 'ack';
        key: string;
        /** -1 failed, 1 at the server, 2 on the phone, 3 read, 4 played. */
        ack: number;
        refusal: 'restricted' | 'capped' | null;
      }
    | { kind: 'status'; status: string; before: readonly string[]; warning: string | null }
    /** Groups, channels, broadcasts, the clinic's own phone, unknown events: dropped. */
    | { kind: 'ignored' }
  );

const INBOUND = new Set(['message', 'message.edited', 'message.revoked', 'message.reaction']);

const hashOf = (...parts: string[]) =>
  createHash('sha256').update(JSON.stringify(parts)).digest('hex');

type Fields = Pick<
  Extract<GatewayEvent, { kind: 'inbound' }>,
  'chat' | 'sentAt' | 'text' | 'quoted'
>;

/** `replyTo.id` is a bare key, or a whole id as WAHA writes one. */
function quotedKey(replyTo: unknown): string | null {
  const id = record(replyTo)['id'];
  if (typeof id !== 'string') return null;
  return messageKeyOf(id) ?? (/^[0-9A-Za-z]{1,128}$/.test(id) ? id : null);
}

/**
 * What is read of a text: the words and codes looked for are at most a line, and a message may be
 * as long as the body limit. Cut, not refused: a long message is still an answer nobody understood.
 */
const TEXT_MAX = 1_000;

/** The sender, time and text of an inbound event; null for one that is dropped. */
function inboundFields(
  event: string,
  payload: Record<string, unknown>,
  at: Date,
): (Fields & { messageId: string | null }) | null {
  const source = event === 'message.revoked' ? record(payload['after']) : payload;
  const id = typeof source['id'] === 'string' ? source['id'] : '';
  const parts = MESSAGE_ID.exec(id);
  const chat = typeof source['from'] === 'string' ? source['from'] : (parts?.[2] ?? '');
  const kind = chatKind(chat);
  if (source['fromMe'] === true || parts?.[1] === 'true') return null;
  if (kind !== 'phone' && kind !== 'lid') return null;
  const seconds = source['timestamp'];
  const ownTime = typeof seconds === 'number' && seconds > 1e9 && seconds < 1e11;
  // Never later than the event that carries it: a time from the future would outlive an opt-out.
  const sentAt = new Date(
    Math.min(ownTime ? Math.floor(seconds) * 1000 : at.getTime(), at.getTime()),
  );
  const text =
    event === 'message' && typeof payload['body'] === 'string'
      ? payload['body'].slice(0, TEXT_MAX)
      : null;
  const quoted = event === 'message' ? quotedKey(payload['replyTo']) : null;
  return { chat, sentAt, text, quoted, messageId: event === 'message' && parts ? id : null };
}

/** The event of a webhook whose signature was checked; null for a body that is none. */
export function readEvent(body: Buffer): GatewayEvent | null {
  let envelope: Record<string, unknown>;
  try {
    envelope = record(JSON.parse(body.toString('utf8')));
  } catch {
    return null;
  }
  const { event, session, timestamp, id } = envelope;
  if (typeof event !== 'string' || typeof session !== 'string') return null;
  if (typeof timestamp !== 'number' || !Number.isFinite(timestamp)) return null;
  const at = new Date(timestamp);
  if (Number.isNaN(at.getTime())) return null;
  const payload = record(envelope['payload']);
  const base = { session, at, me: envelope['me'] };
  const eventId = typeof id === 'string' ? id : String(timestamp);

  if (INBOUND.has(event)) {
    const fields = inboundFields(event, payload, at);
    if (!fields) return { ...base, kind: 'ignored', hash: hashOf(session, event, eventId) };
    const of = event === 'message.revoked' ? record(payload['after']) : payload;
    const own = typeof of['id'] === 'string' ? of['id'] : eventId;
    return { ...base, kind: 'inbound', ...fields, hash: hashOf(session, event, own) };
  }
  if (event === 'message.ack') {
    const ackId = typeof payload['id'] === 'string' ? payload['id'] : '';
    const key = messageKeyOf(ackId);
    const ack = payload['ack'];
    // Only ticks of our own sends: a read receipt of ours carries someone else's key.
    if (!ackId.startsWith('true_') || key === null || typeof ack !== 'number') {
      return { ...base, kind: 'ignored', hash: hashOf(session, event, eventId) };
    }
    const refusal = ack === -1 ? refusalCode(JSON.stringify(payload['_data'] ?? {})) : null;
    return {
      ...base,
      kind: 'ack',
      key,
      ack,
      refusal,
      hash: hashOf(session, event, key, String(ack)),
    };
  }
  if (event === 'session.status' && typeof payload['status'] === 'string') {
    const history = Array.isArray(payload['statuses']) ? payload['statuses'] : [];
    return {
      ...base,
      kind: 'status',
      status: payload['status'],
      before: history.map((s) => String(record(s)['status'])).slice(0, -1),
      warning: warningOf(null, payload['data']),
      hash: hashOf(session, event, eventId),
    };
  }
  return { ...base, kind: 'ignored', hash: hashOf(session, event, eventId) };
}

/** Whether the status says that a phone scanned the QR and the link is being made. */
export const scannedNow = (status: string, before: readonly string[]): boolean =>
  status.startsWith('PASSKEY_') ||
  (status === 'STARTING' && before[before.length - 1] === 'SCAN_QR_CODE');
