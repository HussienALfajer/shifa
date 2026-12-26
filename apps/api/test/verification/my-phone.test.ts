// Spec A-09 criterion 30, OD-91 (contract rows of «حسابي» and the clinic chooser): the signed-in
// person proves their own phone, and only then answers here the invitations sent to it.
import { MyClinics, MyProfile, PhoneProof, PROOF_PHRASE } from '@shifa/contracts';
import { auditEvent, setupLink } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PASSWORD, sessionCookie, signIn } from '../identity/support.ts';
import { call, linkPlatform, type MessagingWorld, messagingWorld } from '../messaging/support.ts';
import {
  activeMember,
  addMember,
  type Clinic,
  errorCode,
  membershipRow,
  tokenOf,
} from '../team/support.ts';
import { started, startMyPhone, startReset, writesTo } from './support.ts';

let w: MessagingWorld;
let home: Clinic;
let inviting: Clinic;
type Member = Awaited<ReturnType<typeof activeMember>>;

beforeAll(async () => {
  w = await messagingWorld(2026_12_24_12);
  home = await w.clinic();
  inviting = await w.clinic();
  await linkPlatform(w);
});
afterAll(async () => {
  await w.close();
});

const member = () => activeMember(w, home, [{ role: 'doctor', branchId: null }]);
const profile = async (m: Member) =>
  MyProfile.parse((await call(w.app, 'GET', '/me', m.cookie)).json());
const clinicsOf = async (m: Member) =>
  MyClinics.parse((await call(w.app, 'GET', '/me/clinics', m.cookie)).json());
const invite = async (phone: string) => {
  const added = await addMember(w.app, inviting.owner.cookie, {
    phone,
    roles: [{ role: 'doctor', branchId: null }],
  });
  if (added.res.statusCode !== 201) throw new Error(`invite: ${added.res.body}`);
  return added.membershipId;
};
const answer = (m: Member, id: string, how: 'accept' | 'decline') =>
  call(w.app, 'POST', `/me/invitations/${id}/${how}`, m.cookie);
async function verify(m: Member) {
  const proof = started(await startMyPhone(w, m.cookie));
  await writesTo(w, m.phone, proof.text);
  return proof;
}

describe('my phone', () => {
  it('is verified by the message sent from it, and stays so', async () => {
    const m = await member();
    expect((await profile(m)).phoneVerifiedAt).toBeNull();
    const proof = started(await startMyPhone(w, m.cookie));
    const url = `/me/phone/verification/${proof.id}`;
    const both = `${m.cookie}; ${proof.cookie}`;
    const waiting = PhoneProof.parse((await call(w.app, 'GET', url, both)).json());
    expect(waiting).toMatchObject({ state: 'waiting', code: null, phrase: PROOF_PHRASE });

    await writesTo(w, w.phone(), proof.text);
    expect((await profile(m)).phoneVerifiedAt).toBeNull();
    await writesTo(w, m.phone, proof.text);
    expect((await call(w.app, 'GET', url, both)).json()).toMatchObject({ state: 'verified' });
    expect((await profile(m)).phoneVerifiedAt).toBe(w.clock.now().toISOString());
    const rows = await superuserDb(workerDatabaseName())
      .select()
      .from(auditEvent)
      .where(and(eq(auditEvent.targetId, proof.id), eq(auditEvent.event, 'auth.phone_verified')));
    expect(rows).toMatchObject([{ actorId: m.userId, data: { purpose: 'staff_phone' } }]);
  });

  it('gives one person ten codes an hour, also without the browser’s cookie', async () => {
    const m = await member();
    for (let i = 0; i < 10; i += 1) {
      expect((await startMyPhone(w, m.cookie)).statusCode).toBe(201);
    }
    const next = await startMyPhone(w, m.cookie);
    expect([next.statusCode, errorCode(next)]).toEqual([429, 'rate_limited']);
    expect((await startMyPhone(w, (await member()).cookie)).statusCode).toBe(201);
  });

  it('is read by its person in its browser alone, and never as another purpose', async () => {
    const m = await member();
    const other = await member();
    const proof = started(await startMyPhone(w, m.cookie));
    const url = `/me/phone/verification/${proof.id}`;
    const status = async (cookie: string, path = url) =>
      (await call(w.app, 'GET', path, cookie)).statusCode;
    expect(await status(m.cookie)).toBe(404);
    expect(await status(`${other.cookie}; ${proof.cookie}`)).toBe(404);
    expect(await status(proof.cookie)).toBe(401);
    expect(await status(proof.cookie, `/auth/password-reset/${proof.id}`)).toBe(404);
    const reset = started(await startReset(w, m.phone));
    expect(await status(`${m.cookie}; ${reset.cookie}`, `/me/phone/verification/${reset.id}`)).toBe(
      404,
    );
  });
});

