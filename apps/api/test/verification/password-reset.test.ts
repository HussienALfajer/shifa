// Spec A-09 criteria 24–29, 45, 57 (contract rows of «نسيت كلمة المرور»): a password set by whoever
// holds the phone, never by whoever knows the number. One answer for every number until the phone
// itself speaks; the asking device alone reads and uses its proof; limits never lock a number.
import { PASSWORD_PHRASE, PasswordResetStatus, PhoneProof, PROOF_PHRASE } from '@shifa/contracts';
import { auditEvent, phoneProof, platformInbound, user } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { and, eq, like } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PASSWORD, sessionCookie, signIn } from '../identity/support.ts';
import {
  call,
  chatOf,
  linkPlatform,
  type MessagingWorld,
  MINUTE,
  messagingWorld,
  PLATFORM_NUMBER,
  PLATFORM_SESSION,
} from '../messaging/support.ts';
import { enrolTotp } from '../platform/support.ts';
import { activeMember, type Clinic, errorCode, sessionsOf } from '../team/support.ts';
import { freshIp, proofCookie, started, startMyPhone, startReset, writesTo } from './support.ts';

const NEW_PASSWORD = 'amber window field 73';
let w: MessagingWorld;
let clinic: Clinic;
const su = () => superuserDb(workerDatabaseName());

beforeAll(async () => {
  w = await messagingWorld(2026_12_24_11);
  clinic = await w.clinic();
  await linkPlatform(w);
});
afterAll(async () => {
  await w.close();
});

const member = () => activeMember(w, clinic, [{ role: 'receptionist', branchId: null }]);
const read = (id: string, cookie?: string) =>
  call(w.app, 'GET', `/auth/password-reset/${id}`, cookie);
const statusOf = async (id: string, cookie: string) =>
  PasswordResetStatus.parse((await read(id, cookie)).json());
const complete = (id: string, cookie: string, password = NEW_PASSWORD) =>
  call(w.app, 'POST', `/auth/password-reset/${id}/complete`, cookie, { password });

/** A proof of `phone`, its message sent from it. */
async function proven(phone: string) {
  const proof = started(await startReset(w, phone));
  await writesTo(w, phone, proof.text);
  return proof;
}

