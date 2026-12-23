// Helpers for the A-08-02 drug tests: the drug routes checked against their contracts.
import { randomUUID } from 'node:crypto';
import {
  ClinicDrug,
  ClinicDrugs,
  DrugSearchResult,
  DrugStart,
  FavouriteDrugs,
} from '@shifa/contracts';
import type { LightMyRequestResponse } from 'fastify';
import { del } from '../entitlements/support.ts';
import { type DayWorld, get, post } from '../queue/support.ts';
import { patch, put } from '../scheduling/support.ts';

type Body = Record<string, unknown>;

export function okBody(res: LightMyRequestResponse): unknown {
  if (res.statusCode !== 200) throw new Error(`${String(res.statusCode)} ${res.body}`);
  return res.json();
}

export const searchRaw = (w: DayWorld, cookie: string, query: string) =>
  post(w.world.app, '/clinical/drugs/search', { query }, cookie);

export const searchOf = async (w: DayWorld, cookie: string, query: string) =>
  DrugSearchResult.parse(okBody(await searchRaw(w, cookie, query)));

export const startOf = async (w: DayWorld, cookie: string) =>
  DrugStart.parse(okBody(await get(w.world.app, '/clinical/drugs/start', cookie)));

export const favouritesOf = async (w: DayWorld, cookie: string) =>
  FavouriteDrugs.parse(okBody(await get(w.world.app, '/me/favourite-drugs', cookie))).items;

const favouritePath = (source: string, id: string) => `/me/favourite-drugs/${source}/${id}`;
export const starOf = (
  w: DayWorld,
  cookie: string,
  source: 'platform' | 'clinic',
  id: string,
  dose: Body | null = null,
) => put(w.world.app, favouritePath(source, id), { dose }, cookie);
export const unstarOf = (w: DayWorld, cookie: string, source: string, id: string) =>
  del(w.world.app, favouritePath(source, id), cookie);

/** A clinic drug as a request body; what is not said is null. */
export const drugBody = (name: string, extra: Body = {}): Body => ({
  commandId: randomUUID(),
  name,
  strength: '500 mg',
  form: 'tablet',
  tradeName: null,
  group: null,
  ...extra,
});
export const addOf = (w: DayWorld, cookie: string, body: Body) =>
  post(w.world.app, '/clinical/clinic-drugs', body, cookie);
export const changeOf = (w: DayWorld, cookie: string, id: string, body: Body) =>
  patch(w.world.app, `/clinical/clinic-drugs/${id}`, body, cookie);

export const drugged = (res: LightMyRequestResponse) => ClinicDrug.parse(okBody(res));

export const listRaw = (w: DayWorld, cookie: string, body: Body = {}) =>
  post(
    w.world.app,
    '/clinical/clinic-drugs/search',
    { query: null, state: 'active', cursor: null, ...body },
    cookie,
  );
export const listOf = async (w: DayWorld, cookie: string, body: Body = {}) =>
  ClinicDrugs.parse(okBody(await listRaw(w, cookie, body)));
