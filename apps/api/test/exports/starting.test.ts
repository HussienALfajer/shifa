// Who starts a full export and when, and who takes it away (spec A-12 criteria 31, 37, 39, 41, 42, 59,
// 60; slice A-12-04): the owner's password and a fresh code, one a day, never in a support session;
// the parts to the starter alone, whole or from where the download was cut; the other owners told;
// a suspended clinic's owner.
import { randomUUID } from 'node:crypto';
import { FileLink } from '@shifa/contracts';
import { startGarage, type TestGarage } from '@shifa/storage/testing';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { IdentityProof } from '../../src/modules/identity/index.ts';
import { principalFor } from '../access/probe.ts';
import { totpAt } from '../identity/totp.ts';
import { supportTabOn } from '../patients/reads-support.ts';
import { registered } from '../patients/support.ts';
import { enrolTotp } from '../platform/support.ts';
import {
  activeMember,
  type Clinic,
  errorCode,
  get,
  patch,
  post,
  type TeamWorld,
  teamWorld,
  tenantAuditRows,
} from '../team/support.ts';
import {
  ARCHIVE,
  bytesOf,
  dayClock,
  downloaded,
  ended,
  freshCode,
  job,
  linkOf,
  made,
  nextDay,
  noticesOf,
  type Owner,
  pageOf,
  quick,
  removeOf,
  restartOf,
  startOf,
  statusOf,
} from './support.ts';
import { openZip } from './zip-reader.ts';

let garage: TestGarage;
let w: TeamWorld;
/** A clinic that made its export of the day. */
let yesterdays: Clinic;

beforeAll(async () => {
  garage = await startGarage();
  w = await teamWorld(dayClock(), 2028_01_12, { storage: garage.config });
  quick(w.app);
}, 300_000);

afterAll(async () => {
  await w.app.app.close();
  await garage.stop();
});

/** A second owner of `c`, enrolled as every owner must be. */
async function secondOwner(c: Clinic): Promise<Owner & { membershipId: string }> {
  const { cookie, membershipId } = await activeMember(w, c, [{ role: 'owner', branchId: null }]);
  return { ...(await enrolTotp(w.app, cookie, w.clock)), membershipId };
}
const events = async (c: Clinic) =>
  (await tenantAuditRows(c.clinicId))
    .filter((r) => r.event.startsWith('clinic.export'))
    .map((r) => [r.event, r.data]);
const suspend = (c: Clinic, status: 'suspended' | 'active') =>
  patch(w.app, `/platform/clinics/${c.clinicId}`, { status }, w.admin.cookie);

// First: a grant is checked against the database's own time, which the clock leaves behind.
it('a support session reaches none of it', async () => {
  const { tab } = await supportTabOn(w, await w.clinic());
  for (const url of ['/clinic/exports', '/clinic/exports/notices']) {
    const res = await get(w.app, url, tab);
    expect([res.statusCode, errorCode(res)], url).toEqual([403, 'forbidden']);
  }
  expect((await post(w.app, '/clinic/exports', {}, tab)).statusCode).toBe(403);
});

