// «طباعتي» (spec A-08 criteria 30, 31, 53; OD-262; slice A-08-02; the screen contract's rows): what
// the signed-in doctor is printed as in the active clinic, and their own signature and stamp. Only
// they read or change it: not the owner, not another doctor, not a support session.
// A picture is sent by the upload protocol (`files.ts`, purposes `signature` and `stamp`), whose
// commit answers what it looks like cleaned; the save takes the file and which of the two to print.
import { z } from 'zod';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';
import { PRINT_RULES } from './print-settings-shapes.ts';

/** «د.» or «أ.د.». */
export const DoctorTitle = z.enum(['dr', 'prof_dr']).meta({ id: 'DoctorTitle' });
/** Which number it is: the label printed before it. */
export const LicenceKind = z.enum(['licence', 'syndicate']).meta({ id: 'LicenceKind' });
/** The hand space, or the picture of the signature with or without the stamp. */
export const SigningChoice = z.enum(['hand', 'image']).meta({ id: 'SigningChoice' });
export type SigningChoice = z.infer<typeof SigningChoice>;
export const SigningImageKind = z.enum(['signature', 'stamp']).meta({ id: 'SigningImageKind' });
export type SigningImageKind = z.infer<typeof SigningImageKind>;

/** `clean`: printed cropped and without the paper's colour, or as it was sent. */
export const SigningImage = z
  .object({ fileId: z.uuid(), clean: z.boolean() })
  .meta({ id: 'SigningImage' });
export type SigningImage = z.infer<typeof SigningImage>;

export const PrintProfile = z
  .object({
    /** As the clinic's team record has it; not changed here (gap 20). */
    name: z.string(),
    title: DoctorTitle,
    /** Null before the first save only. */
    specialty: z.string().nullable(),
    licenceKind: LicenceKind,
    licence: z.string().nullable(),
    signature: SigningImage.nullable(),
    stamp: SigningImage.nullable(),
    defaultSigning: SigningChoice,
    /** 0 before the first save. */
    version: z.int().min(0),
  })
  .meta({ id: 'PrintProfile' });
export type PrintProfile = z.infer<typeof PrintProfile>;

const typed = (max: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(max)
    .refine((t) => !/\p{Cc}/u.test(t));

export const SavePrintProfileRequest = z
  .strictObject({
    expectVersion: z.int().min(0),
    title: DoctorTitle,
    specialty: typed(PRINT_RULES.specialtyMax),
    licenceKind: LicenceKind,
    licence: typed(PRINT_RULES.licenceMax).nullable(),
    defaultSigning: SigningChoice,
    /** A new picture, or the one there is with the other choice of `clean`; absent: as it is. */
    signature: SigningImage.optional(),
    stamp: SigningImage.optional(),
  })
  .meta({ id: 'SavePrintProfileRequest' });
export type SavePrintProfileRequest = z.infer<typeof SavePrintProfileRequest>;

export const SigningImageParams = z
  .object({ kind: SigningImageKind })
  .meta({ id: 'SigningImageParams' });
export const RemoveSigningImageQuery = z
  .object({ expectVersion: z.coerce.number().int().min(1) })
  .meta({ id: 'RemoveSigningImageQuery' });

export const mePrintProfile = defineContract({
  operationId: 'mePrintProfile',
  method: 'GET',
  path: '/me/print-profile',
  summary: 'What the signed-in doctor is printed as in the active clinic',
  responses: { 200: PrintProfile },
});

export const mePrintProfileSave = defineContract({
  operationId: 'mePrintProfileSave',
  method: 'PUT',
  path: '/me/print-profile',
  summary: 'Save one’s title, specialty, number, pictures and default way of signing',
  // 409 `stale`; 400 `validation_failed` (`no_signature_image`); 404 `file_not_found` (no picture
  // of that kind just sent by the member).
  request: { body: SavePrintProfileRequest },
  responses: { 200: PrintProfile, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const mePrintImage = defineContract({
  operationId: 'mePrintImage',
  method: 'GET',
  path: '/me/print-profile/images/:kind',
  summary: 'One’s own signature or stamp as it is printed',
  // 404 to whoever does not write notes, a support session included.
  request: { params: SigningImageParams },
  produces: ['image/png'],
  responses: { 200: null, 404: ErrorEnvelope, 503: ErrorEnvelope },
});

export const mePrintImageRemove = defineContract({
  operationId: 'mePrintImageRemove',
  method: 'DELETE',
  path: '/me/print-profile/images/:kind',
  summary: 'Remove one’s signature or stamp at once; without a signature one signs by hand',
  // 404: there is none; 409 `stale`. Issued documents keep theirs.
  request: { params: SigningImageParams, query: RemoveSigningImageQuery },
  responses: { 200: PrintProfile, 404: ErrorEnvelope, 409: ErrorEnvelope },
});
