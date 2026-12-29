// The clinic of the booking journeys (slice A-11a-05), built through the real API and the doctors' own
// screens: the A-05 world's queue doctor and one who gives times, both verified and agreeing to
// appear, the branch's address and phone, the published page, online booking on for both, and the
// platform's number linked. Synthetic names and phones only (@shifa/testing).
import { expect, type Page } from '@playwright/test';
import type {
  Branch,
  BranchList,
  DoctorPublicProfile,
  OnlineRule,
  OnlineRuleList,
  PlatformMessaging,
  PublicPage,
  VerificationQueue,
  VerificationReview,
} from '@shifa/contracts';
import { expectCall } from '../support/page.ts';
import { drawPicture, writePdf } from '../support/papers.ts';
import { PLATFORM, scans } from '../support/phone.ts';
import { urls } from '../support/run.ts';
import type { A04Member } from './seed-a04.ts';
import { addMember } from './seed-a05.ts';

/** The number in the platform's hands: synthetic. */
const PLATFORM_NUMBER = '+963930009418';
export const CLINIC_PHONE = '0930 012 355';

/** As the verification's form names them. */
const SPECIALTY = { general: 'طب عام', dental: 'أسنان' } as const;

export const bare = (name: string) => name.replace(/^د\.\s*/, '');

/** A doctor whose shift gives a time every quarter of an hour, all day. */
export async function addSlotDoctor(owner: Page, branchId: string): Promise<A04Member> {
  const doctor = await addMember(owner, 'doctor', null);
  await expectCall(owner, 200, 'PUT', `/scheduling/schedules/${doctor.id}`, {
    branchId,
    stepMinutes: 15,
    overbookLimit: 0,
    effectiveUntil: null,
    expectedUpdatedAt: null,
    shifts: [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({
      weekday,
      start: '00:00',
      end: '24:00',
      mode: 'slot',
      capacity: null,
    })),
  });
  return doctor;
}

/** The three papers from the doctor's screen, the platform's yes, and the doctor's own. */
export async function showDoctor(
  doctor: Page,
  admin: Page,
  member: A04Member,
  specialty: 'general' | 'dental' = 'general',
): Promise<void> {
  const name = bare(member.name);
  const paper = (label: string) => doctor.locator(`input[type="file"][aria-label="${label}"]`);
  await doctor.goto(`${urls().clinic}/account/verification`);
  await doctor.getByRole('button', { name: 'ابدأ التوثيق' }).click();
  await doctor.getByLabel('الاسم كما في الهوية').fill(name);
  await doctor.getByRole('combobox', { name: 'الاختصاص' }).click();
  await doctor.getByRole('option', { name: SPECIALTY[specialty] }).click();
  await doctor.getByLabel('رقم الترخيص أو النقابة').fill('AL-20555');
  await paper('الهوية').setInputFiles(await drawPicture(doctor, 'identity.jpg', '#6d7f8a'));
  await paper('شهادة الطب').setInputFiles(writePdf('degree.pdf', 1));
  await paper('ترخيص المزاولة').setInputFiles(await drawPicture(doctor, 'licence.jpg', '#4b4038'));
  await expect(doctor.getByText(/^صورة ·/)).toHaveCount(2, { timeout: 30_000 });
  await expect(doctor.getByText(/PDF.* ·/)).toBeVisible({ timeout: 30_000 });
  await doctor.getByRole('button', { name: 'أرسل للمراجعة' }).click();
  await expect(doctor.getByTestId('verification-head')).toContainText('قيد المراجعة');

  const waiting = await expectCall<VerificationQueue>(
    admin,
    200,
    'GET',
    '/platform/verifications?list=waiting',
  );
  const found = waiting.items.find((item) => item.name === name);
  if (!found) throw new Error('the doctor’s request is not in the queue');
  const path = `/platform/verifications/${found.id}`;
  const review = await expectCall<VerificationReview>(admin, 200, 'GET', path);
  await expectCall(admin, 200, 'POST', `${path}/approve`, {
    commandId: crypto.randomUUID(),
    expectVersion: review.version,
    specialty,
  });

  const mine = await expectCall<DoctorPublicProfile>(doctor, 200, 'GET', '/me/public-profile');
  const clinic = mine.clinics[0];
  if (!clinic) throw new Error('the doctor has no clinic');
  await expectCall(doctor, 200, 'PUT', `/me/public-profile/clinics/${clinic.clinicId}`, {
    commandId: crypto.randomUUID(),
    expectVersion: mine.version,
    agreed: true,
  });
}

/** The branch as patients read it, then the page at its address. */
export async function publish(owner: Page, address: string): Promise<void> {
  const { active } = await expectCall<BranchList>(owner, 200, 'GET', '/branches');
  const branch = active[0];
  if (!branch) throw new Error('the clinic has no branch');
  await expectCall<Branch>(owner, 200, 'PATCH', `/branches/${branch.id}`, {
    address: 'حلب، الفرقان، بناء 7',
    landmark: 'قرب الحديقة',
    publicPhone: CLINIC_PHONE,
  });
  const page = await expectCall<PublicPage>(owner, 200, 'GET', '/public-page');
  await expectCall(owner, 200, 'POST', '/public-page/publish', {
    commandId: crypto.randomUUID(),
    expectVersion: page.version,
    address,
  });
}

/** Online booking of one doctor in one branch: on, for one type, with or without approval. */
export async function openOnline(
  owner: Page,
  branchId: string,
  memberId: string,
  typeId: string,
  approval: boolean,
): Promise<void> {
  const { items } = await expectCall<OnlineRuleList>(
    owner,
    200,
    'GET',
    `/booking/online-rules?branchId=${branchId}`,
  );
  const rule = items.find((item) => item.doctor.memberId === memberId);
  if (!rule) throw new Error('the doctor has no online rule');
  await expectCall<OnlineRule>(owner, 200, 'PUT', `/booking/online-rules/${rule.scheduleId}`, {
    commandId: crypto.randomUUID(),
    expectVersion: rule.version,
    on: true,
    typeIds: [typeId],
    daysAhead: 14,
    noticeHours: 1,
    maxPerShift: null,
    deadlineHours: 0,
    approval,
  });
}

/** Another spec may have linked it before: the number is the platform's, not a clinic's. */
export async function linkPlatform(admin: Page): Promise<void> {
  const read = () => expectCall<PlatformMessaging>(admin, 200, 'GET', '/platform/messaging');
  if ((await read()).number.state === 'linked') return;
  await expectCall(admin, 200, 'POST', '/platform/messaging/link', {
    commandId: crypto.randomUUID(),
  });
  await expect(async () => {
    await scans(PLATFORM, PLATFORM_NUMBER);
  }).toPass({ timeout: 30_000 });
  await expect.poll(async () => (await read()).number.state, { timeout: 30_000 }).toBe('linked');
}
