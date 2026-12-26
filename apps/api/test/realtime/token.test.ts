// Spec A-05 criteria 19, 20 (slice A-05-05; screen contract row "Staff token"), with Centrifugo in
// Testcontainers: `GET /realtime/token` gives a 5-minute HS256 connection token whose `sub` is the
// member and whose `channels` claim names the session's current branch's channel and the member's
// own (A-09-02, also without a branch); a member
// of another branch gets that branch's channel, never this one; a role moved away from the
// session's branch answers 403, an archived branch gives no channel of its own; Centrifugo
// subscribes the client to that channel itself and refuses a token of another secret, an expired
// one, and a subscription the client asks for; an expiring token is refreshed through getToken.
import { RealtimeToken } from '@shifa/contracts';
import { branch, roleAssignment, session } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type DayWorld, dayWorld, get } from '../queue/support.ts';
import { activeMember, addBranch, patch, post } from '../team/support.ts';
import { connectionToken, startCentrifugo, type TestCentrifugo, testClient } from './centrifugo.ts';
import { ownChannel, staffChannel } from './support.ts';

let centrifugo: TestCentrifugo;
let w: DayWorld;
let other = '';

const tokenOf = async (cookie: string) => {
  const res = await get(w.world.app, '/realtime/token', cookie);
  if (res.statusCode !== 200) throw new Error(`token: ${String(res.statusCode)} ${res.body}`);
  return RealtimeToken.parse(res.json());
};

const claimsOf = (token: string) => {
  const [header, payload] = token.split('.');
  return {
    header: JSON.parse(Buffer.from(header ?? '', 'base64url').toString()) as Record<
      string,
      unknown
    >,
    payload: JSON.parse(Buffer.from(payload ?? '', 'base64url').toString()) as {
      sub: string;
      exp: number;
      channels: string[];
    },
  };
};

beforeAll(async () => {
  centrifugo = await startCentrifugo();
  w = await dayWorld(2026_12_05_07, {
    realtime: {
      config: {
        apiUrl: centrifugo.apiUrl,
        apiKey: centrifugo.apiKey,
        tokenSecret: centrifugo.tokenSecret,
        wsPath: '/connection/websocket',
      },
    },
  });
  other = await addBranch(w.clinic.clinicId, 'فرع السريان');
}, 180_000);

afterAll(async () => {
  await w.world.app.app.close();
  await centrifugo.container.stop();
});

describe('GET /realtime/token', () => {
  it('names the current branch’s channel and the member’s own, for 5 minutes', async () => {
    const before = Math.floor(Date.now() / 1000);
    const body = await tokenOf(w.desk.cookie);
    const channels = [
      staffChannel(w.clinic.clinicId, w.clinic.branchId),
      ownChannel(w.clinic.clinicId, w.desk.membershipId),
    ];
    expect(body.channels).toEqual(channels);
    expect(body.url).toBe('/connection/websocket');
    const { header, payload } = claimsOf(body.token);
    expect(header).toMatchObject({ alg: 'HS256', typ: 'JWT' });
    expect(payload.sub).toBe(w.desk.membershipId);
    expect(payload.channels).toEqual(channels);
    expect(payload.exp - before).toBeGreaterThanOrEqual(299);
    expect(payload.exp - before).toBeLessThanOrEqual(301);
    expect(new Date(body.expiresAt).getTime()).toBe(payload.exp * 1000);
    // Nothing personal in the token: ids and times only.
    expect(Object.keys(payload).sort()).toEqual(['channels', 'exp', 'iat', 'sub']);
  });

  it('gives a member of another branch that branch’s channel only', async () => {
    const elsewhere = await activeMember(w.world, w.clinic, [
      { role: 'receptionist', branchId: other },
    ]);
    w.cookies.add(elsewhere.cookie);
    const body = await tokenOf(elsewhere.cookie);
    expect(body.channels).toEqual([
      staffChannel(w.clinic.clinicId, other),
      ownChannel(w.clinic.clinicId, elsewhere.membershipId),
    ]);
  });

  it('gives a member without a branch their own channel alone (A-09-02)', async () => {
    const member = await activeMember(w.world, w.clinic, [{ role: 'accountant', branchId: null }]);
    w.cookies.add(member.cookie);
    await superuserDb(workerDatabaseName())
      .update(session)
      .set({ activeBranchId: null })
      .where(eq(session.userId, member.userId));
    expect((await tokenOf(member.cookie)).channels).toEqual([
      ownChannel(w.clinic.clinicId, member.membershipId),
    ]);
  });

  it('answers 403 when the member’s role left the session’s branch', async () => {
    const moved = await activeMember(w.world, w.clinic, [
      { role: 'assistant', branchId: w.clinic.branchId },
    ]);
    w.cookies.add(moved.cookie);
    expect((await get(w.world.app, '/realtime/token', moved.cookie)).statusCode).toBe(200);
    await superuserDb(workerDatabaseName())
      .update(roleAssignment)
      .set({ branchId: other })
      .where(eq(roleAssignment.membershipId, moved.membershipId));
    expect((await get(w.world.app, '/realtime/token', moved.cookie)).statusCode).toBe(403);
  });

  it('leaves the member’s own channel alone once the session’s branch is archived', async () => {
    const third = await addBranch(w.clinic.clinicId, 'فرع الحمدانية');
    const member = await activeMember(w.world, w.clinic, [{ role: 'accountant', branchId: null }]);
    w.cookies.add(member.cookie);
    const switched = await w.world.app.app.inject({
      method: 'POST',
      url: '/me/switch',
      headers: { cookie: member.cookie },
      payload: { tenantId: w.clinic.clinicId, branchId: third },
    });
    expect(switched.statusCode).toBe(200);
    expect((await tokenOf(member.cookie)).channels).toEqual([
      staffChannel(w.clinic.clinicId, third),
      ownChannel(w.clinic.clinicId, member.membershipId),
    ]);
    await superuserDb(workerDatabaseName())
      .update(branch)
      .set({ archivedAt: new Date() })
      .where(eq(branch.id, third));
    expect((await tokenOf(member.cookie)).channels).toEqual([
      ownChannel(w.clinic.clinicId, member.membershipId),
    ]);
  });

  it('answers 401 without a session', async () => {
    expect((await get(w.world.app, '/realtime/token')).statusCode).toBe(401);
  });
});

