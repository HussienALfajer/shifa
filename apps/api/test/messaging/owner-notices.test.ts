// Spec A-09 criteria 23, 43 (slice A-09-04): the clinic's own WhatsApp paused by a warning, unlinked
// from the phone, or its phone not seen for ten days: its owner's bell says so once, and no other's.
import type { NoticeList } from '@shifa/contracts';
import { whatsappSession } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { activeMember, type Clinic } from '../team/support.ts';
import {
  call,
  later,
  linkedClinic,
  type MessagingWorld,
  MINUTE,
  messagingWorld,
} from './support.ts';

let w: MessagingWorld;

beforeAll(async () => {
  w = await messagingWorld(2026_12_24_46);
}, 180_000);
afterAll(async () => {
  await w.close();
});

const bell = async (cookie: string) => {
  const res = await call(w.app, 'GET', '/me/notices', cookie);
  if (res.statusCode !== 200) throw new Error(res.body);
  return res.json<NoticeList>().items.map((n) => [n.kind, n.count, n.branchId, n.subject]);
};

/** Two checks, five minutes apart: the second has nothing new to tell. */
async function checkedTwice(clinic: Clinic) {
  const desk = await activeMember(w, clinic, [{ role: 'receptionist', branchId: null }]);
  for (let i = 0; i < 2; i += 1) {
    await later(w, 6 * MINUTE);
    await w.health();
  }
  return { owner: await bell(clinic.owner.cookie), desk: await bell(desk.cookie) };
}

describe('the owner’s bell', () => {
  it('says that a warning paused WhatsApp', async () => {
    const clinic = await linkedClinic(w);
    const s = w.clinics.session(clinic.session);
    if (s.me) s.me = { ...s.me, messageCapping: { cappingStatus: 'CAPPED' } };
    expect(await checkedTwice(clinic)).toEqual({
      owner: [['whatsapp_paused', 1, null, null]],
      desk: [],
    });
  });

  it('says that the phone unlinked it', async () => {
    const clinic = await linkedClinic(w);
    w.clinics.setStatus(clinic.session, 'FAILED');
    expect(await checkedTwice(clinic)).toEqual({
      owner: [['whatsapp_unlinked', 1, null, null]],
      desk: [],
    });
  });

  it('says that the phone was not seen for ten days', async () => {
    const clinic = await linkedClinic(w);
    const seen = new Date(w.clock.now().getTime() - 11 * 24 * 60 * MINUTE);
    await superuserDb(workerDatabaseName())
      .update(whatsappSession)
      .set({ lastSeenAt: seen, linkedAt: seen })
      .where(eq(whatsappSession.tenantId, clinic.clinicId));
    expect(await checkedTwice(clinic)).toEqual({
      owner: [['whatsapp_unseen', 1, null, null]],
      desk: [],
    });
  });
});
