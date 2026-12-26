// ADR-0036, spec A-09 criterion 19: what the API reads from a webhook, against the 115 bodies the
// real gateway sent on the S5 manual day (scrubbed; spikes/s5-whatsapp/fixtures). Each is read by
// readEvent(), and the fake's event of the same facts must read the same and carry the same fields,
// so the other tests' fake tells the truth. Then the pure rules: refusals, warnings, the two words.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  chatKind,
  type GatewayEvent,
  messageKeyOf,
  numberOf,
  readEvent,
  refusalCode,
  scannedNow,
  warningOf,
} from '../../src/modules/messaging/gateway-events.ts';
import { answerOf, isOptIn, isOptOut } from '../../src/modules/messaging/keywords.ts';
import {
  ackPayload,
  cappingBlock,
  type EventName,
  envelope,
  inboundPayload,
  type Me,
  meOf,
  type Payload,
  type SessionStatus,
  statusPayload,
} from './fake-waha/events.ts';

const DIR = join(
  import.meta.dirname,
  ...['..', '..', '..', '..', 'spikes', 's5-whatsapp', 'fixtures'],
);

interface Body {
  event: EventName;
  session: string;
  timestamp: number;
  me: Payload | null;
  payload: Payload;
}

const fixtures = readdirSync(DIR)
  .filter((file) => file.endsWith('.json'))
  .map((file) => {
    const { signature, body } = JSON.parse(readFileSync(join(DIR, file), 'utf8')) as {
      signature: { valid: boolean; algorithm: string };
      body: Body;
    };
    return { file, signature, body };
  });

const text = (v: unknown) => (typeof v === 'string' ? v : undefined);
const read = (body: unknown): GatewayEvent | null => readEvent(Buffer.from(JSON.stringify(body)));

/** Past linear by this much is not noise, on a busy machine either. */
const FAR_PAST_LINEAR = 10;

/** The time of one call, the fastest of a few samples of 2 ms or more. */
function costOf(run: () => unknown): number {
  let best = Infinity;
  for (let sample = 0; sample < 5; sample += 1) {
    const from = performance.now();
    for (let calls = 1; ; calls += 1) {
      run();
      const spent = performance.now() - from;
      if (spent < 2) continue;
      best = Math.min(best, spent / calls);
      break;
    }
  }
  return best;
}

/**
 * How far the cost grows past linear between two lengths, against the short one in the same run and
 * never the clock: 1 is linear. The length doubles, and the first growth far past it is returned.
 */
function growthPastLinear(
  of: (length: number) => () => unknown,
  shortest: number,
  longest: number,
): number {
  let worst = 0;
  for (let length = shortest; length < longest && worst <= FAR_PAST_LINEAR; ) {
    length = Math.min(length * 2, longest);
    const ratio = costOf(of(length)) / costOf(of(shortest));
    worst = Math.max(worst, ratio / (length / shortest));
  }
  return worst;
}

/** The fake's payload with the facts of a real one. */
function twinPayload(real: Body): Payload {
  const p = real.payload;
  if (real.event === 'session.status') {
    const data = p['data'] as Payload | null;
    return statusPayload(real.session, text(p['status']) as SessionStatus, [], {
      capping: data !== null && 'messageCapping' in data,
      loggedOut: data !== null && 'reason' in data,
    });
  }
  if (real.event === 'message.ack') {
    const incoming = p['fromMe'] === false;
    const from = text(p['from']) ?? '';
    const tail = 'A'.repeat(20);
    return incoming
      ? ackPayload(`false_${from}_${tail}`, Number(p['ack']))
      : ackPayload(`true_963980012345@c.us_${tail}`, Number(p['ack']), { lidChat: from });
  }
  const src = (real.event === 'message.revoked' ? p['after'] : p) as Payload;
  const kinds = {
    'message.reaction': 'reaction',
    'message.revoked': 'revoked',
    message: 'message',
    'message.edited': 'edited',
  } as const;
  return inboundPayload(
    {
      from: text(src['from']) ?? '',
      kind: kinds[real.event],
      fromMe: src['fromMe'] === true,
      participant: text(src['participant']),
      hasMedia: src['hasMedia'] === true,
      timestamp: Number(src['timestamp']),
      ...(typeof src['body'] === 'string' ? { body: src['body'] } : {}),
    },
    Math.floor(real.timestamp / 1000),
  ).payload;
}

