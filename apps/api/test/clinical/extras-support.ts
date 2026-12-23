// Helpers of the A-07-06 tests: the visit's services, the previous visit's section, the follow-up
// booking and «عباراتي», each answer checked against its contract.
import { randomUUID } from 'node:crypto';
import {
  DoctorPhrase,
  PhraseBook,
  PreviousSection,
  VisitService,
  VisitServiceChoices,
} from '@shifa/contracts';
import type { LightMyRequestResponse } from 'fastify';
import { book, bookingBody } from '../appointments/support.ts';
import { del } from '../entitlements/support.ts';
import { at, type DayWorld, get, post } from '../queue/support.ts';
import { patch, put } from '../scheduling/support.ts';
import type { TestApp } from '../support.ts';

type Body = Record<string, unknown>;

function ok(res: LightMyRequestResponse): unknown {
  if (res.statusCode !== 200) throw new Error(`${String(res.statusCode)} ${res.body}`);
  return res.json();
}

export const addServiceOf = (w: DayWorld, cookie: string, visitId: string, body: Body) =>
  post(
    w.world.app,
    `/clinical/visits/${visitId}/services`,
    { commandId: randomUUID(), quantity: 1, ...body },
    cookie,
  );
export const removeServiceOf = (w: DayWorld, cookie: string, visitId: string, lineId: string) =>
  del(w.world.app, `/clinical/visits/${visitId}/services/${lineId}`, cookie);
export const choicesOf = (w: DayWorld, cookie: string, visitId: string) =>
  get(w.world.app, `/clinical/visits/${visitId}/services/choices`, cookie);
export const serviced = (res: LightMyRequestResponse) => VisitService.parse(ok(res));
export const chosen = (res: LightMyRequestResponse) => VisitServiceChoices.parse(ok(res));

export const previousOf = (w: DayWorld, cookie: string, visitId: string, linkId: string) =>
  get(w.world.app, `/clinical/visits/${visitId}/previous-section/${linkId}`, cookie);
export const previous = (res: LightMyRequestResponse) => PreviousSection.parse(ok(res));

/** Books `doctorId` on `date` at `time` for the chart, as the visit's follow-up. */
export const followUpBody = (
  w: DayWorld,
  { doctorId, patientId, visitId }: { doctorId: string; patientId: string; visitId: string },
  date: string,
  time: string,
) => ({
  ...bookingBody({
    patientId,
    branchId: w.clinic.branchId,
    doctorId,
    typeId: w.typeId,
    start: at(date, time),
  }),
  followUpOfVisitId: visitId,
});
export const bookOf = (w: DayWorld, cookie: string, body: Body) => book(w.world.app, cookie, body);

const PHRASES = '/me/phrases';
export const bookOfPhrases = async (app: TestApp, cookie: string) =>
  PhraseBook.parse(ok(await get(app, `${PHRASES}?template=shifa:core/visit-note`, cookie)));
export const addPhraseOf = (app: TestApp, cookie: string, body: Body) =>
  post(app, PHRASES, body, cookie);
export const changePhraseOf = (app: TestApp, cookie: string, id: string, body: Body) =>
  patch(app, `${PHRASES}/${id}`, body, cookie);
export const orderOf = (app: TestApp, cookie: string, linkId: string, ids: readonly string[]) =>
  put(app, `${PHRASES}/order`, { linkId, ids }, cookie);
export const removePhraseOf = (app: TestApp, cookie: string, id: string) =>
  del(app, `${PHRASES}/${id}`, cookie);
export const restoreOf = (app: TestApp, cookie: string, id: string) =>
  post(app, `${PHRASES}/${id}/restore`, undefined, cookie);
export const usedOf = (app: TestApp, cookie: string, id: string, commandId = randomUUID()) =>
  post(app, `${PHRASES}/${id}/used`, { commandId }, cookie);
export const hideOf = (app: TestApp, cookie: string, phraseId: string) =>
  put(app, `${PHRASES}/platform/${phraseId}/hidden`, undefined, cookie);
export const showOf = (app: TestApp, cookie: string, phraseId: string) =>
  del(app, `${PHRASES}/platform/${phraseId}/hidden`, cookie);
export const phrased = (res: LightMyRequestResponse) => DoctorPhrase.parse(ok(res));
