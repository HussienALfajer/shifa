// The patient's half of the stand-in API (slice A-11a-05): one device's hold, proof, account and
// bookings, kept in memory and refused on demand. Synthetic names only.
import type {
  Hold,
  MyAppointment,
  MyTurn,
  NextFree,
  PatientSession,
  PatientSignIn,
  Person,
  PhoneProof,
  PublicFreeTime,
  PublicType,
} from '@shifa/contracts';
import { createRandom, generatePersonName } from '@shifa/testing';

const random = createRandom(1105);
const HOUR = 3_600_000;
const MINUTE = 60_000;
const DAY = 24 * HOUR;
export const ZONE = 'Asia/Damascus';
export const dateOf = (at: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: ZONE }).format(at);
/** `clock` in Damascus (UTC+3 all year) `days` from now. */
export const at = (days: number, clock: string) =>
  new Date(`${dateOf(new Date(Date.now() + days * DAY))}T${clock}:00+03:00`).toISOString();
export const inMinutes = (n: number) => new Date(Date.now() + n * MINUTE).toISOString();
export const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

const name = (sex: 'male' | 'female', adult = true) => {
  const n = generatePersonName(random, { sex, adult, region: 'aleppo' });
  return { given: n.given, father: n.father, family: n.family };
};
export const HOLDER: Person = {
  id: uuid(1),
  name: name('male'),
  sex: 'male',
  birthDate: '1984-01-01',
  birthDateEstimated: true,
  relation: 'self',
};
export const CHILD: Person = {
  id: uuid(2),
  name: name('female', false),
  sex: 'female',
  birthDate: `${String(new Date().getUTCFullYear() - 6)}-01-01`,
  birthDateEstimated: true,
  relation: 'child',
};
export const TYPES: PublicType[] = [
  {
    id: uuid(11),
    name: 'معاينة',
    minutes: 15,
    hint: 'first',
    fee: { kind: 'service', name: 'المعاينة', amount: '15000000', currency: 'SYP' },
    bring: 'التحاليل السابقة إن وجدت',
  },
  {
    id: uuid(12),
    name: 'مراجعة',
    minutes: 10,
    hint: 'follow_up',
    fee: { kind: 'at_clinic' },
    bring: null,
  },
];
export const TIMES = ['09:15', '09:30', '10:00', '10:15'];
export const NEAREST: NextFree[] = ['10:30', '11:00'].map((t) => ({
  kind: 'slot',
  startsAt: at(1, t),
}));

export interface Refused {
  status: number;
  code: string;
  more?: object;
}
export interface Asked {
  line: string;
  body: Record<string, unknown> | undefined;
  cookie: string | undefined;
}

export interface PlaceOf {
  clinic: MyAppointment['clinic'];
  branch: MyAppointment['branch'];
  doctor: MyAppointment['doctor'];
}

/** Everything one test changes; a new one before each. */
export function newWorld() {
  return {
    session: null as PatientSession | null,
    /** Minutes a hold is given. */
    holdFor: 5,
    hold: null as Hold | null,
    queue: false,
    needsApproval: false,
    noTimes: false,
    signIn: { state: 'waiting', next: null } as Pick<PatientSignIn, 'state' | 'next'> &
      Partial<PatientSignIn>,
    /** Who the account knows once it opens. */
    persons: [] as Person[],
    privacyVersion: 1,
    appointments: [] as MyAppointment[],
    turn: null as MyTurn | null,
    nearest: [] as NextFree[],
    optIn: false,
    /** The past has more pages. */
    morePast: null as string | null,
    /** Answers once in place of the route: `POST /patient/bookings`. */
    refuse: new Map<string, Refused>(),
    /** Done, and its answer lost on the way, once. */
    lose: new Set<string>(),
    /** No answer at all, until taken away. */
    down: false,
    proofs: 60,
    asked: [] as Asked[],
  };
}
export type World = ReturnType<typeof newWorld>;

export interface Answered {
  status: number;
  body?: unknown;
  cookies?: string[];
}
const ok = (body: unknown, status = 200): Answered => ({ status, body });
const refusal = ({ status, code, more }: Refused): Answered => ({
  status,
  body: { error: { code, message: code, requestId: uuid(9), ...more } },
});
const missing = refusal({ status: 404, code: 'not_found' });

export const sessionOf = (world: World): PatientSession => ({
  phoneMasked: '+963 ••• ••• 123',
  persons: world.persons,
  consentVersion: 1,
  currentVersion: world.privacyVersion,
  expiresAt: inMinutes(30 * 24 * 60),
  deletesOn: null,
  family: 0,
  fileViewers: 0,
  sharedClinics: 0,
  devices: 0,
});