describe('setting a forgotten password', () => {
  it('takes the code from the phone itself, once, and ends every session', async () => {
    const m = await member();
    const res = await startReset(w, m.phone);
    const body = PhoneProof.parse(res.json());
    expect(body).toMatchObject({
      phrase: PASSWORD_PHRASE,
      platformPhone: PLATFORM_NUMBER,
      state: 'waiting',
    });
    expect(new Date(body.expiresAt).getTime() - w.clock.now().getTime()).toBe(10 * MINUTE);
    const line = String(res.headers['set-cookie']);
    for (const part of ['__Host-', 'HttpOnly', 'Secure', 'SameSite=Lax', 'Path=/']) {
      expect(line).toContain(part);
    }
    const { id, cookie, text } = started(res);
    expect(await statusOf(id, cookie)).toMatchObject({ state: 'waiting', result: null });
    expect((await complete(id, cookie)).statusCode).toBe(410);

    const before = w.platform.sent().length;
    await writesTo(w, m.phone, text);
    await writesTo(w, m.phone, text);
    const answers = w.platform.sent().slice(before);
    expect(answers).toHaveLength(1);
    expect(answers[0]?.body).toMatchObject({ chatId: chatOf(m.phone), linkPreview: false });
    expect(answers[0]?.body['reply_to']).toEqual(expect.any(String));
    expect(await statusOf(id, cookie)).toMatchObject({ state: 'verified', result: 'can_set' });

    // The second one was told apart in the audit, and changed nothing.
    const proofRows = await su().select().from(auditEvent).where(eq(auditEvent.targetId, id));
    expect(proofRows.at(-1)).toMatchObject({
      event: 'auth.phone_proof_failed',
      data: { purpose: 'staff_password', reason: 'already_used' },
    });

    expect(errorCode(await complete(id, cookie, 'short'))).toBe('password_too_short');
    expect((await complete(id, cookie)).statusCode).toBe(204);
    const changed = await su()
      .select()
      .from(auditEvent)
      .where(and(eq(auditEvent.targetId, m.userId), eq(auditEvent.event, 'auth.password_changed')));
    expect(changed).toMatchObject([{ data: { by: 'phone' } }]);
    expect(await sessionsOf(m.userId)).toEqual([]);
    expect((await call(w.app, 'GET', '/auth/session', m.cookie)).statusCode).toBe(401);
    expect((await signIn(w.app, m.phone, PASSWORD, { ip: freshIp() })).statusCode).toBe(401);
    expect((await signIn(w.app, m.phone, NEW_PASSWORD, { ip: freshIp() })).statusCode).toBe(200);
    const again = await complete(id, cookie, 'another green door 5');
    expect([again.statusCode, errorCode(again)]).toEqual([410, 'proof_expired']);
  });

  it('leaves the second factor: it is still asked at the next sign-in', async () => {
    const m = await member();
    await enrolTotp(w.app, m.cookie, w.clock);
    const proof = await proven(m.phone);
    expect((await complete(proof.id, proof.cookie)).statusCode).toBe(204);
    const pending = sessionCookie(await signIn(w.app, m.phone, NEW_PASSWORD, { ip: freshIp() }));
    const res = await call(w.app, 'GET', '/auth/sessions', pending);
    expect([res.statusCode, errorCode(res)]).toEqual([403, 'mfa_challenge_required']);
  });

  it('is one browser’s: another gets 404, with or without a cookie of its own', async () => {
    const m = await member();
    const proof = await proven(m.phone);
    const other = proofCookie(await startReset(w, w.phone()));
    for (const cookie of [undefined, other, '__Host-shifa.proof=x']) {
      expect((await read(proof.id, cookie)).statusCode).toBe(404);
      expect((await complete(proof.id, cookie ?? '')).statusCode).toBe(404);
    }
    expect((await complete(proof.id, proof.cookie)).statusCode).toBe(204);
  });

  it('ends on one answer for an owner, a super admin and a number without an account', async () => {
    const [admin] = await su()
      .select({ phone: user.phoneNumber })
      .from(user)
      .where(
        eq(
          user.id,
          (await call(w.app, 'GET', '/auth/session', w.admin.cookie)).json<{ userId: string }>()
            .userId,
        ),
      );
    const answers = [];
    for (const phone of [clinic.ownerPhone, admin?.phone ?? '', w.phone()]) {
      const proof = started(await startReset(w, phone));
      expect(await statusOf(proof.id, proof.cookie)).toMatchObject({ state: 'waiting' });
      await writesTo(w, phone, proof.text);
      const { state, result } = await statusOf(proof.id, proof.cookie);
      const refused = await complete(proof.id, proof.cookie);
      answers.push([state, result, refused.statusCode, errorCode(refused)]);
    }
    const one = ['verified', 'not_here', 410, 'proof_expired'];
    expect(answers).toEqual([one, one, one]);
  });

  it('is over ten minutes after the phone spoke, and when the account’s number changed', async () => {
    const late = await member();
    const moved = await member();
    const first = await proven(late.phone);
    const second = await proven(moved.phone);
    await su().update(user).set({ phoneNumber: w.phone() }).where(eq(user.id, moved.userId));
    expect(errorCode(await complete(second.id, second.cookie))).toBe('proof_expired');
    w.clock.advanceBy(10 * MINUTE);
    expect(await statusOf(first.id, first.cookie)).toMatchObject({
      state: 'expired',
      result: null,
    });
    expect(errorCode(await complete(first.id, first.cookie))).toBe('proof_expired');
  });
});

