// Helpers for the A-08-02 print tests: the routes checked against their contracts, and pictures
// sent by the upload protocol.
import { PrintProfile, PrintSettings } from '@shifa/contracts';
import { auditEvent, printLayout } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { and, asc, eq } from 'drizzle-orm';
import type { LightMyRequestResponse } from 'fastify';
import { okBody } from '../clinical/drugs-support.ts';
import { committed } from '../files/support.ts';
import { type DayWorld, get } from '../queue/support.ts';
import { errorOf, put } from '../scheduling/support.ts';
import { photographed, signed } from './images.ts';

export const codeOf = (res: LightMyRequestResponse) => errorOf(res).code;

const db = () => superuserDb(workerDatabaseName());

export const settingsRaw = (w: DayWorld, cookie: string) =>
  get(w.world.app, '/clinic/print-settings', cookie);
export const settingsOf = async (w: DayWorld, cookie: string) =>
  PrintSettings.parse(okBody(await settingsRaw(w, cookie)));
export const saveSettings = (w: DayWorld, cookie: string, body: object) =>
  put(w.world.app, '/clinic/print-settings', body, cookie);
export const savedSettings = (res: LightMyRequestResponse) => PrintSettings.parse(okBody(res));
export const logoOf = (w: DayWorld, cookie: string) =>
  get(w.world.app, '/clinic/print-settings/logo', cookie);

export const profileRaw = (w: DayWorld, cookie: string) =>
  get(w.world.app, '/me/print-profile', cookie);
export const profileOf = async (w: DayWorld, cookie: string) =>
  PrintProfile.parse(okBody(await profileRaw(w, cookie)));
export const saveProfile = (w: DayWorld, cookie: string, body: object) =>
  put(w.world.app, '/me/print-profile', body, cookie);
export const savedProfile = (res: LightMyRequestResponse) => PrintProfile.parse(okBody(res));
export const imageOf = (w: DayWorld, cookie: string, kind: 'signature' | 'stamp') =>
  get(w.world.app, `/me/print-profile/images/${kind}`, cookie);
export const removeImage = (
  w: DayWorld,
  cookie: string,
  kind: 'signature' | 'stamp',
  version: number,
) =>
  w.world.app.app.inject({
    method: 'DELETE',
    url: `/me/print-profile/images/${kind}?expectVersion=${String(version)}`,
    headers: { cookie },
  });

/** The id of a signature or a stamp just sent. */
export const sentImage = async (w: DayWorld, cookie: string, purpose: 'signature' | 'stamp') =>
  (
    await committed(w.world.app, cookie, {
      bytes: await photographed(),
      mime: 'image/jpeg',
      purpose,
    })
  ).fileId;
export const sentLogo = async (w: DayWorld, cookie: string) =>
  committed(w.world.app, cookie, {
    bytes: await signed().png().toBuffer(),
    mime: 'image/png',
    purpose: 'logo',
  });

export const layoutRows = (tenantId: string) =>
  db()
    .select()
    .from(printLayout)
    .where(eq(printLayout.tenantId, tenantId))
    .orderBy(asc(printLayout.kind), asc(printLayout.version));

export const auditOf = (
  tenantId: string,
  event:
    | 'clinic.print_settings_changed'
    | 'clinical.print_profile_changed'
    | 'clinical.print_image_removed',
) =>
  db()
    .select()
    .from(auditEvent)
    .where(and(eq(auditEvent.tenantId, tenantId), eq(auditEvent.event, event)))
    .orderBy(asc(auditEvent.at));