export function appointment(place: PlaceOf, more: Partial<MyAppointment> = {}): MyAppointment {
  return {
    id: uuid(100),
    person: { id: HOLDER.id, name: HOLDER.name, relation: 'self' },
    ...place,
    type: { id: TYPES[0]?.id ?? '', name: 'معاينة', minutes: 15 },
    startsAt: at(2, '09:30'),
    queue: null,
    fee: TYPES[0]?.fee ?? { kind: 'at_clinic' },
    state: 'confirmed',
    endedBy: null,
    move: null,
    decideBy: null,
    reason: null,
    changeUntil: at(0, '21:30'),
    movesLeft: 3,
    bring: TYPES[0]?.bring ?? null,
    allowed: ['move', 'cancel', 'confirm', 'directions'],
    confirmed: null,
    movedByClinic: null,
    unavailable: false,
    papers: 0,
    updatedAt: inMinutes(-60),
    ...more,
  };
}

export function freeTime(world: World): PublicFreeTime {
  const days = [0, 1, 2, 3, 4, 5, 6].map((n) => {
    const date = dateOf(new Date(Date.now() + n * DAY));
    const free = !world.noTimes;
    return {
      date,
      times: free && !world.queue && (n === 1 || n === 3) ? TIMES.map((t) => at(n, t)) : [],
      queues:
        free && world.queue && n === 1
          ? [
              {
                date,
                shiftId: '09:00',
                now: null,
                nextNumber: 31,
                expectedAt: at(1, '11:50'),
                openUntil: at(1, '13:00'),
                full: null,
              },
            ]
          : [],
      closed: n === 5,
    };
  });
  const until = dateOf(new Date(Date.now() + 30 * DAY));
  return {
    timeZone: ZONE,
    days,
    nearest: world.noTimes
      ? { kind: 'none', searchedUntil: until }
      : { kind: 'slot', startsAt: at(1, '09:15') },
    searchedUntil: until,
    needsApproval: world.needsApproval,
  };
}

function hold(world: World, body: Asked['body']): Hold {
  const number = body?.['queue'] !== undefined;
  world.hold = {
    id: uuid(50),
    state: 'held',
    until: inMinutes(world.holdFor),
    extendable: true,
    kind: number ? 'queue' : 'slot',
    startsAt: number ? null : String(body?.['startsAt']),
    number: number ? 31 : null,
    expectedAt: number ? at(1, '11:50') : null,
    nearest: [],
  };
  return world.hold;
}

/** The person of the request: a saved one, or as typed. */
function personOf(world: World, body: Asked['body']): MyAppointment['person'] {
  const saved = world.persons.find((p) => p.id === body?.['personId']);
  if (saved) return { id: saved.id, name: saved.name, relation: saved.relation };
  const typed = body?.['person'] as Pick<Person, 'name' | 'relation'>;
  return { id: uuid(3), name: typed.name, relation: typed.relation };
}

function about(world: World, place: PlaceOf, body: Asked['body']) {
  const { hold: held } = world;
  const queue = !held?.number
    ? null
    : {
        date: dateOf(new Date(Date.now() + DAY)),
        shiftId: '09:00',
        number: held.number,
        expectedAt: at(1, '11:50'),
      };
  const made = appointment(place, {
    person: personOf(world, body),
    queue,
    startsAt: held?.startsAt ?? at(1, '11:50'),
    ...(queue === null ? {} : { changeUntil: null, allowed: ['cancel'] }),
    ...(world.needsApproval
      ? { state: 'waiting_approval', decideBy: at(1, '07:30'), allowed: ['cancel'] }
      : {}),
  });
  return made;
}

type Route = (world: World, place: PlaceOf, asked: Asked, id: string) => Answered;
const one = (world: World, id: string) => world.appointments.find((a) => a.id === id);
const save = (world: World, next: MyAppointment): Answered => {
  world.appointments = world.appointments.map((a) => (a.id === next.id ? next : a));
  return ok(next);
};
const signIn = (world: World): PatientSignIn => ({
  expiresAt: inMinutes(9),
  birthYearOf: world.signIn.next === 'birth_year' ? 'holder' : null,
  attemptsLeft: world.signIn.next === 'birth_year' ? 3 : null,
  hold: world.hold,
  identity: null,
  deletesOn: null,
  token: null,
  ...world.signIn,
});
const opened = (world: World): Answered => {
  world.session = sessionOf(world);
  return {
    ...ok({ ...signIn(world), state: 'verified', next: 'open' }),
    cookies: ['__Host-shifa.patient=opened; Path=/; Secure; HttpOnly; SameSite=Lax'],
  };
};