describe('starting one', () => {
  it('asks for the password and a code never used, and counts what is wrong', async () => {
    const c = await w.clinic();
    const wrong = await startOf(w, c.owner, { password: 'not the password' });
    expect([wrong.statusCode, errorCode(wrong)]).toEqual([401, 'invalid_credentials']);
    const code = freshCode(w, c.owner);
    const other = await startOf(w, c.owner, { code: code === '000000' ? '000001' : '000000' });
    expect(other.statusCode).toBe(401);
    expect(other.json()).toMatchObject({ error: { code: 'invalid_code', attemptsLeft: 4 } });
    const good = freshCode(w, c.owner);
    const first = job(await startOf(w, c.owner, { code: good }));
    expect(first).toMatchObject({ mine: true, clinical: false, withFiles: true, parts: [] });
    await ended(w.app);
    expect(job(await removeOf(w, c.owner.cookie, first.id), 200).state).toBe('deleted');
    expect((await pageOf(w, c.owner.cookie)).current).toBeNull();
  });

  it('needs a second factor, and nothing starts without it', async () => {
    const proof = w.app.app.get(IdentityProof);
    const nobody = principalFor('owner', { userId: randomUUID(), mfa: 'none' });
    await expect(
      proof.require(nobody, { password: 'x', code: '123456' }, { requestId: 'r', ip: '10.0.0.1' }),
    ).rejects.toMatchObject({ status: 403, code: 'mfa_required' });
  });

  it.each([
    ['too short', 'eleven char', 'archive_password_short'],
    ['of other letters', 'كلمة سر طويلة جداً', 'archive_password_letters'],
  ])('refuses an archive password %s', async (_, archivePassword, reason) => {
    const c = await w.clinic();
    const res = await startOf(w, c.owner, { archivePassword });
    expect(res.statusCode).toBe(400);
    expect(res.body).toContain(reason);
    expect(res.body).not.toContain(archivePassword);
  });

  it('one a day: the next is tomorrow’s; the same request twice is one', async () => {
    const c = await w.clinic();
    const commandId = randomUUID();
    const first = job(await startOf(w, c.owner, { commandId, withFiles: false }));
    const again = job(await startOf(w, c.owner, { commandId, withFiles: false, code: '000000' }));
    expect(again.id).toBe(first.id);
    await ended(w.app);
    const taken = await startOf(w, c.owner, { commandId, withFiles: true });
    expect(errorCode(taken)).toBe('command_id_taken');
    const second = await startOf(w, c.owner);
    expect([second.statusCode, errorCode(second)]).toEqual([409, 'export_today']);
    const { nextAllowedAt } = await pageOf(w, c.owner.cookie);
    expect(second.json()).toMatchObject({ error: { nextAllowedAt } });
    // Midnight in Damascus.
    expect(nextAllowedAt).toMatch(/T21:00:00\.000Z$/);
    yesterdays = c;
    expect((await events(c)).slice(0, 2)).toEqual([
      ['clinic.export_started', { files: false, clinical: false, again: false }],
      ['clinic.export_finished', { parts: '1' }],
    ]);
  });

  it('says what it would weigh, with the files and without', async () => {
    const c = await w.clinic();
    const { estimate, contents } = await pageOf(w, c.owner.cookie);
    expect(contents).toEqual({ clinical: false, hasFiles: false });
    expect(estimate.withFiles).toEqual(estimate.withoutFiles);
    await registered(w, c.owner.cookie);
    const more = (await pageOf(w, c.owner.cookie)).estimate.withFiles;
    expect(more.bytes).toBeGreaterThan(estimate.withFiles.bytes);
    expect(more.parts).toBe(1);
  });
});