function twin(real: Body) {
  const me: Me | null = real.me === null ? null : meOf('963980000001', '1@lid', 0);
  return envelope(real.event, real.session, me, twinPayload(real), real.timestamp);
}

/** What an event says, without what names one delivery or one account. */
function facts(event: GatewayEvent | null) {
  if (event === null) return null;
  const { me, ...rest } = event;
  const out: Record<string, unknown> = { ...rest, linked: numberOf(me) !== null };
  delete out['hash'];
  for (const own of ['messageId', 'key', 'before']) {
    if (own in out) out[own] = out[own] === null ? null : 'present';
  }
  return out;
}

const typeOf = (v: unknown) => (v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v);

/** Fields of `real` missing, extra or of another type in `fake`, two levels deep. */
function shapeDiff(real: Payload, fake: Payload, path = ''): string[] {
  const out: string[] = [];
  for (const key of new Set([...Object.keys(real), ...Object.keys(fake)])) {
    const at = `${path}${key}`;
    if (!(key in fake)) out.push(`${at}: missing in the fake`);
    else if (!(key in real)) out.push(`${at}: only in the fake`);
    // The scrubber wrote null for dropped values: no type to compare.
    else if (real[key] !== null && fake[key] !== null) {
      if (typeOf(real[key]) !== typeOf(fake[key])) out.push(`${at}: another type`);
      else if (typeOf(real[key]) === 'object' && at.split('.').length <= 2) {
        out.push(...shapeDiff(real[key] as Payload, fake[key] as Payload, `${at}.`));
      }
    }
  }
  return out;
}

describe('the real gateway’s events', () => {
  it('has the fixtures of every kind the API acts on, each signed as the API expects', () => {
    const kinds = new Set(fixtures.map((f) => f.body.event));
    for (const kind of ['message', 'message.ack', 'message.reaction', 'session.status'] as const) {
      expect(kinds.has(kind), kind).toBe(true);
    }
    expect(fixtures.length).toBeGreaterThan(100);
    expect(fixtures.every((f) => f.signature.valid && f.signature.algorithm === 'sha512')).toBe(
      true,
    );
  });

  it('are all read, and the fake’s twin of each reads the same', () => {
    for (const { file, body } of fixtures) {
      const real = facts(read(body));
      expect(real, file).not.toBeNull();
      expect(facts(read(twin(body))), file).toEqual(real);
    }
  });

  it('carry the fields the fake sends', () => {
    const problems = new Set<string>();
    for (const { body } of fixtures) {
      const diff = shapeDiff(body as unknown as Payload, twin(body) as unknown as Payload);
      for (const d of diff) problems.add(`${body.event} ${d}`);
    }
    expect([...problems].sort()).toEqual([]);
  });

  it('drop groups, and name a person’s chat by its lid', () => {
    const inbound = fixtures.filter((f) => f.body.event === 'message');
    const kinds = inbound.map(({ body }) => {
      const event = read(body);
      return [chatKind(body.payload['from']), event?.kind];
    });
    expect(kinds.filter(([chat, kind]) => chat === 'group' && kind !== 'ignored')).toEqual([]);
    expect(kinds.some(([chat, kind]) => chat === 'lid' && kind === 'inbound')).toBe(true);
  });

  it('went from the QR straight to WORKING; only a passkey asks for a step between', () => {
    const real = fixtures
      .map((f) => read(f.body))
      .filter((e) => e?.kind === 'status' && e.before.at(-1) === 'SCAN_QR_CODE');
    expect(real.length).toBeGreaterThan(0);
    expect(real.every((e) => e?.kind === 'status' && e.status === 'WORKING')).toBe(true);
    expect(scannedNow('PASSKEY_REQUIRED', ['SCAN_QR_CODE'])).toBe(true);
    expect(scannedNow('STARTING', ['SCAN_QR_CODE'])).toBe(true);
    // A QR just made is no scan, nor is a restart.
    expect(scannedNow('STARTING', [])).toBe(false);
    expect(scannedNow('STARTING', ['WORKING'])).toBe(false);
  });
});