describe('invitations of my phone', () => {
  it('are seen before it is verified, and answered only after', async () => {
    const m = await member();
    const id = await invite(m.phone);
    expect((await clinicsOf(m)).invitations).toMatchObject([
      { id, canAnswer: false, expired: false },
    ]);
    const early = await answer(m, id, 'accept');
    expect([early.statusCode, errorCode(early)]).toEqual([409, 'phone_unverified']);

    await verify(m);
    expect((await clinicsOf(m)).invitations).toMatchObject([{ id, canAnswer: true }]);
    const joined = MyClinics.parse((await answer(m, id, 'accept')).json());
    expect(joined.invitations).toEqual([]);
    expect(joined.clinics.map((c) => c.tenantId).sort()).toEqual(
      [home.clinicId, inviting.clinicId].sort(),
    );
    expect((await answer(m, id, 'accept')).statusCode).toBe(404);
  });

  it('are declined the same way', async () => {
    const m = await member();
    const id = await invite(m.phone);
    await verify(m);
    const after = MyClinics.parse((await answer(m, id, 'decline')).json());
    expect(after.invitations).toEqual([]);
    expect(after.clinics).toHaveLength(1);
    expect((await membershipRow(id))[0]?.status).not.toBe('active');
  });

  it('answer 404 to anyone else, verified or not', async () => {
    const m = await member();
    const id = await invite(m.phone);
    const other = await member();
    await verify(other);
    for (const how of ['accept', 'decline'] as const) {
      expect((await answer(other, id, how)).statusCode).toBe(404);
    }
    expect((await membershipRow(id))[0]?.userId).toBeNull();
  });

  describe('after the clinic of a member reset their account (OD-91)', () => {
    const PASSWORD_OF_LINK = 'copper lantern field 58';
    const newLink = async (m: Member) => {
      const url = `/team/members/${m.membershipId}/setup-link`;
      const res = await call(w.app, 'POST', url, home.owner.cookie);
      if (res.statusCode !== 200) throw new Error(`new link: ${res.body}`);
      return res.json<{ url: string }>().url;
    };
    /** Whoever holds the link chooses the password, and is signed in with it. */
    const signedInByLink = async (url: string) =>
      sessionCookie(
        await call(w.app, 'POST', '/auth/setup-link/consume', undefined, {
          token: tokenOf(url),
          password: PASSWORD_OF_LINK,
        }),
      );
    const refusesBoth = async (m: Member, id: string) => {
      for (const how of ['accept', 'decline'] as const) {
        const res = await answer(m, id, how);
        expect([res.statusCode, errorCode(res)], how).toEqual([409, 'phone_unverified']);
      }
      expect((await membershipRow(id))[0]).toMatchObject({ userId: null, status: 'pending' });
      expect((await clinicsOf(m)).invitations).toMatchObject([{ id, canAnswer: false }]);
      expect((await profile(m)).phoneVerifiedAt).toBeNull();
    };
    // A clinic's plan holds ten doctors.
    beforeAll(async () => {
      home = await w.clinic();
    });

    it('wait until the phone is proven again', async () => {
      const m = await member();
      await verify(m);
      const id = await invite(m.phone);
      const byLink = { ...m, cookie: await signedInByLink(await newLink(m)) };
      await refusesBoth(byLink, id);
      await verify(byLink);
      expect((await answer(byLink, id, 'accept')).statusCode).toBe(200);
    });

    it('also when the phone was proven between the link and its use', async () => {
      const m = await member();
      const id = await invite(m.phone);
      const url = await newLink(m);
      const reset = started(await startReset(w, m.phone));
      await writesTo(w, m.phone, reset.text);
      const done = await call(
        w.app,
        'POST',
        `/auth/password-reset/${reset.id}/complete`,
        reset.cookie,
        { password: PASSWORD },
      );
      expect(done.statusCode, done.body).toBeLessThan(300);
      const own = { ...m, cookie: sessionCookie(await signIn(w.app, m.phone, PASSWORD)) };
      await verify(own);
      await refusesBoth({ ...m, cookie: await signedInByLink(url) }, id);
    });
  });

  it('are shown as over once their 72 hours passed, and answer 410', async () => {
    const m = await member();
    const id = await invite(m.phone);
    await superuserDb(workerDatabaseName())
      .update(setupLink)
      .set({ expiresAt: new Date(w.clock.now().getTime() - 1000) })
      .where(eq(setupLink.membershipId, id));
    expect((await clinicsOf(m)).invitations).toEqual([]);
    await verify(m);
    expect((await clinicsOf(m)).invitations).toMatchObject([
      { id, canAnswer: false, expired: true },
    ]);
    const late = await answer(m, id, 'accept');
    expect([late.statusCode, errorCode(late)]).toEqual([410, 'invitation_expired']);
  });
});
