// Fixtures of the messages' screens (slice A-09-05; drawings `A09WhatsApp`, `A09Poster`, `A09Events`,
// `A09Forgot`, `A09Account`, `A09Chooser`, `A09ClinicMessaging`, `A09Platform`): a clinic's WhatsApp in
// each state, its events and wordings, a proof of a phone, and admin web's two reads. Typed from the
// generated client and parsed with the contracts by a09-contract.test.ts. Synthetic only.
import type { Schemas } from '@shifa/api-client-ts';
import {
  EVENT_PLACEHOLDERS,
  MESSAGE_RULES,
  type MessageEvent,
  type MessagePlaceholderKey,
  ORIGINAL_WORDINGS,
  PASSWORD_PHRASE,
  type SessionView,
} from '@shifa/contracts';
import { createRandom, generatePhone } from '@shifa/testing';
import { vi } from 'vitest';
import { type A05dRole, a05dApi, a05dSession } from './a05d-support.ts';
import { type FakeApi, json } from './support.ts';

export type State = Schemas['WhatsAppState'];
export type Trial = Schemas['WhatsAppTest'];
export type Events = Schemas['MessagingEvents'];
export type Wordings = Schemas['MessageWordings'];
export type Proof = Schemas['PhoneProof'];
export type Clinic = Schemas['ClinicMessaging'];
export type Platform = Schemas['PlatformMessaging'];

const random = createRandom(2026_12_24);
export const CLINIC_PHONE = generatePhone(random, 'SY');
export const MY_PHONE = generatePhone(random, 'SY');
export const PLATFORM_PHONE = generatePhone(random, 'SY');
export const CLINIC_NAME = 'عيادة تجريبية';
export const MASKED = '+963 ••• ••• 418';
export const ID = (n: number) => `0b6f4c1e-4a43-4f0e-9f61-3c3b1f6f09${String(n).padStart(2, '0')}`;

export const WHATSAPP = '/api/messaging/whatsapp';
export const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();
export const ahead = (minutes: number) => ago(-minutes);

/** What each state lets an owner do, as the server says it. */
export const ALLOWED: Record<State['state'], State['allowed']> = {
  not_included: [],
  not_linked: ['link'],
  scanning: [],
  linking: [],
  linked: ['unlink', 'link_other', 'test'],
  unlinked_by_phone: ['link', 'unlink'],
  paused: ['unlink', 'link_other'],
  awaiting_resume: ['unlink', 'link_other', 'resume'],
  gateway_down: ['unlink'],
  stopped_by_platform: [],
};

export function whatsapp(state: State['state'] = 'linked', extra: Partial<State> = {}): State {
  const never = ['not_included', 'not_linked', 'scanning', 'linking'].includes(state);
  return {
    state,
    phoneMasked: never ? null : MASKED,
    linkedAt: never ? null : '2026-12-20T08:00:00.000Z',
    linkedBy: never ? null : 'لينا الحلبي',
    lastSeenAt: never ? null : ago(1),
    unseenDays: null,
    sentToday: never ? 0 : 38,
    roomThisHour: never ? 0 : 22,
    waiting: never ? 0 : 6,
    pausedUntil: state === 'paused' ? ahead(600) : null,
    cause: null,
    optIns: { count: never ? 0 : 214, ofActivePatients: 1310, lastWeek: never ? 0 : 31 },
    version: 7,
    allowed: ALLOWED[state],
    ...extra,
  };
}

export const RISK: Schemas['WhatsAppRisk'] = {
  version: 3,
  points: ['may_be_banned', 'dedicated_number', 'keep_online', 'no_personal_use'],
};

/** Stands for a linking QR's text; nothing real. */
export const QR_VALUE = 'synthetic-linking-code';
export const qr = (extra: Partial<Schemas['WhatsAppQr']> = {}): Schemas['WhatsAppQr'] => ({
  value: QR_VALUE,
  renewsAt: ahead(1),
  ...extra,
});

export const trial = (state: Trial['state'] = 'waiting_opt_in'): Trial => ({
  id: ID(1),
  state,
  phone: CLINIC_PHONE,
  keyword: 'اشتراك',
  phoneMasked: MASKED,
  text: 'هذه رسالة تجربة من عيادة تجريبية.',
});

export const POSTER: Schemas['OptInPoster'] = {
  link: `https://wa.me/${CLINIC_PHONE.slice(1)}?text=${encodeURIComponent('اشتراك')}`,
  phone: CLINIC_PHONE,
  keyword: 'اشتراك',
  clinicName: CLINIC_NAME,
};

const EVENT_ORDER = [
  'booked',
  'moved',
  'cancelled',
  'reminder',
  'reminder_soon',
  'delay',
  'delay_cleared',
  'follow_up',
  'installment',
] as const satisfies readonly MessageEvent[];

