// Fixtures of «طلبات الحجز» and the marks of online bookings (slice A-11a-05; drawings `A11Requests`,
// `A11Marks`): waiting requests over a server that keeps what was answered, two charts alike, and the
// detail and the chart of an online booking. Typed from the generated client and parsed with the
// contracts by a11r-contract.test.ts. Synthetic only.
import type { Schemas } from '@shifa/api-client-ts';
import { PHONE, REEM } from './a03-support.ts';
import { AID, CONSULT, detail, PATIENT, SLOT_DOCTOR, STAMP, slotCard } from './a04-support.ts';
import type { A05dRole } from './a05d-support.ts';
import { receptionApi } from './a09-reception-support.ts';
import { ago, ahead, ID } from './a09-support.ts';
import { type FakeApi, json } from './support.ts';

export type Request = Schemas['OnlineRequest'];
export type Similar = Schemas['SimilarCharts'];

export const DECIDES = ['appointments.view', 'booking.requests.decide'];
export const REQUESTS = '/api/booking/requests';
export const PAGE = '/appointments/requests';

export function request(n = 10, extra: Partial<Request> = {}): Request {
  return {
    appointmentId: ID(n),
    kind: 'new',
    from: null,
    person: { patientId: ID(n + 30), name: REEM.display, sex: 'female', ageYears: 28 },
    doctor: SLOT_DOCTOR,
    type: { id: CONSULT.id, name: CONSULT.name },
    startsAt: ahead(3 * 24 * 60),
    number: null,
    source: 'web',
    at: ago(20),
    decideBy: ahead(35),
    noShows: 0,
    similar: null,
    updatedAt: STAMP,
    ...extra,
  };
}

/** A chart online booking made, whose person nobody confirmed yet. */
export const alike = (n = 11, extra: Partial<Request> = {}): Request =>
  request(n, {
    noShows: null,
    similar: { patientId: AID(700), fileNumber: 10187, noShows: 2 },
    ...extra,
  });

export function charts(n = 11, extra: Partial<Similar> = {}): Similar {
  const online = {
    patientId: ID(n + 30),
    fileNumber: 10240,
    name: REEM.display,
    sex: 'female' as const,
    birthDate: '1998-01-01',
    birthDateEstimated: false,
    phone: PHONE,
    lastVisitAt: null,
    noShows: 0,
  };
  return {
    online,
    existing: {
      ...online,
      patientId: AID(700),
      fileNumber: 10187,
      birthDate: '1997-03-02',
      lastVisitAt: '2026-09-12T09:00:00.000Z',
      noShows: 2,
    },
    version: 4,
    ...extra,
  };
}

export interface Desk {
  api: FakeApi;
  rows: Request[];
}

export const similarPath = (patientId: string) =>
  `/api/booking/online-patients/${patientId}/similar`;

/** Reception on «طلبات الحجز»; accepting and declining take a request off the list. */
export function requestsDesk(
  rows: Request[],
  role: A05dRole = 'reception',
  permissions: string[] = DECIDES,
): Desk {
  const desk: Desk = { api: receptionApi(role, permissions), rows };
  const { answers } = desk.api;
  answers[REQUESTS] = () => json(200, { items: desk.rows, nextCursor: null });
  answers[`${REQUESTS}/count`] = () => json(200, { count: desk.rows.length, show: true });
  for (const { appointmentId, person } of rows) {
    const off = () => {
      desk.rows = desk.rows.filter((r) => r.appointmentId !== appointmentId);
      return json(200, slotCard(1, '10:15', { source: 'web' }));
    };
    answers[`${REQUESTS}/${appointmentId}/accept`] = off;
    answers[`${REQUESTS}/${appointmentId}/decline`] = off;
    answers[similarPath(person.patientId)] = () => json(200, charts());
    answers[`/api/booking/online-patients/${person.patientId}/join`] = () => {
      desk.rows = desk.rows.map((r) =>
        r.appointmentId === appointmentId ? { ...r, similar: null, noShows: 2 } : r,
      );
      return json(200, { patientId: AID(700), appointments: [slotCard(1, '10:15')] });
    };
    answers[`/api/booking/online-patients/${person.patientId}/keep`] = () =>
      new Response(null, { status: 204 });
  }
  return desk;
}

/** The detail of a booking from the page, by default waiting and like another chart. */
export const onlineDetail = (extra: Partial<Schemas['AppointmentDetail']> = {}) =>
  detail(slotCard(1, '10:15', { source: 'web', approval: { decideBy: ahead(35), moveOf: null } }), {
    online: {
      bookedFor: 'self',
      bookerName: null,
      phoneVerified: true,
      shownFee: { kind: 'service', name: 'المعاينة', amount: '15000000', currency: 'SYP' },
    },
    similar: { patientId: AID(700), fileNumber: 10187, noShows: 2 },
    ...extra,
  });

export { PATIENT };
