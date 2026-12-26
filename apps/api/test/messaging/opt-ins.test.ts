// Spec A-09 criteria 15, 16, 27, 42, 49, ADR-0060 (contract rows "Opt-in poster", "Papers"): the
// first message of any kind turns the clinic's messages on; «إيقاف» alone stops them and «اشتراك»
// alone brings them back; a late or repeated message never works against the person; a hidden number
// is counted and proves nothing; a paper invites only a phone that never wrote.
import { OPT_IN_KEYWORD, OptInPoster } from '@shifa/contracts';
import { messagingDaily, whatsappOptIn, whatsappTest } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { registered } from '../patients/support.ts';
import { activeMember, type Clinic, errorCode } from '../team/support.ts';
import type { InboundInput } from './fake-waha/events.ts';
import {
  CLINIC_NUMBER,
  call,
  chatOf,
  HOUR,
  linkedClinic,
  type MessagingWorld,
  messagingWorld,
  OTHER_NUMBER,
  startLink,
  stateOf,
} from './support.ts';

let w: MessagingWorld;
let clinic: Clinic & { session: string };
const su = () => superuserDb(workerDatabaseName());

beforeAll(async () => {
  w = await messagingWorld(2026_12_24_04);
  clinic = await linkedClinic(w);
});
afterAll(async () => {
  await w.close();
});

/** The state kept for `phone`, or null when it never wrote to the clinic. */
async function kept(phone: string, of: { clinicId: string } = clinic, number = CLINIC_NUMBER) {
  const [row] = await su()
    .select()
    .from(whatsappOptIn)
    .where(
      and(
        eq(whatsappOptIn.tenantId, of.clinicId),
        eq(whatsappOptIn.phoneE164, phone),
        eq(whatsappOptIn.numberE164, number),
      ),
    );
  return row?.state ?? null;
}

/** One message from `phone`, a second after the last. */
async function writes(phone: string, body: string, more: Partial<InboundInput> = {}) {
  w.clock.advanceBy(1000);
  const sent = await w.clinics.inbound(clinic.session, { from: chatOf(phone), body, ...more });
  await w.settled();
  return sent;
}

