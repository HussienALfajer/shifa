// What the app asks before anything else (spec A-11b criterion 34; slice A-11b-04; the screen contract's
// `A11bSystem`): the oldest version the server answers, the newest, and whether it is being worked on.
import { z } from 'zod';
import { defineContract } from './define.ts';

const Version = z.string().regex(/^\d{1,4}\.\d{1,4}\.\d{1,4}$/);

export const AppPlatform = z.enum(['android']).meta({ id: 'AppPlatform' });
export const AppConfigQuery = z
  .object({ platform: AppPlatform, version: Version })
  .meta({ id: 'AppConfigQuery' });
export const AppConfig = z
  .object({
    /** An older one gets 426 `app_too_old` on every `/patient` route. */
    oldest: Version,
    latest: Version,
    /** Null unless the service is stopped for work. */
    maintenanceUntil: z.iso.datetime().nullable(),
    supportPhone: z.string().nullable(),
    /** The lowest Android API level the newest version runs on. */
    minSdk: z.int().min(1).optional(),
  })
  .meta({ id: 'AppConfig' });
export type AppConfig = z.infer<typeof AppConfig>;

export const publicAppConfig = defineContract({
  operationId: 'publicAppConfig',
  method: 'GET',
  path: '/public/app-config',
  summary: 'The oldest and newest version of the app, and whether the service is stopped for work',
  public: true,
  request: { query: AppConfigQuery },
  responses: { 200: AppConfig },
});
