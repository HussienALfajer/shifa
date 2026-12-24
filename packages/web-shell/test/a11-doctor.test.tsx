// «توثيق حسابي» and «ظهوري للمرضى» on the fake API (slice A-11a-03; drawings `A11Verify` and
// `A11Profile`; spec A-11a criteria 1 to 4, 8 to 10, 12, 49, 51): from the first papers to the review,
// what was sent back, a licence that ends, a change that waits, a stop; where the doctor appears and
// what is missing, the text, the photo, and who may not.
import { DoctorPublicProfile, VerificationState } from '@shifa/contracts';
import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { chooseOption } from './a04-book-support.tsx';
import {
  bodiesOf,
  buttonNamed,
  closePage,
  dialog,
  hasButton,
  noDialog,
  openPage,
} from './a05d-support.ts';
import {
  type DoctorBench,
  details,
  doctorBench,
  fileOf,
  HERE,
  inDays,
  inReview,
  otherClinic,
  PROFILE_PAGE,
  papers,
  profile,
  profileClinic,
  returnedLicence,
  VERIFY_PAGE,
  verification,
  verified,
} from './a11-doctor-support.ts';
import { listing } from './a11-page-support.ts';
import { click, field, flush, type } from './render.tsx';
import { errorAnswer } from './support.ts';

const photo = vi.hoisted(() => ({
  next: null as { blob: Blob; dark: boolean; crowded: boolean } | null,
}));
vi.mock('../src/verification/profile-photo.ts', async (original) => ({
  ...(await original<object>()),
  preparePhoto: () => Promise.resolve(photo.next),
}));

const said = () => document.querySelector('main')?.textContent ?? '';
const press = async (name: string, root: ParentNode = document) => {
  await click(buttonNamed(root, name));
  await flush(80);
};
const open = async (
  start: Partial<DoctorBench> = {},
  path = VERIFY_PAGE,
  role: 'doctor' | 'owner' = 'doctor',
) => {
  const bench = doctorBench(start, role);
  await openPage(bench.api, path);
  return bench;
};
/** Chooses a file in the page's `at`-th file field. */
async function pick(at: number, file: File): Promise<void> {
  const input = document.querySelectorAll<HTMLInputElement>('input[type="file"]')[at];
  if (!input) throw new Error(`no file field ${String(at)}`);
  Object.defineProperty(input, 'files', { configurable: true, value: [file] });
  await act(async () => {
    input.dispatchEvent(new Event('change', { bubbles: true }));
    await Promise.resolve();
  });
  await flush(250);
}
const SUBMIT = '/me/verification/submit';

afterEach(closePage);

it('the fixtures parse with the contracts', () => {
  for (const state of [verification(), inReview(), returnedLicence(), verified()])
    expect(VerificationState.safeParse(state).error).toBeUndefined();
  expect(DoctorPublicProfile.safeParse(profile()).error).toBeUndefined();
});