describe('turning messages on and off', () => {
  it.each([
    ['a word', { body: 'مرحبا' }],
    ['a picture', { hasMedia: true }],
    ['a reaction', { kind: 'reaction' }],
    ['the word of the link', { body: OPT_IN_KEYWORD }],
  ] as const)('%s turns them on, unanswered', async (_name, input) => {
    const phone = w.phone();
    const before = w.clinics.sent().length;
    await w.clinics.inbound(clinic.session, { from: chatOf(phone), ...input });
    await w.settled();
    expect(await kept(phone)).toBe('on');
    expect(w.clinics.sent().length).toBe(before);
  });

  it('stops at «إيقاف» with one confirmation; an ordinary message after it changes nothing', async () => {
    const phone = w.phone();
    await writes(phone, 'مرحبا');
    const before = w.clinics.sent().length;
    await writes(phone, 'إيقاف');
    expect(await kept(phone)).toBe('stopped');
    const [answer] = w.clinics.sent().slice(before);
    expect(answer?.body).toMatchObject({ chatId: chatOf(phone), linkPreview: false });
    expect(String(answer?.body['text'])).toContain('عيادة الشفاء التخصصية');

    await writes(phone, 'متى موعدي؟');
    await writes(phone, 'إيقاف');
    expect(await kept(phone)).toBe('stopped');
    expect(w.clinics.sent().length).toBe(before + 1);

    await writes(phone, OPT_IN_KEYWORD);
    expect(await kept(phone)).toBe('on');
  });

  it('confirms a stop once an hour at most, however often it is switched', async () => {
    const phone = w.phone();
    await writes(phone, 'مرحبا');
    const before = w.clinics.sent().length;
    for (let i = 0; i < 4; i += 1) {
      await writes(phone, 'إيقاف');
      await writes(phone, OPT_IN_KEYWORD);
    }
    expect(w.clinics.sent().length).toBe(before + 1);
    expect(await kept(phone)).toBe('on');
  });

  it('a first message that is «إيقاف» is a stop', async () => {
    const phone = w.phone();
    await writes(phone, 'STOP');
    expect(await kept(phone)).toBe('stopped');
  });

  // Audit PUB-04.
  it('a stop with a full stop or the quotes of our own text is a stop, confirmed once', async () => {
    const phone = w.phone();
    const before = w.clinics.sent().length;
    await writes(phone, 'stop.');
    expect(await kept(phone)).toBe('stopped');
    expect(w.clinics.sent().length).toBe(before + 1);
    await writes(phone, `«${OPT_IN_KEYWORD}»`);
    expect(await kept(phone)).toBe('on');
    // A question that names the word is no answer.
    await writes(phone, 'ماذا يفعل «إيقاف»؟');
    expect(await kept(phone)).toBe('on');
    await writes(phone, '«إيقاف»');
    expect(await kept(phone)).toBe('stopped');
    expect(w.clinics.sent().length).toBe(before + 1);
  });

  it('orders by the message’s own time, and the stop wins the same second', async () => {
    const phone = w.phone();
    await writes(phone, 'مرحبا');
    await writes(phone, 'إيقاف');
    const stoppedAt = Math.floor(w.clock.now().getTime() / 1000);
    await writes(phone, OPT_IN_KEYWORD, { timestamp: stoppedAt - 30 });
    expect(await kept(phone)).toBe('stopped');
    await writes(phone, OPT_IN_KEYWORD, { timestamp: stoppedAt });
    expect(await kept(phone)).toBe('stopped');
    // A stop from before the word that brought them back is old news.
    await writes(phone, OPT_IN_KEYWORD);
    await writes(phone, 'إيقاف', { timestamp: stoppedAt - 60 });
    expect(await kept(phone)).toBe('on');
  });

  it('hears a stop that arrives after a later ordinary message', async () => {
    const phone = w.phone();
    const second = Math.floor(w.clock.now().getTime() / 1000);
    await writes(phone, 'متى موعدي؟', { timestamp: second });
    await writes(phone, 'إيقاف', { timestamp: second - 30 });
    expect(await kept(phone)).toBe('stopped');
    // And one that arrives after the later word that brought them back changes nothing.
    await writes(phone, OPT_IN_KEYWORD);
    await writes(phone, 'إيقاف', { timestamp: second - 10 });
    expect(await kept(phone)).toBe('on');
  });

  it('reads no word in a group, a channel, a broadcast or the clinic’s own phone', async () => {
    const phone = w.phone();
    const rows = (await su().select().from(whatsappOptIn)).length;
    for (const input of [
      { from: '1200@g.us', participant: chatOf(phone) },
      { from: '1200@newsletter' },
      { from: 'status@broadcast' },
      { from: chatOf(phone), fromMe: true },
    ]) {
      const sent = await w.clinics.inbound(clinic.session, { body: OPT_IN_KEYWORD, ...input });
      expect(sent.status).toBe(204);
    }
    expect((await su().select().from(whatsappOptIn)).length).toBe(rows);
  });

  it('finds the phone behind a lid; a hidden one is counted and opts nobody in', async () => {
    const phone = w.phone();
    w.clinics.lids.set('500100@lid', chatOf(phone));
    await w.clinics.inbound(clinic.session, { from: '500100@lid', body: 'مرحبا' });
    expect(await kept(phone)).toBe('on');
    const rows = (await su().select().from(whatsappOptIn)).length;
    w.clinics.lids.set('500200@lid', null);
    await w.clinics.inbound(clinic.session, { from: '500200@lid', body: 'مرحبا' });
    expect((await su().select().from(whatsappOptIn)).length).toBe(rows);
    const [day] = await su()
      .select()
      .from(messagingDaily)
      .where(eq(messagingDaily.tenantId, clinic.clinicId));
    expect(day?.hidden).toBe(1);
  });

  it('a stop still counts while the clinic is paused, unconfirmed', async () => {
    const paused = await linkedClinic(w);
    const phone = w.phone();
    await w.clinics.inbound(paused.session, { from: chatOf(phone), body: 'مرحبا' });
    await w.clinics.warn(paused.session, 'FIRST_WARNING');
    const before = w.clinics.sent().length;
    w.clock.advanceBy(1000);
    await w.clinics.inbound(paused.session, { from: chatOf(phone), body: 'إيقاف' });
    await w.settled();
    expect(await kept(phone, paused)).toBe('stopped');
    expect(w.clinics.sent().length).toBe(before);
  });
});

