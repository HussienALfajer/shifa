// «تطبيق المريض» in the clinic's settings (slice A-11b-06; `A11bAppSettings`; spec A-11b criteria 21, 24,
// 56): saved whole over the version read, a colleague's version shown in place of what was chosen, a
// lost answer sent again as the same command, no check-in where no screen can show the code.

import type { Schemas } from '@shifa/api-client-ts';
import { PatientAppSettings, SavePatientAppRequest } from '@shifa/contracts';
import { afterEach, describe, expect, it } from 'vitest';
import { must } from './a03-support.ts';
import { radioNamed } from './a04-book-support.tsx';
import { AID } from './a04-support.ts';
import { a05dApi, bodiesOf, buttonNamed, closePage, one, openPage } from './a05d-support.ts';
import { click, flush } from './render.tsx';
import { errorAnswer, type FakeApi, json } from './support.ts';

type Settings = Schemas['PatientAppSettings'];
type Save = Schemas['SavePatientAppRequest'];
const PAGE = '/settings/patient-app';
const API = `/api${PAGE}`;

const settings = (extra: Partial<Settings> = {}): Settings => ({
  kinds: { prescription: true, sickLeave: true, medicalReport: true, referral: true },
  nearDefault: 3,
  selfCheckIn: false,
  appSince: '2026-10-12',
  branches: [],
  version: 0,
  ...extra,
});

async function openSettings(read = settings(), prepare: (api: FakeApi) => void = () => undefined) {
  const api = a05dApi('owner');
  if (api.session === null) throw new Error('signed out');
  api.session = {
    ...api.session,
    permissions: [...api.session.permissions, 'clinic.settings.manage'],
  };
  const held = { read };
  api.answers[API] = (body) => {
    if (body === undefined) return json(200, held.read);
    const { commandId, expectVersion, ...values } = SavePatientAppRequest.parse(body);
    expect(commandId).toMatch(/^[0-9a-f-]{36}$/);
    if (expectVersion !== held.read.version) return errorAnswer(409, 'stale');
    held.read = { ...held.read, ...values, version: expectVersion + 1 };
    return json(200, held.read);
  };
  prepare(api);
  await openPage(api, PAGE);
  return { api, held };
}
const page = () => one('main');
const toggle = (name: string) =>
  must(
    [...document.querySelectorAll<HTMLElement>('[role="switch"]')].find((s) =>
      s.closest('label')?.textContent.includes(name),
    ),
    name,
  );
const save = () => buttonNamed(document, 'احفظ');
const saves = (api: FakeApi) => bodiesOf(api, PAGE) as Save[];

afterEach(closePage);

it('the answer the tests use is the contract’s', () => {
  expect(() =>
    PatientAppSettings.parse(settings({ branches: [{ id: AID(1), name: 'أ' }] })),
  ).not.toThrow();
});

describe('the settings', () => {
  it('saves a kind switched off, the distance and the arrival together', async () => {
    const { api } = await openSettings();
    expect(page().textContent).toContain('12/10/2026');
    expect(save().disabled).toBe(true);
    await click(toggle('الوصفات'));
    expect(page().textContent).toContain('لا تظهر بنفسها حين تصدر');
    await click(radioNamed(document.body, '5 مرضى'));
    await click(toggle('يسجّل المريض وصوله بنفسه'));
    await click(save());
    await flush(50);
    expect(saves(api)).toMatchObject([
      { kinds: { prescription: false, referral: true }, nearDefault: 5, selfCheckIn: true },
    ]);
    expect(page().textContent).toContain('حُفظت.');
    expect(save().disabled).toBe(true);
  });

  it('a colleague’s newer version takes the place of what was chosen, and says so', async () => {
    const { held } = await openSettings();
    held.read = settings({ version: 4, nearDefault: 10 });
    await click(toggle('الإحالات'));
    await click(save());
    await flush(80);
    expect(page().textContent).toContain('غيّر زميلك هذه الصفحة');
    expect(toggle('الإحالات').getAttribute('aria-checked')).toBe('true');
    expect(radioNamed(document.body, '10 مرضى').getAttribute('aria-checked')).toBe('true');
  });

  it('a lost answer keeps what was chosen, and the next press is the same command', async () => {
    const { api } = await openSettings();
    const answer = must(api.answers[API], 'answer');
    api.answers[API] = () => {
      throw new TypeError('offline');
    };
    await click(toggle('الإحالات'));
    await click(save());
    await flush(50);
    expect(page().textContent).toContain('ما اخترته باقٍ');
    api.answers[API] = answer;
    await click(save());
    await flush(50);
    const [first, second] = saves(api);
    expect(second?.commandId).toBe(first?.commandId);
    expect(page().textContent).toContain('حُفظت.');
  });

  it('where no branch has a screen the arrival cannot begin, and the way there is shown', async () => {
    const branches = [{ id: AID(1), name: 'فرع الشهباء' }];
    await openSettings(settings({ branches }), (api) => {
      const limits = [{ key: 'limits.branches', limit: 2, used: 1 }];
      api.answers['/api/clinic/capabilities'] = () => json(200, { features: [], limits });
    });
    expect(page().textContent).toContain('لا شاشة انتظار في: فرع الشهباء.');
    const arrival = toggle('يسجّل المريض وصوله بنفسه');
    expect(arrival.hasAttribute('disabled') || arrival.ariaDisabled === 'true').toBe(true);
    const link = [...document.querySelectorAll('a')].find((a) => a.textContent === 'افتح الشاشات');
    expect(link?.getAttribute('href')).toBe('/settings/screens');
  });

  it('is the owner’s: anyone else is told whose it is, and nothing is read', async () => {
    const api = a05dApi('doctor');
    await openPage(api, PAGE);
    expect(page().textContent).toContain('الصفحة لمالك العيادة');
    expect(saves(api)).toEqual([]);
  });
});