describe('the verification', () => {
  it('is only a doctor’s', async () => {
    const bench = await open({}, VERIFY_PAGE, 'owner');
    expect(said()).toContain('التوثيق للأطباء');
    expect(bench.api.calls).not.toContain('GET /api/me/verification');
  });

  it('sends the first request: the papers as they are chosen, then the data', async () => {
    const bench = await open({ verification: verification() });
    await press('ابدأ التوثيق');
    expect(said()).toContain('بقيت 3 أوراق');
    for (const at of [0, 1, 2]) await pick(at, fileOf('pdf', 2000));
    expect(bench.sent.filter((c) => c.endsWith('/commit'))).toHaveLength(3);
    await type(field(document.body, 'الاسم كما في الهوية'), 'سامر عبد الله حداد');
    await chooseOption(document.body, 'الاختصاص', 'طب عام');
    await type(field(document.body, 'رقم الترخيص أو النقابة'), 'AL-20418');
    await press('أرسل للمراجعة');
    expect(bodiesOf(bench.api, SUBMIT)).toMatchObject([
      {
        expectVersion: 0,
        name: 'سامر عبد الله حداد',
        specialty: 'general',
        licenceNumber: 'AL-20418',
        licenceEndsOn: null,
      },
    ]);
    expect(said()).toContain('وصلت أوراقك');
    expect(hasButton(document, 'أرسل للمراجعة')).toBe(false);
  });

  it('says everything missing at once, and sends nothing', async () => {
    const bench = await open({ verification: verification() });
    await press('ابدأ التوثيق');
    await press('أرسل للمراجعة');
    expect(said()).toContain('أكمل ما ينقص ثم أرسل.');
    expect(said()).toContain('اختر الاختصاص.');
    expect(bodiesOf(bench.api, SUBMIT)).toEqual([]);
  });

  it('a file that is no paper is refused in its row', async () => {
    const bench = await open({ verification: verification() });
    await press('ابدأ التوثيق');
    await pick(0, fileOf('other'));
    expect(said()).toContain('ليست صورة ولا');
    expect(bench.sent).toEqual([]);
  });

  it('papers sent on an earlier visit are still there', async () => {
    await open({
      verification: verification({ papers: papers('missing', { identity: { state: 'ready' } }) }),
    });
    expect(hasButton(document, 'ابدأ التوثيق')).toBe(false);
    expect(said()).toContain('بقيت ورقتان');
  });

  it('asks again for the returned paper alone, with what was written about it', async () => {
    const bench = await open({ verification: returnedLicence() });
    expect(said()).toContain('ورقة واحدة تحتاج صورة جديدة.');
    expect(said()).toContain('صوّر الورقة كاملة في ضوء النهار».');
    expect(buttonNamed(document, 'أرسل الورقة').disabled).toBe(true);
    const files = document.querySelectorAll('input[type="file"]').length;
    await pick(files - 1, fileOf('pdf', 300));
    await press('أرسل الورقة');
    // The data goes as it was sent.
    expect(bodiesOf(bench.api, SUBMIT)).toMatchObject([{ ...details(), expectVersion: 2 }]);
    expect(said()).toContain('وصلت أوراقك');
  });

  it('a returned request can correct its data with the paper', async () => {
    const bench = await open({ verification: returnedLicence() });
    expect(document.querySelector('main input:not([type="file"])')).toBeNull();
    await press('عدّل بياناتك');
    await type(field(document.body, 'رقم الترخيص أو النقابة'), 'AL-20481');
    const files = document.querySelectorAll('input[type="file"]').length;
    await pick(files - 1, fileOf('pdf', 300));
    await press('أرسل الورقة');
    expect(bodiesOf(bench.api, SUBMIT)).toMatchObject([
      { ...details(), licenceNumber: 'AL-20481', expectVersion: 2 },
    ]);
  });

  it('a licence that ends soon is renewed with its own paper and date', async () => {
    const soon = inDays(26);
    await open({
      verification: verified({ licenceEndsIn: 26, approved: details({ licenceEndsOn: soon }) }),
    });
    expect(said()).toContain('أرسل الترخيص الجديد. لن تختفي عن المرضى وحدك إن تأخرت.');
    await press('أرسل الترخيص الجديد');
    expect(said()).toContain('بقيت ورقة واحدة');
    expect(field(document.body, 'رقم الترخيص أو النقابة').value).toBe('AL-20418');
  });

  it('a change of name asks for the new identity, and the approved data stays', async () => {
    const bench = await open();
    await press('غيّر بياناتي');
    expect(buttonNamed(document, 'أرسل التغيير للمراجعة').disabled).toBe(true);
    await type(field(document.body, 'الاسم كما في الهوية'), 'سامر عبد الله الحداد');
    expect(said()).toContain('الهوية بالاسم الجديد');
    await pick(0, fileOf('pdf', 300));
    await press('أرسل التغيير للمراجعة');
    expect(bodiesOf(bench.api, SUBMIT)).toHaveLength(1);
    expect(said()).toContain('ما غيّرته قيد المراجعة.');
    expect(said()).toContain('سامر عبد الله حداد');
    expect(hasButton(document, 'غيّر بياناتي')).toBe(false);
  });

  it('a stop shows the reason and asks for nothing', async () => {
    await open({
      verification: verification({
        state: 'stopped',
        approved: null,
        reason: 'أبلغتنا النقابة',
        allowed: [],
      }),
    });
    expect(said()).toContain('السبب: أبلغتنا النقابة');
    expect(document.querySelector('main input')).toBeNull();
  });

  it('an old page keeps what was typed and says so', async () => {
    const bench = await open({
      verification: verification({ papers: papers('ready') }),
    });
    await chooseOption(document.body, 'الاختصاص', 'أسنان');
    await type(field(document.body, 'رقم الترخيص أو النقابة'), 'AL-1');
    bench.verification = { ...bench.verification, version: 7 };
    await press('أرسل للمراجعة');
    expect(field(document.body, 'رقم الترخيص أو النقابة').value).toBe('AL-1');
    await press('أرسل للمراجعة');
    expect(bodiesOf(bench.api, SUBMIT).at(-1)).toMatchObject({ expectVersion: 7 });
    expect(said()).toContain('وصلت أوراقك');
  });
});

