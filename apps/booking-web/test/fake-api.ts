// The API's public answers for the site's own test (slice A-11a-03): one address per state of the
// approved drawings, synthetic names only, times counted from now. It also stands behind the site
// by hand: `node test/fake-api.ts 3000`.
import { createServer, type IncomingMessage, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import type {
  NextFree,
  PublicBranch,
  PublicClinic,
  PublicDoctor,
  PublicDoctorPage,
} from '@shifa/contracts';
import { createRandom, generatePersonName, generatePhone } from '@shifa/testing';
import {
  answerPatient,
  at,
  dateOf,
  newWorld,
  type PlaceOf,
  TYPES,
  type World,
  ZONE,
} from './fake-patient.ts';
import { freeTime } from './fake-times.ts';

const random = createRandom(1103);
const person = (sex: 'male' | 'female') => {
  const n = generatePersonName(random, { sex, adult: true, region: 'aleppo' });
  return `${n.given} ${n.family}`;
};
export const NAMES = [person('male'), person('male'), person('female')] as const;
export const PHONE = generatePhone(random, 'SY');
export const CLINIC = 'مجمع الياسمين الطبي';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const week = (...open: [number, string, string][]): PublicBranch['hours'] =>
  [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({
    weekday,
    ranges: open.filter((o) => o[0] === weekday).map(([, start, end]) => ({ start, end })),
  }));
const days = (list: number[], start: string, end: string) =>
  list.map((d): [number, string, string] => [d, start, end]);

const shahba: PublicBranch = {
  slug: 'b-1',
  name: 'فرع الشهباء',
  address: 'حلب، الشهباء، شارع النيل، بناء الياسمين، الطابق 2',
  landmark: 'قرب صيدلية النيل',
  phone: PHONE,
  pin: { lat: 36.2201, lng: 37.1211 },
  hours: week(
    ...days([0, 1, 2, 3, 4], '09:00', '13:00'),
    ...days([0, 1, 2, 3, 4], '17:00', '20:00'),
    ...days([5], '09:00', '13:00'),
  ),
  openNow: { until: at(0, '23:00') },
  timeZone: ZONE,
  city: 'حلب',
};
const jamiliya: PublicBranch = {
  ...shahba,
  slug: 'b-2',
  name: 'فرع الجميلية',
  address: 'حلب، الجميلية، شارع إسكندرون، بناء 14',
  landmark: 'مقابل الحديقة',
  pin: null,
  hours: week(...days([1, 3], '16:00', '20:00')),
  openNow: null,
};

const SLOT: NextFree = { kind: 'slot', startsAt: at(1, '09:15') };
const LATER: NextFree = { kind: 'slot', startsAt: at(3, '11:30') };
const QUEUE: NextFree = {
  kind: 'queue',
  date: dateOf(new Date()),
  shiftId: '09:00',
  now: 12,
  nextNumber: 31,
  expectedAt: at(0, '11:50'),
  openUntil: at(0, '13:00'),
};

const doctor = (n: 0 | 1 | 2, more: Partial<PublicDoctor>): PublicDoctor => ({
  slug: `dr-${String(n + 1)}`,
  name: NAMES[n],
  title: 'د.',
  specialty: (['orthopedics', 'general', 'dental'] as const)[n],
  verified: true,
  photoUrl: null,
  text: 'يستقبل البالغين والأطفال، ويتابع الأمراض المزمنة.',
  branches: [{ slug: 'b-1', next: SLOT }],
  online: 'on',
  fee: { kind: 'service', name: 'المعاينة', amount: '15000000', currency: 'SYP' },
  ...more,
});
const DOCTORS = [
  doctor(0, { branches: [{ slug: 'b-1', next: QUEUE }], fee: { kind: 'at_clinic' } }),
  doctor(1, {}),
  doctor(2, {
    branches: [
      { slug: 'b-1', next: LATER },
      { slug: 'b-2', next: { kind: 'slot', startsAt: at(4, '16:00') } },
    ],
    fee: { kind: 'service', name: 'المعاينة', amount: '1500', currency: 'USD' },
  }),
];

const clinic = (address: string, more: Partial<PublicClinic> = {}): PublicClinic => ({
  state: 'published',
  address,
  name: CLINIC,
  phone: PHONE,
  branches: [shahba, jamiliya],
  doctors: DOCTORS,
  updatedAt: new Date().toISOString(),
  ...more,
});
const quiet = (d: PublicDoctor, online: PublicDoctor['online']): PublicDoctor => ({
  ...d,
  online,
  verified: online !== 'halted',
  branches: d.branches.map((b) => ({ ...b, next: null })),
});

const CLINICS: Record<string, PublicClinic> = {
  yasmin: clinic('yasmin'),
  slow: clinic('slow', { doctors: DOCTORS.map((d) => quiet(d, 'on')) }),
  phone: clinic('phone', { doctors: DOCTORS.map((d) => quiet(d, 'off')) }),
  halted: clinic('halted', { doctors: DOCTORS.map((d) => quiet(d, 'halted')) }),
  single: clinic('single', { branches: [shahba], doctors: DOCTORS.slice(1, 2) }),
  full: clinic('full'),
  none: clinic('none'),
  // The evening before a day off: its next numbers are of the day after tomorrow.
  evening: clinic('evening', {
    branches: [shahba],
    doctors: [
      doctor(0, {
        branches: [
          {
            slug: 'b-1',
            next: {
              kind: 'queue',
              date: dateOf(new Date(Date.now() + 2 * DAY)),
              startsAt: at(2, '09:00'),
              shiftId: '09:00',
              now: null,
              nextNumber: 1,
              expectedAt: at(2, '09:00'),
              openUntil: at(2, '14:00'),
            },
          },
        ],
      }),
      doctor(1, {}),
    ],
  }),
  // Its second branch books by phone.
  mixed: clinic('mixed', {
    doctors: [
      doctor(1, {
        branches: [
          { slug: 'b-1', next: SLOT },
          { slug: 'b-2', next: null },
        ],
      }),
      doctor(2, { branches: [{ slug: 'b-2', next: LATER }] }),
    ],
  }),
  allday: clinic('allday', {
    branches: [
      {
        ...shahba,
        hours: week(...days([0, 1, 2, 3, 4, 5, 6], '00:00', '24:00')),
        openNow: { until: at(1, '00:00') },
      },
    ],
  }),
  stopped: { state: 'stopped', address: 'stopped', name: CLINIC, phone: PHONE },
};
const MOVED: Record<string, string> = { old: 'yasmin', 'old-stopped': 'stopped' };

function doctorPage(address: string, slug: string, branch: string | null): PublicDoctorPage | null {
  const home = CLINICS[address];
  const found = home?.doctors?.find((d) => d.slug === slug);
  if (!home || !found) return null;
  const all = (home.branches ?? []).filter((b) => found.branches.some((d) => d.slug === b.slug));
  const here = all.length === 1 ? all[0] : all.find((b) => b.slug === branch);
  const own = found.branches.find((b) => b.slug === here?.slug)?.next ?? null;
  const next: NextFree | null =
    address === 'full'
      ? { kind: 'full', opensAt: at(1, '09:00') }
      : address === 'none'
        ? { kind: 'none', searchedUntil: dateOf(new Date(Date.now() + 30 * DAY)) }
        : own;
  const free = (d: number, ...times: string[]) => ({
    date: dateOf(new Date(Date.now() + d * DAY)),
    times: times.map((t) => at(d, t)),
    queues: [],
    closed: false,
  });
  return {
    clinicName: CLINIC,
    address,
    phone: PHONE,
    doctor: found,
    branch: here ?? null,
    next,
    days:
      next?.kind === 'slot'
        ? [free(1, '09:15', '09:30', '10:00', '10:15'), free(3, '09:00', '09:15', '09:30')]
        : [],
    branches: here
      ? []
      : all.map((b) => ({
          branch: b,
          next: found.branches.find((d) => d.slug === b.slug)?.next ?? null,
        })),
    others: (home.doctors ?? [])
      .filter((d) => d.slug !== slug && d.online !== 'halted')
      .map(({ slug: s, name, specialty, photoUrl }) => ({ slug: s, name, specialty, photoUrl })),
  };
}

const PRIVACY = {
  version: 1,
  date: '2026-12-24',
  sections: [{ title: 'ماذا نحفظ', paragraphs: ['ما يلزم الموعد فقط.'] }],
  changes: [],
};

export interface FakeApi {
  url: string;
  /** The one patient's device; a test begins with a new one. */
  world: World;
  /** Method, path and the headers the API would count by (`from`: X-Forwarded-For). */
  seen: {
    line: string;
    agent: string | undefined;
    cookie: string | undefined;
    from: string | undefined;
  }[];
  close: () => Promise<unknown>;
}

/** Where the patient routes book: the second doctor's branch. */
const { name: branchName, slug, address, landmark, phone, pin, timeZone } = shahba;
export const PLACE: PlaceOf = {
  clinic: { name: CLINIC, address: 'yasmin', phone: PHONE },
  branch: { slug, name: branchName, address, landmark, phone, pin, timeZone },
  doctor: { slug: 'dr-2', name: NAMES[1], specialty: 'general' },
};

function answer(
  request: IncomingMessage,
  world: World,
): { status: number; body?: unknown; location?: string } {
  const url = new URL(request.url ?? '/', 'http://api.invalid');
  const [, , kind = '', address = '', part, slug = ''] = url.pathname.split('/');
  if (kind === 'privacy')
    return { status: 200, body: { ...PRIVACY, version: world.privacyVersion } };
  if (kind === 'map') return { status: 503 };
  if (address === 'broken') return { status: 500 };
  const to = MOVED[address];
  if (part === undefined && to) return { status: 301, location: to };
  const home = CLINICS[to ?? address];
  if (!home) return { status: 404 };
  if (part === undefined) return { status: 200, body: home };
  if (part === 'visits') return { status: 204 };
  if (part === 'next') {
    return {
      status: 200,
      body: { doctors: [{ slug: 'dr-2', branchSlug: 'b-1', next: SLOT }] },
    };
  }
  if (url.pathname.endsWith('/free-time')) return { status: 200, body: freeTime(world) };
  if (url.pathname.endsWith('/types')) return { status: 200, body: { items: TYPES } };
  const page = doctorPage(home.address, slug, url.searchParams.get('branch'));
  return page ? { status: 200, body: page } : { status: 404 };
}

async function bodyOf(request: IncomingMessage): Promise<Record<string, unknown> | undefined> {
  let text = '';
  for await (const part of request) text += String(part);
  return text === '' ? undefined : (JSON.parse(text) as Record<string, unknown>);
}

export async function startFakeApi(port = 0): Promise<FakeApi> {
  const seen: FakeApi['seen'] = [];
  const api = { world: newWorld() };
  const server: Server = createServer((request, response) => {
    const { method = '', url = '', headers } = request;
    const { cookie } = headers;
    const line = `${method} ${url}`;
    const from = headers['x-forwarded-for'];
    seen.push({ line, agent: headers['user-agent'], cookie, from: from?.toString() });
    void bodyOf(request).then((body) => {
      const patient = answerPatient(api.world, PLACE, { line, body, cookie });
      if (patient === 'lost') {
        request.socket.destroy();
        return;
      }
      const { status, body: said, ...more } = patient ?? answer(request, api.world);
      const location = 'location' in more ? more.location : undefined;
      response.writeHead(status, {
        'content-type': 'application/json',
        'set-cookie': patient?.cookies ?? 'api=own',
        ...(location === undefined ? {} : { location }),
      });
      response.end(said === undefined ? undefined : JSON.stringify(said));
    });
  });
  await new Promise<void>((resolve) => server.listen(port, '127.0.0.1', resolve));
  return {
    url: `http://127.0.0.1:${String((server.address() as AddressInfo).port)}`,
    seen,
    get world() {
      return api.world;
    },
    set world(next) {
      api.world = next;
    },
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

if (process.argv[1] === import.meta.filename) await startFakeApi(Number(process.argv[2]));