describe('what a body may not do', () => {
  const at = Date.now();
  const body = (event: EventName, payload: Payload) => envelope(event, 's', null, payload, at);

  it('is no event: not JSON, no time, no session', () => {
    expect(readEvent(Buffer.from('not json'))).toBeNull();
    expect(readEvent(Buffer.from('null'))).toBeNull();
    expect(read({ event: 'message', session: 's', payload: {} })).toBeNull();
    expect(read({ event: 'message', timestamp: at, payload: {} })).toBeNull();
    expect(read({ event: 'message', session: 's', timestamp: 1e300, payload: {} })).toBeNull();
  });

  it('gives a message no time after its event’s, so nothing outlives an opt-out', () => {
    const later = Math.floor(at / 1000) + 86_400;
    const { payload } = inboundPayload({ from: '1@lid', body: 'x', timestamp: later }, 0);
    const event = read(body('message', payload));
    expect(event?.kind === 'inbound' && event.sentAt.getTime()).toBe(at);
  });

  it('reads no word from an edit, a reaction or a deletion', () => {
    for (const kind of ['edited', 'reaction', 'revoked'] as const) {
      const made = inboundPayload({ from: '1@lid', body: 'إيقاف', kind }, Math.floor(at / 1000));
      expect(read(body(made.event, made.payload)), kind).toMatchObject({
        kind: 'inbound',
        text: null,
        messageId: null,
      });
    }
  });

  it('keeps the beginning of a long text, and that is no word', () => {
    const start = 'إيقاف ';
    const { payload } = inboundPayload({ from: '1@lid', body: start + '👍'.repeat(30_000) }, 0);
    const event = read(body('message', payload));
    const text = event?.kind === 'inbound' ? (event.text ?? '') : '';
    expect(text.startsWith(start)).toBe(true);
    expect(text.length).toBe(1_000);
    expect([isOptOut(text), isOptIn(text), answerOf(text)]).toEqual([false, false, null]);
  });

  it('takes no tick for a message of someone else’s', () => {
    expect(read(body('message.ack', ackPayload('false_1@lid_ABCDEF', 3)))?.kind).toBe('ignored');
  });

  it('keeps one hash for one message or tick, whatever delivers it', () => {
    const { payload } = inboundPayload({ from: '1@lid', body: 'x' }, Math.floor(at / 1000));
    expect(read(body('message', payload))?.hash).toBe(read(body('message', payload))?.hash);
    const other = inboundPayload({ from: '1@lid', body: 'x' }, Math.floor(at / 1000)).payload;
    expect(read(body('message', other))?.hash).not.toBe(read(body('message', payload))?.hash);
  });
});

describe('refusals and warnings', () => {
  it('reads 463 and 475 only in the gateway’s own phrase', () => {
    expect(refusalCode('server returned error 463')).toBe('restricted');
    expect(refusalCode('{"message":"server returned error 475"}')).toBe('capped');
    expect(refusalCode('server returned error 4631')).toBeNull();
    expect(refusalCode('message 463 of 475')).toBeNull();
  });

  it('takes any capping but NONE, and the active reach-out lock, for a warning', () => {
    const me = meOf('963980000001', '1@lid', 0);
    expect(warningOf(me)).toBeNull();
    expect(warningOf({ ...me, messageCapping: cappingBlock('FIRST_WARNING', 0) })).toBe(
      'capping_first_warning',
    );
    expect(warningOf({ ...me, messageCapping: { cappingStatus: 'Nouveau état!' } })).toBe(
      'capping_nouveau__tat_',
    );
    expect(warningOf(null, { reachoutTimelock: { isActive: true } })).toBe('reachout_timelock');
    expect(warningOf(null, { reachoutTimelock: { isActive: false } })).toBeNull();
  });

  it('finds a send again in its tick by the key alone', () => {
    const sent = 'true_963980012345@c.us_ABCDEF0123';
    expect(messageKeyOf(sent)).toBe('ABCDEF0123');
    const tick = ackPayload(sent, 2, { lidChat: '77@lid' });
    expect(messageKeyOf(String(tick['id']))).toBe('ABCDEF0123');
  });
});

