// Helpers of the messaging and phone verification tests (A-09-02): the API with two fake gateway
// containers (fake-waha/), whose signed webhooks go through the real route, a clinic whose number is
// linked through the API and a scan, and the platform's number linked by the super admin.
import { randomUUID } from 'node:crypto';
import type { WhatsAppState } from '@shifa/contracts';
import { session } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import type { LightMyRequestResponse } from 'fastify';
import type { WhatsAppConfig } from '../../src/config/whatsapp.ts';
import {
  Background,
  WhatsAppHealth,
  type WhatsAppOptions,
} from '../../src/modules/messaging/index.ts';
import { testClock } from '../identity/support.ts';
import type { TestApp } from '../support.ts';
import { type Clinic, type TeamWorld, type TeamWorldOptions, teamWorld } from '../team/support.ts';
import { FakeWaha } from './fake-waha/index.ts';

export const WEBHOOK_HOST = 'api.internal:3000';
export const PLATFORM_SESSION = 'platform';
/** The clinics' and the platform's own numbers: synthetic. */
export const CLINIC_NUMBER = '+963980077001';
export const OTHER_NUMBER = '+963980077002';
export const PLATFORM_NUMBER = '+963980077009';

export const sessionOf = (clinicId: string): string => `clinic_${clinicId.replaceAll('-', '')}`;
export const chatOf = (phoneE164: string): string => `${phoneE164.slice(1)}@c.us`;

export interface MessagingWorld extends TeamWorld {
  clinics: FakeWaha;
  platform: FakeWaha;
  /** Waits for the messages that leave after an answer. */
  settled(): Promise<void>;
  /** Runs the health check once. */
  health(): Promise<void>;
  close(): Promise<void>;
}

const KEYS = {
  platform: {
    apiKey: `platform-api-${'k'.repeat(40)}`,
    hmacKey: `platform-hmac-${'k'.repeat(40)}`,
  },
  clinics: { apiKey: `clinics-api-${'k'.repeat(40)}`, hmacKey: `clinics-hmac-${'k'.repeat(40)}` },
};

export interface MessagingWorldOptions extends Omit<TeamWorldOptions, 'patientApp'> {
  gateway?: WhatsAppOptions['gateway'];
  /** The push service and the app's accounts (A-09-03). */
  push?: WhatsAppOptions['push'];
  pushOptions?: WhatsAppOptions['pushOptions'];
  patientApp?: WhatsAppOptions['patientApp'];
}

export async function messagingWorld(
  seed: number,
  { gateway, push, pushOptions, patientApp, ...options }: MessagingWorldOptions = {},
): Promise<MessagingWorld> {
  const clock = testClock();
  const running: { app?: TestApp } = {};
  const fake = (container: 'platform' | 'clinics') =>
    FakeWaha.start({
      ...KEYS[container],
      now: () => clock.now().getTime(),
      deliver: async (raw, headers) => {
        const res = await running.app?.app.inject({
          method: 'POST',
          url: `/webhooks/whatsapp/${container}`,
          headers: { ...headers, host: WEBHOOK_HOST },
          payload: raw,
        });
        return res?.statusCode ?? 0;
      },
    });
  const [platform, clinics] = await Promise.all([fake('platform'), fake('clinics')]);
  const config: WhatsAppConfig = {
    containers: {
      platform: { url: platform.url, ...KEYS.platform },
      clinics: { url: clinics.url, ...KEYS.clinics },
    },
    webhookHost: WEBHOOK_HOST,
    allowlist: null,
  };
  const team = await teamWorld(clock, seed, {
    ...options,
    whatsapp: {
      config,
      gateway: { timeoutMs: 1500, typingMsPerChar: 0, typingMsMax: 0, qrPollMs: 1, ...gateway },
      ...(push ? { push } : {}),
      ...(pushOptions ? { pushOptions } : {}),
      ...(patientApp ? { patientApp } : {}),
    },
  });
  running.app = team.app;
  const nest = team.app.app;
  return {
    ...team,
    clinics,
    platform,
    settled: () => nest.get(Background).settled(),
    health: () => nest.get(WhatsAppHealth).run(),
    close: async () => {
      platform.releaseHung();
      clinics.releaseHung();
      await nest.close();
      await Promise.all([platform.close(), clinics.close()]);
    },
  };
}

export type Method = 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';

/** Any call of the API as the person behind `cookie`. */
export function call(
  app: TestApp,
  method: Method,
  url: string,
  cookie?: string,
  body?: unknown,
): Promise<LightMyRequestResponse> {
  return app.app.inject({
    method,
    url,
    headers: cookie === undefined ? {} : { cookie },
    ...(body === undefined ? {} : { payload: body as Record<string, unknown> }),
  });
}

export async function stateOf(w: MessagingWorld, clinic: Clinic): Promise<WhatsAppState> {
  const res = await call(w.app, 'GET', '/messaging/whatsapp', clinic.owner.cookie);
  if (res.statusCode !== 200) throw new Error(`state: ${String(res.statusCode)} ${res.body}`);
  return res.json<WhatsAppState>();
}

export const linkBody = (replace = false) => ({
  commandId: randomUUID(),
  riskVersion: 1,
  replace,
});

/** The owner starts linking: the gateway's session waits for a phone. */
export async function startLink(w: MessagingWorld, clinic: Clinic, replace = false) {
  const res = await call(
    w.app,
    'POST',
    '/messaging/whatsapp/link',
    clinic.owner.cookie,
    linkBody(replace),
  );
  if (res.statusCode !== 200) throw new Error(`link: ${String(res.statusCode)} ${res.body}`);
  return res.json<WhatsAppState>();
}

/** A clinic whose number is linked: started by its owner, scanned by a phone. */
export async function linkedClinic(
  w: MessagingWorld,
  number: string = CLINIC_NUMBER,
): Promise<Clinic & { session: string }> {
  const clinic = await w.clinic();
  await startLink(w, clinic);
  const session = sessionOf(clinic.clinicId);
  const scanned = await w.clinics.scan(session, number);
  if (scanned.status !== 204) throw new Error(`scan: ${String(scanned.status)}`);
  return { ...clinic, session };
}

/** The platform's number, linked by the super admin and a scan. */
export async function linkPlatform(w: MessagingWorld): Promise<void> {
  const res = await call(w.app, 'POST', '/platform/messaging/link', w.admin.cookie, {
    commandId: randomUUID(),
  });
  if (res.statusCode !== 200) throw new Error(`platform link: ${res.body}`);
  await w.platform.scan(PLATFORM_SESSION, PLATFORM_NUMBER);
}

export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;

/** Time passes, but nobody's session ends of it: how long one lives is not these tests' subject. */
export async function later(w: MessagingWorld, ms: number): Promise<void> {
  w.clock.advanceBy(ms);
  const now = w.clock.now();
  await superuserDb(workerDatabaseName())
    .update(session)
    .set({ createdAt: now, lastActiveAt: now, expiresAt: new Date(now.getTime() + 12 * HOUR) });
}