describe('the parts', () => {
  it('whole or from where it was cut, by a link of five minutes, audited once', async () => {
    const c = await w.clinic();
    const { cookie } = c.owner;
    const ready = await made(w, c.owner);
    expect(ready).toMatchObject({
      state: 'ready',
      progressPct: 100,
      allowed: ['download', 'delete'],
    });
    const [part] = ready.parts;
    if (!part) throw new Error('no part');
    expect(part.name).toMatch(/^shifa-export-\d{4}-\d\d-\d\d\.zip\.001$/);
    expect(part.downloadedAt).toBeNull();
    const whole = await downloaded(w, c.owner, ready);
    expect(whole.length).toBe(part.bytes);
    const { url } = FileLink.parse((await linkOf(w, cookie, ready.id)).json());
    const res = await bytesOf(w, cookie, url);
    expect(res.headers).toMatchObject({
      'accept-ranges': 'bytes',
      etag: `"${part.sha256}"`,
      'content-disposition': `attachment; filename="${part.name}"`,
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
      'content-length': String(part.bytes),
    });
    const cut = 1_000;
    const rest = await bytesOf(w, cookie, url, {
      range: `bytes=${String(cut)}-`,
      'if-range': `"${part.sha256}"`,
    });
    expect(rest.statusCode).toBe(206);
    expect(rest.headers['content-range']).toBe(
      `bytes ${String(cut)}-${String(part.bytes - 1)}/${String(part.bytes)}`,
    );
    expect(Buffer.concat([whole.subarray(0, cut), rest.rawPayload]).equals(whole)).toBe(true);
    const tail = await bytesOf(w, cookie, url, { range: 'bytes=-10' });
    expect(tail.rawPayload.equals(whole.subarray(-10))).toBe(true);
    // Another version of the bytes, or a range that is none: all of it.
    for (const headers of [
      { range: 'bytes=5-', 'if-range': '"other"' },
      { range: `bytes=${String(part.bytes)}-` },
    ]) {
      expect((await bytesOf(w, cookie, url, headers)).statusCode).toBe(200);
    }
    expect((await events(c)).filter(([e]) => e === 'clinic.export_downloaded')).toEqual([
      ['clinic.export_downloaded', { part: '1' }],
    ]);
    w.clock.advanceBy(5 * 60_000 + 1);
    expect((await bytesOf(w, cookie, url)).statusCode).toBe(404);
    expect((await bytesOf(w, cookie, `${url}x`)).statusCode).toBe(404);
    expect((await linkOf(w, cookie, ready.id, 2)).statusCode).toBe(404);
  });

  it('are the starter’s alone; another owner is told, sees the line and may delete it', async () => {
    const c = await w.clinic();
    const other = await secondOwner(c);
    const { id } = await made(w, c.owner);
    const { url } = FileLink.parse((await linkOf(w, c.owner.cookie, id)).json());
    expect((await bytesOf(w, other.cookie, url)).statusCode).toBe(404);
    for (const res of [await linkOf(w, other.cookie, id), await restartOf(w, other, id)]) {
      expect([res.statusCode, errorCode(res)]).toEqual([403, 'not_starter']);
    }
    const [line] = (await pageOf(w, other.cookie)).log;
    expect(line).toMatchObject({
      id,
      mine: false,
      allowed: ['delete'],
      startedBy: { memberId: c.ownerMembershipId },
    });
    // The notice goes for the one who puts it away.
    expect(await noticesOf(w, c.owner.cookie)).toEqual([]);
    expect(await noticesOf(w, other.cookie)).toMatchObject([
      { exportId: id, startedBy: { memberId: c.ownerMembershipId } },
    ]);
    const dismiss = `/clinic/exports/${id}/notice/dismiss`;
    expect((await post(w.app, dismiss, {}, c.owner.cookie)).statusCode).toBe(404);
    expect((await post(w.app, dismiss, {}, other.cookie)).statusCode).toBe(204);
    expect(await noticesOf(w, other.cookie)).toEqual([]);
    const gone = job(await removeOf(w, other.cookie, id), 200);
    expect(gone).toMatchObject({ state: 'deleted', endedBy: { memberId: other.membershipId } });
    await ended(w.app);
    expect((await bytesOf(w, c.owner.cookie, url)).statusCode).toBe(404);
    const over = await linkOf(w, c.owner.cookie, id);
    expect([over.statusCode, errorCode(over)]).toEqual([410, 'deleted']);
    expect(errorCode(await statusOf(w, c.owner.cookie, id))).toBe('deleted');
  });

  it('nobody of another clinic finds the export', async () => {
    const [mine, theirs] = [await w.clinic(), await w.clinic()];
    const { id } = await made(w, mine.owner);
    const { url } = FileLink.parse((await linkOf(w, mine.owner.cookie, id)).json());
    const { cookie } = theirs.owner;
    for (const res of [
      await statusOf(w, cookie, id),
      await linkOf(w, cookie, id),
      await removeOf(w, cookie, id),
      await bytesOf(w, cookie, url),
    ]) {
      expect(res.statusCode).toBe(404);
    }
    expect((await pageOf(w, cookie)).log).toEqual([]);
  });
});

describe('a suspended clinic', () => {
  it('its owner signs in to the export alone, takes the data, and reaches nothing else', async () => {
    const c = await w.clinic();
    const doctor = await activeMember(w, c, [{ role: 'doctor', branchId: null }]);
    expect((await suspend(c, 'suspended')).statusCode).toBe(200);
    // The session of before, and one that signs in now.
    const owner = await nextDay(w, c, c.owner, 0);
    for (const cookie of [c.owner.cookie, owner.cookie]) {
      expect((await get(w.app, '/auth/session', cookie)).json()).toMatchObject({
        suspended: true,
        exportAllowed: true,
      });
    }
    const ready = await made(w, owner);
    expect(openZip(await downloaded(w, owner, ready), ARCHIVE).size).toBeGreaterThan(50);
    for (const url of ['/team/members', '/patients/count', '/reports/files', '/clinic/settings']) {
      const res = await get(w.app, url, owner.cookie);
      expect([res.statusCode, errorCode(res)], url).toEqual([403, 'clinic_suspended']);
    }
    const refused = await get(w.app, '/clinic/exports', doctor.cookie);
    expect([refused.statusCode, errorCode(refused)]).toEqual([403, 'clinic_suspended']);
    expect((await get(w.app, '/auth/session', doctor.cookie)).json()).toMatchObject({
      suspended: true,
      exportAllowed: false,
    });
  });
});

// Last: the clock passes the day of every session of the tests above.
describe('the day after', () => {
  it('another may start, with a code that did not open the session too', async () => {
    const c = yesterdays;
    const owner = await nextDay(w, c, c.owner);
    expect((await pageOf(w, owner.cookie)).nextAllowedAt).toBeNull();
    const used = await startOf(w, owner, { code: totpAt(owner.manualKey, w.clock.now()) });
    expect([used.statusCode, errorCode(used)]).toEqual([401, 'invalid_code']);
    expect((await made(w, owner)).state).toBe('ready');
  });
});
