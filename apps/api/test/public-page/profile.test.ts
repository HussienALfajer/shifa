// Spec A-11a criteria 9, 47 (slice A-11a-02): a doctor's text without a link or a phone, their photo
// made again without its place and camera, both the same in every clinic, the agreement clinic by
// clinic, and what the owner hides on the clinic's own page.
import { membership, roleAssignment } from '@shifa/db';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { pdf, turnedJpeg } from '../files/support.ts';
import type { Member } from '../queue/support.ts';
import type { Clinic } from '../team/support.ts';
import {
  agree,
  clinicPage,
  command,
  db,
  open,
  type PageWorld,
  pageOf,
  pageWorld,
  placed,
  profileOf,
  publishedClinic,
  publishOf,
  put,
  reasonOf,
  refusal,
  shown,
} from './support.ts';

const HERE = 'first-care';
const THERE = 'second-care';
const TEXT = 'طبيب أسنان، خريج 2009، يعالج الأطفال والكبار.';
let w: PageWorld;
let doctor: Member;
let second: Clinic;

beforeAll(async () => {
  w = await pageWorld(2026_12_24_04);
  doctor = await publishedClinic(w, HERE);
  // The same person at work in another clinic, whose owner is a doctor there too.
  second = await w.world.clinic();
  await placed(w, second, { address: 'شارع الكورنيش', publicPhone: '+963940044222' });
  const [member] = await db()
    .insert(membership)
    .values({
      tenantId: second.clinicId,
      userId: doctor.userId,
      phoneE164: w.world.phone(),
      displayName: 'د. سامر',
      status: 'active',
    })
    .returning({ id: membership.id });
  await db()
    .insert(roleAssignment)
    .values({ tenantId: second.clinicId, membershipId: member?.id ?? '', role: 'doctor' });
  const week = await put(
    w.app,
    `/scheduling/schedules/${member?.id ?? ''}`,
    {
      branchId: second.branchId,
      stepMinutes: 15,
      overbookLimit: 0,
      effectiveUntil: null,
      expectedUpdatedAt: null,
      shifts: [{ weekday: 0, start: '14:00', end: '16:00', mode: 'slot', capacity: null }],
    },
    second.owner.cookie,
  );
  if (week.statusCode !== 200) throw new Error(week.body);
}, 240_000);
afterAll(async () => {
  await w.app.app.close();
});

const saveText = async (text: string | null) =>
  put(
    w.app,
    '/me/public-profile/text',
    { ...command((await profileOf(w.app, doctor.cookie)).version), text },
    doctor.cookie,
  );
const photo = async (method: 'PUT' | 'DELETE', bytes?: Buffer) => {
  const { commandId, expectVersion } = command((await profileOf(w.app, doctor.cookie)).version);
  return w.app.app.inject({
    method,
    url: `/me/public-profile/photo?commandId=${commandId}&expectVersion=${String(expectVersion)}`,
    headers: {
      cookie: doctor.cookie,
      ...(bytes ? { 'content-type': 'application/octet-stream' } : {}),
    },
    ...(bytes ? { payload: bytes } : {}),
  });
};
const found = async (address: string) => (await clinicPage(w, address)).doctors?.[0];

describe('the text (criterion 9)', () => {
  it.each([
    ['راسلني على wa.me/963944123456', 'link'],
    ['موقعي www.example.org', 'link'],
    ['dr@example.org', 'link'],
    ['example\u200b.com', 'link'],
    ['للحجز ٠٩٤٤ ١٢٣ ٤٥٦', 'number'],
    ['0-9-4-4-1-2-3', 'number'],
    ['ط'.repeat(501), 'too_long'],
  ])('refuses «%s»: %s', async (text, reason) => {
    expect(reasonOf(await saveText(text))).toEqual([400, 'body.text', reason]);
  });

  it('is on the page at once, a year in it allowed', async () => {
    expect((await saveText(`  ${TEXT} `)).statusCode).toBe(200);
    expect((await found(HERE))?.text).toBe(TEXT);
  });
});