describe('the message', () => {
  it('proves nothing from another phone; the right one may still send it', async () => {
    const m = await member();
    const proof = started(await startReset(w, m.phone));
    const before = w.platform.sent().length;
    await writesTo(w, w.phone(), proof.text);
    expect((await statusOf(proof.id, proof.cookie)).state).toBe('wrong_sender');
    expect(w.platform.sent().length).toBe(before);
    await writesTo(w, m.phone, proof.text);
    expect((await statusOf(proof.id, proof.cookie)).state).toBe('verified');
  });

  it('proves nothing from a hidden number, and says so to the device alone', async () => {
    const m = await member();
    const proof = started(await startReset(w, m.phone));
    w.platform.lids.set('700300@lid', null);
    const before = w.platform.sent().length;
    await w.platform.inbound(PLATFORM_SESSION, { from: '700300@lid', body: proof.text });
    await w.settled();
    expect((await statusOf(proof.id, proof.cookie)).state).toBe('hidden_number');
    expect(w.platform.sent().length).toBe(before);
    // A lid whose phone WhatsApp gives is that phone.
    w.platform.lids.set('700400@lid', chatOf(m.phone));
    await w.platform.inbound(PLATFORM_SESSION, { from: '700400@lid', body: proof.text });
    expect((await statusOf(proof.id, proof.cookie)).state).toBe('verified');
  });

  it('needs the phrase before the code, and comes within ten minutes', async () => {
    const m = await member();
    const proof = started(await startReset(w, m.phone));
    // Also after the words of an ordinary verification: a password is asked for by name (ADR-0061).
    const disguised = [`أكّد موعدي ${proof.code}`, `${PROOF_PHRASE} ${proof.code}`];
    for (const text of [proof.code, ...disguised, PASSWORD_PHRASE, 'مرحبا']) {
      await writesTo(w, m.phone, text);
    }
    expect((await statusOf(proof.id, proof.cookie)).state).toBe('waiting');
    w.clock.advanceBy(10 * MINUTE);
    await writesTo(w, m.phone, proof.text);
    expect((await statusOf(proof.id, proof.cookie)).state).toBe('expired');
    const rows = await su().select().from(auditEvent).where(eq(auditEvent.targetId, proof.id));
    expect(rows.map((r) => [r.event, r.data])).toEqual([
      ['auth.phone_proof_started', { purpose: 'staff_password' }],
      ['auth.phone_proof_failed', { purpose: 'staff_password', reason: 'wrong_phrase' }],
      ['auth.phone_proof_failed', { purpose: 'staff_password', reason: 'expired' }],
    ]);
  });

  it('is read no further past twenty in an hour from one phone', async () => {
    const m = await member();
    const proof = started(await startReset(w, m.phone));
    for (let i = 0; i < 20; i += 1) await writesTo(w, m.phone, `${PASSWORD_PHRASE} 222222`);
    await writesTo(w, m.phone, proof.text);
    expect((await statusOf(proof.id, proof.cookie)).state).toBe('waiting');
  });
});

describe('limits and outages', () => {
  it('gives one browser five codes an hour, whatever the numbers', async () => {
    const ip = freshIp();
    const first = await startReset(w, w.phone(), { ip });
    const cookie = proofCookie(first);
    for (let i = 0; i < 4; i += 1) {
      expect((await startReset(w, w.phone(), { ip: freshIp(), cookie })).statusCode).toBe(201);
    }
    const sixth = await startReset(w, w.phone(), { ip: freshIp(), cookie });
    expect([sixth.statusCode, errorCode(sixth)]).toEqual([429, 'rate_limited']);
    const until = new Date(sixth.json<{ error: { until: string } }>().error.until);
    expect(until.getTime() - w.clock.now().getTime()).toBe(60 * MINUTE);
  });

  it('gives one network thirty, and never counts the number', async () => {
    const ip = freshIp();
    const phone = w.phone();
    for (let i = 0; i < 30; i += 1) {
      expect((await startReset(w, phone, { ip })).statusCode).toBe(201);
    }
    expect((await startReset(w, w.phone(), { ip })).statusCode).toBe(429);
    // The same number from elsewhere: a stranger locks nobody out, nor a member signed in there.
    expect((await startReset(w, phone)).statusCode).toBe(201);
    const m = await member();
    expect((await startMyPhone(w, m.cookie, { ip })).statusCode).toBe(201);
  });

  it('refuses what is no phone, and answers 503 while nobody would read the code', async () => {
    expect((await startReset(w, '12345')).statusCode).toBe(400);
    await w.platform.logOut(PLATFORM_SESSION);
    const res = await startReset(w, w.phone());
    expect([res.statusCode, errorCode(res)]).toEqual([503, 'verification_down']);
    expect(res.headers['set-cookie']).toBeUndefined();
  });

  it('keeps no code, number or text', async () => {
    const stored = JSON.stringify([
      await su().select().from(phoneProof),
      await su().select().from(platformInbound),
      await su().select().from(auditEvent).where(like(auditEvent.event, 'auth.phone%')),
    ]);
    expect(stored).not.toMatch(/9639\d{8}/);
    expect(stored).not.toContain(PASSWORD_PHRASE);
    expect(stored).not.toContain('مرحبا');
  });
});
