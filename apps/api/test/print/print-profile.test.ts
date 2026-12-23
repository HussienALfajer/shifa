// Spec A-08 criteria 30, 31, 35, 53 (slice A-08-02): «طباعتي» is the doctor's own; the picture of a
// signature is theirs alone, answered 404 to the owner, another doctor, the assistant and a support
// session, and to its doctor once they no longer work in the clinic; removing it is immediate.
import { ErrorEnvelope } from '@shifa/contracts';
import { startGarage, type TestGarage } from '@shifa/storage/testing';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { commitOf, committed, sent, started, startOf } from '../files/support.ts';
import { supportTabOn } from '../patients/reads-support.ts';
import { type DayWorld, dayWorld, type Member, post } from '../queue/support.ts';
import { printProfileBody, printSettingsBody } from './bodies.ts';
import { photographed } from './images.ts';
import {
  auditOf,
  codeOf,
  imageOf,
  profileOf,
  profileRaw,
  removeImage,
  savedProfile,
  saveProfile,
  saveSettings,
  sentImage,
} from './support.ts';

let garage: TestGarage;
let w: DayWorld;
let doctor: Member;
let other: Member;
let assistant: Member;
/** A support session's cookie. */
let tab: string;

beforeAll(async () => {
  garage = await startGarage();
  w = await dayWorld(2027_02_05, { storage: garage.config });
  doctor = await w.doctor();
  other = await w.doctor();
  assistant = await w.member('assistant');
  ({ tab } = await supportTabOn(w.world, w.clinic));
}, 240_000);

afterAll(async () => {
  await w.world.app.app.close();
  await garage.stop();
});

describe('a doctor’s print profile', () => {
  it('starts empty with the team record’s name, for doctors alone', async () => {
    const mine = await profileOf(w, doctor.cookie);
    expect(mine).toMatchObject({
      version: 0,
      title: 'dr',
      specialty: null,
      defaultSigning: 'hand',
    });
    expect(mine.name.length).toBeGreaterThan(0);
    for (const cookie of [w.clinic.owner.cookie, assistant.cookie, w.desk.cookie, tab]) {
      expect((await profileRaw(w, cookie)).statusCode).toBe(403);
    }
  });

  it('is saved over the version read, and is nobody else’s', async () => {
    const body = { ...printProfileBody(0), title: 'prof_dr', licence: '1234' };
    const saved = savedProfile(await saveProfile(w, doctor.cookie, body));
    expect(saved).toMatchObject({ version: 1, title: 'prof_dr', licence: '1234' });
    expect((await profileOf(w, other.cookie)).version).toBe(0);
    const late = await saveProfile(w, doctor.cookie, body);
    expect(late.statusCode).toBe(409);
    expect(ErrorEnvelope.parse(late.json()).error.stale?.updatedByName).toBe(saved.name);
    const audit = await auditOf(w.clinic.clinicId, 'clinical.print_profile_changed');
    expect(audit.at(-1)).toMatchObject({
      targetId: doctor.membershipId,
      data: { version: 1, fields: ['title', 'specialty', 'licence'] },
    });
    expect(JSON.stringify(audit)).not.toContain('1234');
  });

  it('prints a picture by default only when there is a signature', async () => {
    const { version } = await profileOf(w, doctor.cookie);
    const body = { ...printProfileBody(version), defaultSigning: 'image' };
    const res = await saveProfile(w, doctor.cookie, body);
    expect(ErrorEnvelope.parse(res.json()).error.details).toEqual([
      { path: 'body.defaultSigning', code: 'custom', reason: 'no_signature_image' },
    ]);
  });
});