describe('one number, one clinic', () => {
  it('keeps the same phone’s answers in two clinics apart', async () => {
    const other = await linkedClinic(w);
    const phone = w.phone();
    await writes(phone, 'مرحبا');
    expect(await kept(phone, other)).toBeNull();
    await w.clinics.inbound(other.session, { from: chatOf(phone), body: 'إيقاف' });
    expect(await kept(phone, other)).toBe('stopped');
    expect(await kept(phone)).toBe('on');
  });

  it('leaves the opt-ins with the old number when another is linked', async () => {
    const moving = await linkedClinic(w);
    const phone = w.phone();
    await registered(w, moving.owner.cookie, { contactPhone: phone });
    await w.clinics.inbound(moving.session, { from: chatOf(phone), body: 'مرحبا' });
    expect((await stateOf(w, moving)).optIns.count).toBe(1);
    await startLink(w, moving, true);
    await w.clinics.scan(moving.session, OTHER_NUMBER);
    expect((await stateOf(w, moving)).optIns.count).toBe(0);
    expect(await kept(phone, moving)).toBe('on');
    expect(await kept(phone, moving, OTHER_NUMBER)).toBeNull();
  });
});

describe('the counts and the invitation', () => {
  it('counts the active charts, those whose phone opted in, and those of the last week', async () => {
    const counted = await linkedClinic(w);
    const phones = [w.phone(), w.phone(), w.phone()];
    for (const phone of phones) {
      await registered(w, counted.owner.cookie, { contactPhone: phone });
      await w.clinics.inbound(counted.session, { from: chatOf(phone), body: 'مرحبا' });
    }
    w.clock.advanceBy(1000);
    await w.clinics.inbound(counted.session, { from: chatOf(phones[0] ?? ''), body: 'إيقاف' });
    await registered(w, counted.owner.cookie);
    // Someone who wrote and is no patient here is in neither count.
    await w.clinics.inbound(counted.session, { from: chatOf(w.phone()), body: 'مرحبا' });
    const old = new Date(w.clock.now().getTime() - 8 * 24 * HOUR);
    await su()
      .update(whatsappOptIn)
      .set({ stateAt: old, firstAt: old, lastInboundAt: old })
      .where(
        and(
          eq(whatsappOptIn.tenantId, counted.clinicId),
          eq(whatsappOptIn.phoneE164, phones[1] ?? ''),
        ),
      );
    expect((await stateOf(w, counted)).optIns).toEqual({
      count: 2,
      ofActivePatients: 4,
      lastWeek: 1,
    });
    // A trial is no patient's opt-in, and nothing here made one.
    expect((await su().select().from(whatsappTest)).length).toBe(0);
  });

  it('shows the card to who may see messages, and nothing without a linked number', async () => {
    const doctor = await activeMember(w, clinic, [{ role: 'doctor', branchId: clinic.branchId }]);
    const res = await call(w.app, 'GET', '/messaging/opt-in', doctor.cookie);
    const poster = OptInPoster.parse(res.json());
    expect(poster).toEqual({
      link: `https://wa.me/${CLINIC_NUMBER.slice(1)}?text=${encodeURIComponent(OPT_IN_KEYWORD)}`,
      phone: CLINIC_NUMBER,
      keyword: OPT_IN_KEYWORD,
      clinicName: 'عيادة الشفاء التخصصية',
    });
    const none = await w.clinic();
    const refused = await call(w.app, 'GET', '/messaging/opt-in', none.owner.cookie);
    expect([refused.statusCode, errorCode(refused)]).toEqual([409, 'not_linked']);
  });
});