describe('Centrifugo and the token', () => {
  it('subscribes the client to the token’s channel by itself', async () => {
    const { token, channels } = await tokenOf(w.desk.cookie);
    const client = await testClient(centrifugo.wsUrl, token);
    try {
      await new Promise((r) => setTimeout(r, 200));
      expect(client.subscribed.map((s) => s.channel).sort()).toEqual([...channels].sort());
    } finally {
      client.close();
    }
  });

  it('refuses a token of another secret and an expired one', async () => {
    const channel = staffChannel(w.clinic.clinicId, w.clinic.branchId);
    const forged = connectionToken('x'.repeat(40), {
      sub: w.desk.membershipId,
      channels: [channel],
    });
    await expect(testClient(centrifugo.wsUrl, forged)).rejects.toThrow();
    const expired = connectionToken(centrifugo.tokenSecret, {
      sub: w.desk.membershipId,
      channels: [channel],
      exp: Math.floor(Date.now() / 1000) - 60,
    });
    await expect(testClient(centrifugo.wsUrl, expired)).rejects.toThrow();
  });

  it('refuses a subscription the client asks for, even to another branch’s channel', async () => {
    const { token } = await tokenOf(w.desk.cookie);
    const client = await testClient(centrifugo.wsUrl, token);
    try {
      const sub = client.client.newSubscription(staffChannel(w.clinic.clinicId, other));
      const refused = new Promise<number>((resolve) => {
        sub.on('error', (ctx) => {
          resolve(ctx.error.code);
        });
        sub.on('unsubscribed', (ctx) => {
          resolve(ctx.code);
        });
      });
      sub.subscribe();
      // 103 permission denied (or an unsubscribe for it): never subscribed.
      expect(await refused).toBeGreaterThan(0);
      expect(sub.state).not.toBe('subscribed');
    } finally {
      client.close();
    }
  });

  it('ends the connections of a member who can work here no more, at once (A-01b criterion 4)', async () => {
    const roles = [{ role: 'receptionist' as const, branchId: w.clinic.branchId }];
    const url = (id: string) => `/team/members/${id}`;
    const owner = w.clinic.owner.cookie;
    const endings: [string, (id: string) => Promise<{ statusCode: number }>][] = [
      ['deactivated', (id) => post(w.world.app, `${url(id)}/deactivate`, {}, owner)],
      ['without a role', (id) => patch(w.world.app, url(id), { roles: [] }, owner)],
    ];
    const stays = await testClient(centrifugo.wsUrl, (await tokenOf(w.desk.cookie)).token);
    try {
      for (const [name, end] of endings) {
        const member = await activeMember(w.world, w.clinic, roles);
        const client = await testClient(centrifugo.wsUrl, (await tokenOf(member.cookie)).token);
        try {
          expect((await end(member.membershipId)).statusCode, name).toBe(200);
          await expect
            .poll(() => client.client.state, { timeout: 3000, message: name })
            .toBe('disconnected');
        } finally {
          client.close();
        }
      }
      // A branch archived under its only member (criterion 4) does the same.
      const third = await addBranch(w.clinic.clinicId, 'فرع الأشرفية');
      const last = await activeMember(w.world, w.clinic, [{ role: 'assistant', branchId: third }]);
      const client = await testClient(centrifugo.wsUrl, (await tokenOf(last.cookie)).token);
      try {
        const res = await post(w.world.app, `/branches/${third}/archive`, {}, owner);
        expect(res.statusCode, res.body).toBe(200);
        await expect.poll(() => client.client.state, { timeout: 3000 }).toBe('disconnected');
      } finally {
        client.close();
      }
      expect(stays.client.state).toBe('connected');
    } finally {
      stays.close();
    }
  });

  it('refreshes an expiring token through getToken and stays connected', async () => {
    const channel = staffChannel(w.clinic.clinicId, w.clinic.branchId);
    let calls = 0;
    const client = await testClient(centrifugo.wsUrl, async () => {
      calls += 1;
      if (calls === 1) {
        return connectionToken(centrifugo.tokenSecret, {
          sub: w.desk.membershipId,
          channels: [channel],
          exp: Math.floor(Date.now() / 1000) + 2,
        });
      }
      return (await tokenOf(w.desk.cookie)).token;
    });
    try {
      await new Promise((r) => setTimeout(r, 5000));
      expect(calls).toBeGreaterThanOrEqual(2);
      expect(client.client.state).toBe('connected');
    } finally {
      client.close();
    }
  });
});
