// «معلوماتي الصحية» and «من فتح ملفي» (spec A-11b criteria 26, 27, 48 to 50; slice A-11b-04; the screen
// contract's `A11bHealth`). What somebody says of a person reaches a clinic only once the account
// agreed for that clinic, and shows there as «ذكره المريض» until a doctor confirms it. An unanswered
// question is not «لا يوجد». Who opened a file is said by role, never by name.
import { z } from 'zod';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';
import { PersonParams } from './patient-family.ts';
import { CalendarDate } from './patient-input.ts';

const Stamp = z.iso.datetime();

export const HEALTH_RULES = { itemsMax: 30, itemMax: 120, openingMonths: 12 } as const;

export const HealthSays = z.enum(['none', 'unknown', 'items']).meta({ id: 'HealthSays' });
/** One item: a plain line, without control, format or line-separator characters. */
const Item = z
  .string()
  .trim()
  .min(1)
  .max(HEALTH_RULES.itemMax)
  .regex(/^[^\p{Cc}\p{Cf}\p{Zl}\p{Zp}]+$/u);
/** «نعم» with what, «لا يوجد» or «لا أعرف». */
export const HealthAnswerInput = z
  .strictObject({ says: HealthSays, items: z.array(Item).max(HEALTH_RULES.itemsMax) })
  .superRefine((value, ctx) => {
    if ((value.says === 'items') !== value.items.length > 0) {
      ctx.addIssue({ code: 'custom', path: ['items'] });
    }
  })
  .meta({ id: 'HealthAnswerInput' });
export type HealthAnswerInput = z.infer<typeof HealthAnswerInput>;
/** `items`: empty unless `says` is `items`. */
export const HealthAnswer = z
  .object({ says: HealthSays, items: z.array(z.string()) })
  .meta({ id: 'HealthAnswer' });
export type HealthAnswer = z.infer<typeof HealthAnswer>;
export const BloodGroup = z
  .enum(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'unknown'])
  .meta({ id: 'BloodGroup' });
export type BloodGroup = z.infer<typeof BloodGroup>;

export const HealthClinic = z
  .object({ clinicId: z.uuid(), name: z.string(), on: z.boolean() })
  .meta({ id: 'HealthClinic' });
export const PersonHealth = z
  .object({
    personId: z.uuid(),
    /** Null: nobody answered yet. */
    allergies: HealthAnswer.nullable(),
    chronic: HealthAnswer.nullable(),
    medicines: HealthAnswer.nullable(),
    blood: BloodGroup.nullable(),
    /** The answers of an adult's own account, once their file is open here. */
    readOnly: z.boolean(),
    updatedAt: Stamp.nullable(),
    /** 0 before the first answer. */
    version: z.int().min(0),
    /** The clinics of this person, with whether they see the answers. */
    sharedWith: z.array(HealthClinic),
    unavailable: z.array(z.string()),
  })
  .meta({ id: 'PersonHealth' });
export type PersonHealth = z.infer<typeof PersonHealth>;

export const SaveHealth = z
  .strictObject({
    commandId: z.uuid(),
    allergies: HealthAnswerInput.nullable(),
    chronic: HealthAnswerInput.nullable(),
    medicines: HealthAnswerInput.nullable(),
    blood: BloodGroup.nullable(),
    expectVersion: z.int().min(0),
  })
  .meta({ id: 'SaveHealth' });
export type SaveHealth = z.infer<typeof SaveHealth>;
export const SaveHealthSharing = z
  .strictObject({ commandId: z.uuid(), clinicId: z.uuid(), on: z.boolean() })
  .meta({ id: 'SaveHealthSharing' });
export type SaveHealthSharing = z.infer<typeof SaveHealthSharing>;

export const patientHealth = defineContract({
  operationId: 'patientHealth',
  method: 'GET',
  path: '/patient/persons/:id/health',
  summary: 'What is said of a person’s health, and which clinics see it',
  request: { params: PersonParams },
  responses: { 200: PersonHealth, 404: ErrorEnvelope },
});

export const patientHealthSave = defineContract({
  operationId: 'patientHealthSave',
  method: 'PUT',
  path: '/patient/persons/:id/health',
  summary: 'Save the answers; clinics that see them get what is new',
  request: { params: PersonParams, body: SaveHealth },
  // 409 `stale`; 403 `forbidden`: an adult's own answers are theirs.
  responses: { 200: PersonHealth, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const patientHealthSharing = defineContract({
  operationId: 'patientHealthSharing',
  method: 'PUT',
  path: '/patient/persons/:id/health/sharing',
  summary: 'Show the answers to a clinic, or stop; what it has stays with it',
  request: { params: PersonParams, body: SaveHealthSharing },
  responses: { 200: PersonHealth, 404: ErrorEnvelope },
});

/** Of several roles, the one the reading needed. */
export const OpeningRole = z
  .enum(['doctor', 'assistant', 'reception', 'owner', 'accountant', 'support'])
  .meta({ id: 'OpeningRole' });
export type OpeningRole = z.infer<typeof OpeningRole>;
export const FileOpening = z
  .object({ day: CalendarDate, role: OpeningRole, clinicName: z.string() })
  .meta({ id: 'FileOpening' });
export type FileOpening = z.infer<typeof FileOpening>;
export const OpeningsQuery = z
  .object({ cursor: z.string().min(1).max(300).optional() })
  .meta({ id: 'OpeningsQuery' });
export const FileOpeningList = z
  .object({
    /** Newest first; one line per role, clinic and day. */
    items: z.array(FileOpening),
    nextCursor: z.string().nullable(),
    unavailable: z.array(z.string()),
  })
  .meta({ id: 'FileOpeningList' });
export type FileOpeningList = z.infer<typeof FileOpeningList>;

export const patientOpenings = defineContract({
  operationId: 'patientOpenings',
  method: 'GET',
  path: '/patient/persons/:id/openings',
  summary: 'Which roles opened the person’s file in the last 12 months, by clinic and day',
  request: { params: PersonParams, query: OpeningsQuery },
  // 404 also while the file is not open.
  responses: { 200: FileOpeningList, 404: ErrorEnvelope },
});