const ROUTES: Record<string, Route> = {
  'POST /public/holds': (world, _, { body }) => ({
    ...ok(hold(world, body), 201),
    cookies: ['__Host-shifa.proof=device; Path=/; Secure; HttpOnly; SameSite=Lax', 'other=no'],
  }),
  'GET /public/holds/:id': (world) => (world.hold ? ok(world.hold) : missing),
  'DELETE /public/holds/:id': (world) => {
    world.hold = null;
    return { status: 204 };
  },
  'POST /public/holds/:id/extend': (world) => {
    if (!world.hold) return missing;
    world.hold = { ...world.hold, until: inMinutes(5), extendable: false };
    return ok(world.hold);
  },
  'POST /patient/sign-in': (world) => {
    world.proofs += 1;
    const proof: PhoneProof = {
      id: uuid(world.proofs),
      code: '482915',
      phrase: 'رمز شفاء للحجز',
      platformPhone: '+963930000199',
      expiresAt: inMinutes(10),
      state: 'waiting',
    };
    return ok(proof, 201);
  },
  'GET /patient/sign-in/:id': (world) =>
    world.signIn.next === 'open' ? opened(world) : ok(signIn(world)),
  'POST /patient/sign-in/:id/birth-year': (world, _, { body }) => {
    if (body?.['newHolder'] !== true && body?.['year'] !== 1984) {
      const attemptsLeft = (world.signIn.attemptsLeft ?? 3) - 1;
      world.signIn.attemptsLeft = attemptsLeft;
      return refusal({ status: 409, code: 'year_wrong', more: { attemptsLeft } });
    }
    if (body['newHolder'] === true) world.persons = [];
    return opened(world);
  },
  'GET /patient/session': (world) =>
    world.session ? ok(world.session) : refusal({ status: 401, code: 'unauthorized' }),
  'DELETE /patient/session': (world) => {
    world.session = null;
    return { status: 204, cookies: ['__Host-shifa.patient=; Path=/; Secure; Max-Age=0'] };
  },
  'POST /patient/account/restore': (world) => {
    world.session = sessionOf(world);
    return ok(world.session);
  },
  'POST /patient/bookings/review': (world, place, { body }) => {
    const { clinic, branch, doctor, type, ...of } = about(world, place, body);
    const { startsAt, queue, person, fee, changeUntil, decideBy, bring } = of;
    const arriveBefore =
      queue === null ? new Date(Date.parse(startsAt) - 10 * MINUTE).toISOString() : null;
    const { needsApproval } = world;
    return ok({
      ...{ clinic, branch, doctor, type, startsAt, queue, person, fee },
      ...{ changeUntil, decideBy, bring },
      needsApproval,
      arriveBefore,
      askShareHealth: false,
    });
  },
  'POST /patient/bookings': (world, place, { body }) => {
    const id = String(body?.['id']);
    const before = one(world, id);
    const made = before ?? { ...about(world, place, body), id };
    if (!before) world.appointments.push(made);
    world.hold = null;
    const optIn = world.optIn
      ? { link: 'https://wa.me/963930000198?text=join', phone: '+963930000198', keyword: 'نعم' }
      : null;
    return ok({ ...made, optIn, appLink: null }, 201);
  },
  'GET /patient/appointments': (world) => {
    if (!world.session) return refusal({ status: 401, code: 'unauthorized' });
    const isPast = ({ state }: MyAppointment) => state === 'past' || state === 'cancelled';
    return ok({
      upcoming: world.appointments.filter((a) => !isPast(a)),
      past: world.appointments.filter(isPast),
      nextCursor: world.morePast,
      failed: [],
    });
  },
  'GET /patient/appointments/:id': (world, _, __, id) => {
    const found = one(world, id);
    return found ? ok({ ...found, nearest: world.nearest }) : missing;
  },
  'POST /patient/appointments/:id/move': (world, _, { body }, id) => {
    const found = one(world, id);
    if (!found) return missing;
    if (body?.['expectedUpdatedAt'] !== found.updatedAt) {
      return refusal({ status: 409, code: 'stale' });
    }
    const startsAt = String(body['startsAt']);
    if (!world.needsApproval)
      return save(world, { ...found, startsAt, movesLeft: found.movesLeft - 1 });
    const move = { state: 'waiting' as const, startsAt, decideBy: at(1, '07:30'), reason: null };
    return save(world, { ...found, move, allowed: ['cancel'] });
  },
  'POST /patient/appointments/:id/cancel': (world, _, __, id) => {
    const found = one(world, id);
    if (!found) return missing;
    return save(world, { ...found, state: 'cancelled', endedBy: 'patient', allowed: ['rebook'] });
  },
  'GET /patient/appointments/:id/turn': (world) =>
    world.turn ? ok(world.turn) : refusal({ status: 409, code: 'not_today' }),
};

/** `lost`: the line went with the answer; null: none of these routes. */
export function answerPatient(
  world: World,
  place: PlaceOf,
  asked: Asked,
): Answered | 'lost' | null {
  const [method = '', path = ''] = (asked.line.split('?')[0] ?? '').split(' ');
  const id = /[0-9a-f]{8}-[0-9a-f-]{27}/.exec(path)?.[0] ?? '';
  const key = `${method} ${id === '' ? path : path.replace(id, ':id')}`;
  const route = ROUTES[key];
  if (route === undefined) return null;
  world.asked.push({ ...asked, line: key });
  if (world.down) return 'lost';
  const refused = world.refuse.get(key);
  world.refuse.delete(key);
  if (refused) return refusal(refused);
  const answered = route(world, place, asked, id);
  return world.lose.delete(key) ? 'lost' : answered;
}
