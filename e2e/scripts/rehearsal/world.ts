// The rehearsal's clinics: seeded through the API like the journeys' (synthetic people only), each
// with a doctor's queue today, then many device sessions copied from the owner's and the
// receptionist's. A sign-in per device would spend the run on password hashing.
import { createHmac } from 'node:crypto';
import type { Page } from '@playwright/test';
import type { TotpEnrolStart } from '@shifa/contracts';
import type pg from 'pg';
import { type Answer, consumeSetupLink, expectCall, type Method } from '../../support/page.ts';
import { nextCode } from '../../support/totp.ts';
import { seed } from '../seed.ts';
import { bookToday, seedA05World } from '../seed-a05.ts';

const COOKIE = '__Host-shifa.sid';
const PASSWORD = 'جملة-سرية-للتجربة-المصغرة';
/** The first seeded clinic no journey-only step has a say in. */
const FIRST_CLINIC = 5;
/** Booked today in each clinic, besides the four of the seed. */
const BOOKED = 16;

export interface Device {
  cookie: string;
  branchId: string;
  chartId: string;
}

interface Call {
  method: Method;
  path: string;
  body?: unknown;
}

/** The part of a browser page the seed uses: calls to the API with a cookie of its own. */
class ApiPage {
  cookie = '';
  readonly #base: string;
  constructor(base: string) {
    this.#base = base;
  }

  async evaluate(_fn: unknown, call?: Call): Promise<Answer | undefined> {
    if (typeof call?.path !== 'string') return undefined;
    const res = await fetch(this.#base + call.path, {
      method: call.method,
      headers: {
        ...(this.cookie ? { cookie: this.cookie } : {}),
        ...(call.body === undefined ? {} : { 'content-type': 'application/json' }),
      },
      ...(call.body === undefined ? {} : { body: JSON.stringify(call.body) }),
    });
    for (const line of res.headers.getSetCookie()) {
      if (line.startsWith(`${COOKIE}=`)) this.cookie = line.split(';')[0] ?? '';
    }
    const text = await res.text();
    return { status: res.status, body: text ? (JSON.parse(text) as unknown) : null };
  }
}

async function signedIn(
  base: string,
  token: string,
  label: string,
): Promise<{ api: ApiPage; page: Page }> {
  const api = new ApiPage(base);
  const page = api as unknown as Page;
  await consumeSetupLink(page, token, PASSWORD);
  const enrolment = await expectCall<TotpEnrolStart>(page, 200, 'POST', '/auth/mfa/enrol/start');
  const code = await nextCode(enrolment.manualKey);
  await expectCall(page, 200, 'POST', '/auth/mfa/enrol/confirm', { code });
  await expectCall(page, 201, 'POST', '/devices', { label });
  return { api, page };
}

const tokenOfLink = (link: string) => new URL(link).hash.slice(1);

export async function buildWorld(options: {
  base: string;
  urls: Parameters<typeof seed>[0];
  superuser: pg.Pool;
  authSecret: string;
  clinics: number;
  devicesPerClinic: number;
}): Promise<Device[]> {
  const { base, superuser, authSecret } = options;
  const seeded = await seed(options.urls);
  const devices: Device[] = [];
  const chosen = seeded.clinics.slice(FIRST_CLINIC, FIRST_CLINIC + options.clinics);
  if (chosen.length < options.clinics) throw new Error('the seed holds too few clinics');
  const build = async (clinic: (typeof chosen)[number], n: number) => {
    const owner = await signedIn(base, clinic.owner.token, 'مكتب المالك');
    const world = await seedA05World(
      owner.page,
      async (member) => {
        const page = new ApiPage(base) as unknown as Page;
        await consumeSetupLink(page, tokenOfLink(member.link), PASSWORD);
      },
      7_000_000 + n * 1000,
    );
    for (let booked = 0, tries = 0; booked < BOOKED && tries < 3 * BOOKED; tries += 1) {
      // The generator's names repeat, and the API refuses a possible duplicate: try the next.
      const card = await bookToday(owner.page, world).catch((err: unknown) => {
        if (err instanceof Error && err.message.includes('possible_duplicate')) return undefined;
        throw err;
      });
      if (card) booked += 1;
    }
    const desk = await signedIn(base, tokenOfLink(world.receptionist.link), 'الاستقبال');
    const chartId = world.charts[0]?.id;
    if (!chartId) throw new Error('the clinic has no chart');
    for (const { cookie } of [owner.api, desk.api]) {
      const signed = decodeURIComponent(cookie.slice(COOKIE.length + 1));
      const { rows } = await superuser.query<{ token: string }>(
        `insert into session (id, expires_at, token, created_at, updated_at, user_id,
           active_tenant_id, active_branch_id, last_active_at, mfa_verified_at)
         select gen_random_uuid(), expires_at, 'rehearsal-' || gen_random_uuid(), created_at,
           updated_at, user_id, active_tenant_id, active_branch_id, last_active_at, mfa_verified_at
         from session, generate_series(1, $2::int) where token = $1 returning token`,
        [signed.slice(0, signed.lastIndexOf('.')), options.devicesPerClinic / 2],
      );
      for (const { token } of rows) {
        const mac = createHmac('sha256', authSecret).update(token).digest('base64');
        devices.push({
          cookie: `${COOKIE}=${encodeURIComponent(`${token}.${mac}`)}`,
          branchId: world.branchId,
          chartId,
        });
      }
    }
  };
  await Promise.all(chosen.map(build));
  await superuser.query('vacuum analyze');
  return devices;
}