describe('the two words (criterion 16)', () => {
  it('stops at «إيقاف», «ايقاف» and STOP, alone, however they are written', () => {
    for (const word of ['إيقاف', 'ايقاف', ' إيقاف ', 'إِيقَاف', 'إيقـاف', 'stop', 'STOP', 'Stop\n']) {
      expect(isOptOut(word), word).toBe(true);
    }
    for (const word of ['إيقاف الموعد', 'لا توقف', 'stopped', '', 'أريد إيقاف الرسائل']) {
      expect(isOptOut(word), word).toBe(false);
    }
  });

  // Audit PUB-04 (OD-314): what is written around the word.
  type Written = (word: string) => string;
  const marked = (marks: readonly string[]): Written[] =>
    marks.flatMap((mark) => [(word) => `${word}${mark}`, (word) => `${mark} ${word}`]);
  const plain: Written[] = [
    ...marked(['.', '!', '…', '۔']),
    (word) => `«${word}»`,
    (word) => `"${word}"`,
    (word) => `“${word}”.`,
  ];
  const doubtful: Written[] = [
    ...marked(['؟', '?', '،', '❌', '👎🏽', '❤️']),
    (word) => `*${word}*`,
    (word) => `(${word}) `,
    (word) => `~${word}~`,
  ];

  it('stops at the word with any mark around it, never inside a sentence', () => {
    for (const write of [...plain, ...doubtful]) {
      for (const word of ['إيقاف', 'ايقاف', 'stop', 'STOP']) {
        expect(isOptOut(write(word)), write(word)).toBe(true);
      }
      // Neither is read as the other.
      expect(isOptIn(write('إيقاف')), write('إيقاف')).toBe(false);
      expect(isOptOut(write('اشتراك')), write('اشتراك')).toBe(false);
    }
    for (const said of [
      'هل «إيقاف» توقف الرسائل؟',
      'لا أريد إيقاف.',
      'إيقاف، شكراً',
      "don't stop!",
      'stop. sorry',
      '.',
      '«»',
    ]) {
      expect(isOptOut(said), said).toBe(false);
    }
  });

  it('starts again only at the word itself: a question or a cross is no consent', () => {
    for (const write of plain) {
      expect(isOptIn(write('اشتراك')), write('اشتراك')).toBe(true);
    }
    for (const write of doubtful) {
      expect(isOptIn(write('اشتراك')), write('اشتراك')).toBe(false);
    }
    expect(isOptIn('ما معنى «اشتراك»؟')).toBe(false);
  });

  // Whoever writes to the clinic's number chooses the text, and one process serves every clinic.
  it('costs no more for a long message, whatever it is made of', () => {
    for (const [name, unit] of [
      ['emoji', '👍'],
      ['spaces', ' '],
      ['combining marks', '\u0316\u0301'],
    ] as const) {
      const long = (length: number) => `a${unit.repeat(length / unit.length)}a`;
      const words = (length: number) => {
        const text = long(length);
        return () => [isOptOut(text), isOptIn(text), answerOf(text)];
      };
      expect(growthPastLinear(words, 1_000, 60_000), name).toBeLessThan(FAR_PAST_LINEAR);
    }
  });

  it('starts at «اشتراك», alone', () => {
    for (const word of ['اشتراك', 'إشتراك', ' اشتراك ']) expect(isOptIn(word), word).toBe(true);
    for (const word of ['اشتراكي', 'أريد اشتراك', 'إيقاف']) expect(isOptIn(word), word).toBe(false);
  });
});
