// The way through a booking the tests of its states share (slice A-11a-05).
import type { MyTurn } from '@shifa/contracts';
import type { Page } from 'playwright';
import { reads } from './browse.ts';
import { NAMES } from './fake-api.ts';
import { at, CHILD, HOLDER, sessionOf, TYPES, type World } from './fake-patient.ts';

export const DOCTOR = `د. ${NAMES[1]}`;
export const TYPE = TYPES[0]?.id ?? '';
export const CHOSEN = `/dr-2/book?branch=b-1&type=${TYPE}&at=${encodeURIComponent(at(1, '09:30'))}`;
export const press = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: typeof name === 'string' }).click();
export const asked = (world: World, line: string) => world.asked.filter((a) => a.line === line);
export const known = (world: World) => {
  world.persons = [HOLDER, CHILD];
  world.session = sessionOf(world);
};

/** The day of an appointment as nobody has arrived yet. */
export const turnOf = (more: Partial<MyTurn> = {}): MyTurn => ({
  state: 'before_arrival',
  now: null,
  yours: 31,
  ahead: null,
  aheadEstimated: false,
  startsAt: at(0, '23:50'),
  expectedAt: at(0, '23:55'),
  delayMinutes: null,
  room: 'العيادة 2',
  shiftStartsAt: at(0, '09:00'),
  delayReason: null,
  arrival: null,
  calls: [],
  leaveAt: null,
  alerts: { near: null, travelMinutes: null },
  allowed: [],
  updatedAt: new Date().toISOString(),
  ...more,
});

export async function fillMe(page: Page) {
  await press(page, 'لي');
  await page.getByLabel('الاسم الأول').fill(HOLDER.name.given);
  await page.getByLabel('اسم الأب').fill(HOLDER.name.father ?? '');
  await page.getByLabel('الكنية').fill(HOLDER.name.family);
  await page.getByRole('radio', { name: 'ذكر' }).click();
  await page.getByLabel('العمر بالسنوات').fill('42');
}
export async function toPhone(page: Page) {
  await press(page, 'متابعة');
  await reads(page, 'لمن الموعد؟');
  await fillMe(page);
  await press(page, 'متابعة');
  await reads(page, 'رقم هاتفك');
}
export async function toCode(page: Page) {
  await toPhone(page);
  await page.getByLabel('رقم الهاتف الذي عليه واتساب').fill('0930 000 123');
  await page.getByRole('checkbox', { name: 'أوافق على سياسة الخصوصية' }).click();
  await press(page, 'متابعة');
  await reads(page, 'أثبت رقم هاتفك');
}
export async function toReview(page: Page) {
  await press(page, 'متابعة');
  await reads(page, 'لمن الموعد؟');
  await press(page, new RegExp(HOLDER.name.given));
  await press(page, 'متابعة');
  await reads(page, 'راجع ثم أكّد');
}