describe('what patients see', () => {
  const switchOf = (clinic: string) => {
    const found = [...document.querySelectorAll<HTMLElement>('[role="switch"]')].find((s) =>
      (s.closest('label')?.textContent ?? '').includes(clinic),
    );
    if (!found) throw new Error(`no switch of ${clinic}`);
    return found;
  };

  it('names what is missing in a clinic not agreed to, and links to the verification', async () => {
    await open(
      {
        verification: verification(),
        profile: profile({
          clinics: [
            profileClinic({
              agreed: false,
              page: null,
              listing: listing({ verified: 'not_sent', agreed: null }),
            }),
          ],
        }),
      },
      PROFILE_PAGE,
    );
    expect(said()).toContain('وثّق حسابك أولًا ليراك المرضى.');
    expect(said()).toContain('لم ترسل أوراقك بعد');
    expect(document.querySelector(`main a[href="${VERIFY_PAGE}"]`)).not.toBeNull();
  });

  it('agrees at once, and asks before hiding', async () => {
    const bench = await open(
      {
        profile: profile({
          clinics: [profileClinic(), otherClinic({ listing: listing({ agreed: null }) })],
        }),
      },
      PROFILE_PAGE,
    );
    await click(switchOf('مركز دلال'));
    await flush(80);
    expect(bench.profile.clinics[1]?.agreed).toBe(true);
    const mine = bench.profile.clinics[0]?.name ?? '';
    await click(switchOf(mine));
    await flush(40);
    expect(dialog().textContent).toContain('11 موعدًا');
    expect(bench.profile.clinics[0]?.agreed).toBe(true);
    await press('أخفني', dialog());
    expect(noDialog()).toBe(true);
    expect(bodiesOf(bench.api, `/me/public-profile/clinics/${HERE}`)).toMatchObject([
      { expectVersion: 6, agreed: false },
    ]);
  });

  it('refuses a phone number or a link while it is typed', async () => {
    await open({}, PROFILE_PAGE);
    const bio = field(document.body, 'نبذة يقرؤها المريض');
    await type(bio, 'للحجز اتصل على 0940 000 100');
    expect(said()).toContain('احذف رقم الهاتف.');
    expect(buttonNamed(document, 'احفظ').disabled).toBe(true);
    await type(bio, 'موقعي www.example.com');
    expect(said()).toContain('احذف الرابط أو البريد.');
  });

  it('saves the text, or none', async () => {
    const bench = await open({}, PROFILE_PAGE);
    await type(field(document.body, 'نبذة يقرؤها المريض'), '  ');
    expect(said()).toContain('لا نبذة بعد.');
    await press('احفظ');
    expect(bodiesOf(bench.api, '/me/public-profile/text')).toMatchObject([
      { expectVersion: 5, text: null },
    ]);
    expect(said()).toContain('حُفظ، ويظهر خلال دقيقة');
  });

  it('a clear photo is kept at once; a dark one is asked about first', async () => {
    const bench = await open({}, PROFILE_PAGE);
    photo.next = { blob: new Blob([new Uint8Array([1, 2, 3])]), dark: false, crowded: false };
    await pick(0, fileOf('png'));
    expect(bench.photo).toHaveLength(3);
    photo.next = { blob: new Blob([new Uint8Array([1, 2])]), dark: true, crowded: false };
    await pick(0, fileOf('png'));
    expect(bench.photo).toHaveLength(3);
    expect(said()).toContain('الصورة معتمة.');
    await press('استعملها');
    expect(bench.photo).toHaveLength(2);
    expect(hasButton(document, 'استعملها')).toBe(false);
  });

  it('a photo that does not open is said; the one there is taken away after a question', async () => {
    const bench = await open(
      { profile: profile({ photo: 'data:image/jpeg;base64,/9j/' }) },
      PROFILE_PAGE,
    );
    photo.next = null;
    await pick(0, fileOf('other'));
    expect(said()).toContain('لا تُفتح هذه الصورة.');
    await press('احذفها');
    expect(bench.sent).toEqual([]);
    await press('احذف الصورة', dialog());
    expect(bench.sent).toEqual(['DELETE /me/public-profile/photo']);
    expect(hasButton(document, 'أضف صورة')).toBe(true);
  });

  it('says which clinic hides what', async () => {
    await open(
      {
        profile: profile({
          clinics: [profileClinic({ hiddenByClinic: { photo: true, text: true } })],
        }),
      },
      PROFILE_PAGE,
    );
    expect(said()).toContain('صورتك ونصك من صفحته.');
    // Hidden by every clinic: the patient's view has neither.
    const preview = document.querySelector('[data-testid="profile-preview"]');
    expect(preview?.textContent).toContain('لا نبذة بعد.');
  });

  it('says when it will be seen only where a clinic shows the doctor', async () => {
    const clinics = [profileClinic({ page: null, listing: listing({ agreed: null }) })];
    await open({ profile: profile({ clinics }) }, PROFILE_PAGE);
    await type(field(document.body, 'نبذة يقرؤها المريض'), 'أستقبل الأطفال والكبار.');
    await press('احفظ');
    expect(said()).toContain('حُفظ');
    expect(said()).not.toContain('ويظهر خلال دقيقة');
  });

  it('a refused photo is said, and the page’s old one stays', async () => {
    const bench = await open({ before: () => errorAnswer(400, 'validation_failed') }, PROFILE_PAGE);
    photo.next = { blob: new Blob([new Uint8Array([1])]), dark: false, crowded: false };
    await pick(0, fileOf('png'));
    expect(said()).toContain('لا تُفتح هذه الصورة.');
    expect(bench.photo).toBeNull();
  });
});