describe('the photo (criterion 9)', () => {
  it('is made again: a square, without where or with what it was taken', async () => {
    expect((await found(HERE))?.photoUrl).toBeNull();
    const sent = await sharp(await turnedJpeg())
      .withExif({ IFD0: { Model: 'Synthetic-Camera-77' }, IFD3: { GPSLatitudeRef: 'N' } })
      .toBuffer();
    expect(sent.includes('Synthetic-Camera-77')).toBe(true);
    expect((await photo('PUT', sent)).statusCode).toBe(200);
    const url = (await found(HERE))?.photoUrl ?? '';
    const res = await w.app.app.inject({ method: 'GET', url });
    expect([res.statusCode, res.headers['content-type']]).toEqual([200, 'image/jpeg']);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    const image = await sharp(res.rawPayload).metadata();
    expect([image.width, image.height, image.exif]).toEqual([640, 640, undefined]);
    expect(res.rawPayload.includes('Synthetic-Camera-77')).toBe(false);
  });

  it('refuses what is no picture, and one too large', async () => {
    expect(refusal(await photo('PUT', pdf()))).toEqual([400, 'unsupported_type']);
    expect(refusal(await photo('PUT', Buffer.from('<svg/>')))).toEqual([400, 'unsupported_type']);
    const large = (bytes: number) => photo('PUT', Buffer.alloc(bytes, 1));
    expect(refusal(await large(1_000_001))).toEqual([400, 'file_too_large']);
    expect((await large(1024 * 1024 + 1)).statusCode).toBe(413);
  });

  it('an old photo’s address, or another doctor’s, answers nothing', async () => {
    const before = (await found(HERE))?.photoUrl ?? '';
    expect((await photo('PUT', await turnedJpeg())).statusCode).toBe(200);
    expect((await w.app.app.inject({ method: 'GET', url: before })).statusCode).toBe(404);
    expect((await found(HERE))?.photoUrl).not.toBe(before);
  });
});

describe('two clinics (criterion 47)', () => {
  it('one photo and text for both, shown only where the doctor agreed', async () => {
    const { clinics } = await profileOf(w.app, doctor.cookie);
    expect(clinics.map((c) => [c.clinicId, c.agreed])).toEqual(
      expect.arrayContaining([
        [w.clinic.clinicId, true],
        [second.clinicId, false],
      ]),
    );
    // The link to the doctor's own page stands only where they are listed.
    expect(new Map(clinics.map((c) => [c.clinicId, c.page]))).toEqual(
      new Map([
        [w.clinic.clinicId, `http://${HERE}.localhost:5175/dr-1`],
        [second.clinicId, null],
      ]),
    );
    expect(refusal(await publishOf(w, second.owner.cookie, THERE))).toEqual([409, 'not_ready']);
    await agree(w, doctor, second);
    expect((await publishOf(w, second.owner.cookie, THERE)).statusCode).toBe(200);
    expect(await found(THERE)).toMatchObject({ text: TEXT, name: 'سامر الحلبي' });
    // The approval was the platform's once, for the person (criterion 2).
    expect((await saveText('نص جديد')).statusCode).toBe(200);
    expect([(await found(HERE))?.text, (await found(THERE))?.text]).toEqual(['نص جديد', 'نص جديد']);
    await agree(w, doctor, second, false);
    expect(await shown(w, THERE)).toEqual([]);
    expect(await shown(w, HERE)).toEqual(['dr-1']);
  });

  it('a clinic the person is no doctor of answers 404', async () => {
    const stranger = await w.world.clinic();
    const { version } = await profileOf(w.app, doctor.cookie);
    const res = await put(
      w.app,
      `/me/public-profile/clinics/${stranger.clinicId}`,
      { ...command(version), agreed: true },
      doctor.cookie,
    );
    expect(refusal(res)).toEqual([404, 'not_found']);
  });

  it('the owner hides both on the clinic’s page alone; the doctor’s stay', async () => {
    const { version } = await pageOf(w, w.owner);
    const url = (await found(HERE))?.photoUrl ?? '';
    const res = await put(
      w.app,
      `/public-page/doctors/${doctor.membershipId}/hidden`,
      { ...command(version), photo: true, text: true },
      w.owner,
    );
    expect(res.statusCode).toBe(200);
    expect(await found(HERE)).toMatchObject({ photoUrl: null, text: null });
    expect((await w.app.app.inject({ method: 'GET', url })).statusCode).toBe(404);
    const mine = await profileOf(w.app, doctor.cookie);
    expect(mine.text).toBe('نص جديد');
    expect(mine.photo?.startsWith('data:image/jpeg;base64,')).toBe(true);
    expect(mine.clinics.find((c) => c.clinicId === w.clinic.clinicId)?.hiddenByClinic).toEqual({
      photo: true,
      text: true,
    });
  });

  it('removed by the doctor, it is gone everywhere', async () => {
    expect((await photo('DELETE')).statusCode).toBe(200);
    expect((await saveText(null)).statusCode).toBe(200);
    expect(await profileOf(w.app, doctor.cookie)).toMatchObject({ photo: null, text: null });
    expect((await open(w, `/clinics/${HERE}/doctors/dr-1`)).json()).toMatchObject({
      doctor: { photoUrl: null, text: null },
    });
  });
});