export function events(extra: Partial<Events> = {}, waiting = 4): Events {
  return {
    items: EVENT_ORDER.map((event) => ({
      event,
      on: event !== 'reminder_soon',
      lockedOn: event === 'moved' || event === 'cancelled',
      wordings: ORIGINAL_WORDINGS[event].length,
      waiting: event === 'reminder' ? waiting : 0,
    })),
    quiet: { from: MESSAGE_RULES.quietFrom, to: MESSAGE_RULES.quietTo },
    whatsapp: 'linked',
    version: 5,
    ...extra,
  };
}

const SAMPLE: readonly [MessagePlaceholderKey, string][] = [
  ['name', 'ريم'],
  ['day', 'الأحد 27/12'],
  ['time', '10:15'],
  ['doctor', 'د. سامر'],
  ['clinic', CLINIC_NAME],
  ['branch', 'فرع الشهباء'],
  ['branch_phone', '021 000 0000'],
];
export const ORIGINAL = [...ORIGINAL_WORDINGS.reminder];

export function wordings(extra: Partial<Wordings> = {}): Wordings {
  const need = EVENT_PLACEHOLDERS.reminder;
  return {
    event: 'reminder',
    items: ORIGINAL,
    placeholders: Object.entries(need).map(([key, how]) => ({
      key: key as MessagePlaceholderKey,
      required: how === 'required',
    })),
    original: ORIGINAL,
    sample: SAMPLE.map(([key, value]) => ({ key, value })),
    maxLength: MESSAGE_RULES.textMax,
    version: 0,
    ...extra,
  };
}

/** Stands for a proof's code; nothing real. */
export const CODE = 'K7M4PX';
export const proof = (extra: Partial<Proof> = {}): Proof => ({
  id: ID(2),
  code: CODE,
  phrase: PASSWORD_PHRASE,
  platformPhone: PLATFORM_PHONE,
  expiresAt: ahead(10),
  state: 'waiting',
  ...extra,
});

export function clinicMessaging(extra: Partial<Clinic> = {}): Clinic {
  return {
    state: 'linked',
    since: '2026-12-20T08:00:00.000Z',
    lastSeenAt: ago(1),
    pausedUntil: null,
    warnings30d: 1,
    hiddenNumbers: 3,
    optIns: 214,
    days: Array.from({ length: 30 }, (_, i) => ({
      date: new Date(Date.UTC(2026, 10, 25 + i)).toISOString().slice(0, 10),
      sent: i,
      failed: i % 10 === 0 ? 1 : 0,
    })),
    stopped: false,
    stopReason: null,
    stoppedAt: null,
    version: 4,
    ...extra,
  };
}

export function platform(
  number: Partial<Platform['number']> = {},
  extra: Partial<Platform> = {},
): Platform {
  return {
    number: {
      state: 'linked',
      phoneMasked: MASKED,
      lastSeenAt: ago(1),
      today: { verified: 12, incomplete: 3, hidden: 1 },
      ...number,
    },
    clinics: { linked: 9, sentToday: 310, failedToday: 4 },
    attention: [
      { clinicId: ID(21), name: 'عيادة تجريبية أولى', state: 'paused', since: ago(200) },
      { clinicId: ID(22), name: 'عيادة تجريبية ثانية', state: 'unseen', since: ago(17_000) },
    ],
    stoppedAll: { stopped: false, reason: null, at: null },
    waiting: 17,
    ...extra,
  };
}

/** Someone of the clinic with these messaging permissions beside their role's own. */
export function a09Api(role: A05dRole = 'owner', permissions: string[] = []): FakeApi {
  const api = a05dApi(role);
  const session: SessionView = a05dSession(role);
  api.session = {
    ...session,
    permissions: [...session.permissions, ...permissions] as SessionView['permissions'],
  };
  api.answers[WHATSAPP] = () => json(200, whatsapp());
  api.answers[`${WHATSAPP}/risk`] = () => json(200, RISK);
  api.answers[`${WHATSAPP}/qr`] = () => json(200, qr());
  api.answers['/api/messaging/opt-in'] = () => json(200, POSTER);
  api.answers['/api/messaging/events'] = () => json(200, events());
  api.answers['/api/messaging/events/reminder/wordings'] = () => json(200, wordings());
  return api;
}

/** Everything a page wrote where it stays after the tab: this browser's storage and the address. */
export const traces = () =>
  [
    ...[localStorage, sessionStorage].flatMap((kept) =>
      Array.from({ length: kept.length }, (_, i) => kept.getItem(kept.key(i) ?? '') ?? ''),
    ),
    globalThis.location.href,
  ].join('\n');

/** Runs waits of a second and more a hundred times faster, for a page that asks again by itself. */
export function hurry(): void {
  const { setTimeout: wait, setInterval: every } = globalThis;
  const sooner = (ms = 0) => (ms >= 1000 ? ms / 100 : ms);
  vi.stubGlobal('setTimeout', (run: () => void, ms?: number) => wait(run, sooner(ms)));
  vi.stubGlobal('setInterval', (run: () => void, ms?: number) => every(run, sooner(ms)));
}

/** A phone's screen, or its finger. */
export function onPhone(): void {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('max-width') || query.includes('coarse'),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
}