describe('the signature and the stamp', () => {
  it('are shown cleaned and as sent at the upload, again when asked again', async () => {
    const bytes = await photographed();
    const file = { bytes, mime: 'image/jpeg', purpose: 'signature' as const };
    const app = w.world.app;
    const id = await started(app, doctor.cookie, file);
    await sent(app, doctor.cookie, id, bytes);
    const first = await commitOf(app, doctor.cookie, id);
    const again = await commitOf(app, doctor.cookie, id);
    expect(first.json()).toMatchObject({
      mime: 'image/png',
      previews: {
        contrast: 'ok',
        original: expect.stringContaining('data:image/png;base64,') as string,
        cleaned: expect.stringContaining('data:image/png;base64,') as string,
      },
    });
    expect(again.json()).toEqual(first.json());
    for (const cookie of [w.clinic.owner.cookie, assistant.cookie, w.desk.cookie]) {
      expect((await startOf(app, cookie, file)).statusCode).toBe(403);
    }
  });

  it('are printed cleaned or as sent, by their doctor alone', async () => {
    const signature = await sentImage(w, doctor.cookie, 'signature');
    const stamp = await sentImage(w, doctor.cookie, 'stamp');
    const before = await profileOf(w, doctor.cookie);
    // Another doctor cannot take it, and a stamp is no signature.
    for (const [cookie, fileId] of [
      [other.cookie, signature],
      [doctor.cookie, stamp],
    ] as const) {
      const { version } = await profileOf(w, cookie);
      const body = { ...printProfileBody(version), signature: { fileId, clean: true } };
      expect(codeOf(await saveProfile(w, cookie, body))).toBe('file_not_found');
    }
    const body = { ...printProfileBody(before.version), defaultSigning: 'image' };
    const saved = savedProfile(
      await saveProfile(w, doctor.cookie, {
        ...body,
        signature: { fileId: signature, clean: true },
        stamp: { fileId: stamp, clean: false },
      }),
    );
    expect(saved).toMatchObject({
      signature: { fileId: signature, clean: true },
      stamp: { fileId: stamp, clean: false },
      defaultSigning: 'image',
    });
    const mine = await imageOf(w, doctor.cookie, 'signature');
    expect(mine.statusCode).toBe(200);
    expect(mine.headers).toMatchObject({
      'content-type': 'image/png',
      'cache-control': 'no-store',
      'cross-origin-resource-policy': 'same-origin',
    });
    expect((await sharp(mine.rawPayload).metadata()).hasAlpha).toBe(true);
    const whole = await sharp((await imageOf(w, doctor.cookie, 'stamp')).rawPayload).metadata();
    expect([whole.width, whole.height, whole.hasAlpha]).toEqual([800, 400, false]);

    for (const cookie of [
      w.clinic.owner.cookie,
      other.cookie,
      assistant.cookie,
      w.desk.cookie,
      tab,
    ]) {
      const res = await imageOf(w, cookie, 'signature');
      expect([res.statusCode, codeOf(res)]).toEqual([404, 'not_found']);
    }
    // The other choice of `clean` keeps the picture; a save without them keeps both.
    const asSent = savedProfile(
      await saveProfile(w, doctor.cookie, {
        ...body,
        expectVersion: saved.version,
        signature: { fileId: signature, clean: false },
      }),
    );
    expect(asSent).toMatchObject({ signature: { clean: false }, stamp: { fileId: stamp } });
    // A signature is no logo.
    const owned = printSettingsBody(0);
    const logo = { fileId: signature };
    const res = await saveSettings(w, w.clinic.owner.cookie, {
      ...owned,
      branding: { ...owned.branding, logo },
    });
    expect(codeOf(res)).toBe('file_not_found');
  });

  it('go at once; without the signature the doctor signs by hand', async () => {
    const { version } = await profileOf(w, doctor.cookie);
    expect((await removeImage(w, doctor.cookie, 'signature', version + 1)).statusCode).toBe(409);
    expect((await removeImage(w, w.clinic.owner.cookie, 'signature', version)).statusCode).toBe(
      403,
    );
    const after = savedProfile(await removeImage(w, doctor.cookie, 'signature', version));
    expect(after).toMatchObject({ signature: null, defaultSigning: 'hand', version: version + 1 });
    expect(after.stamp).not.toBeNull();
    expect((await imageOf(w, doctor.cookie, 'signature')).statusCode).toBe(404);
    expect((await removeImage(w, doctor.cookie, 'signature', after.version)).statusCode).toBe(404);
    const [row] = await auditOf(w.clinic.clinicId, 'clinical.print_image_removed');
    expect(row).toMatchObject({
      targetId: doctor.membershipId,
      data: { version: after.version, kind: 'signature' },
    });
  });

  it('are out of reach once the doctor has left the clinic', async () => {
    const leaving = await w.doctor();
    const fileId = await sentImage(w, leaving.cookie, 'signature');
    const body = { ...printProfileBody(0), signature: { fileId, clean: true } };
    savedProfile(await saveProfile(w, leaving.cookie, body));
    expect((await imageOf(w, leaving.cookie, 'signature')).statusCode).toBe(200);
    const left = await post(
      w.world.app,
      `/team/members/${leaving.membershipId}/deactivate`,
      {},
      w.clinic.owner.cookie,
    );
    expect(left.statusCode).toBeLessThan(300);
    const res = await imageOf(w, leaving.cookie, 'signature');
    expect(res.statusCode).toBeGreaterThanOrEqual(400);
    // Nor does a file sent before leaving open for anyone who stays.
    expect((await imageOf(w, w.clinic.owner.cookie, 'signature')).statusCode).toBe(404);
  });

  it('are taken when the ink is weak, and said to be faint', async () => {
    const file = await committed(w.world.app, other.cookie, {
      bytes: await photographed({ ink: [169, 169, 169] }),
      mime: 'image/jpeg',
      purpose: 'signature',
    });
    expect(file.previews?.contrast).toBe('faint');
  });
});
