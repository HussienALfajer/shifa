// Branches (A-01b criterion 9, PLT-03, PLT-04): the owner creates, edits and archives the
// clinic's locations. Hours, prices and cash boxes come with A-04/A-06. An archived branch is
// listed apart and leaves switchers and role pickers; the last active branch stays.
import { z } from 'zod';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';
import { BranchPlace } from './places.ts';
import { GeoPin } from './public-shapes.ts';
import { PUBLIC_RULES, publicText } from './public-text.ts';
import { IanaTimeZone } from './scheduling.ts';

/** A name as typed: 1 to 200 characters, not only spaces. */
const BranchName = z.string().max(200).regex(/\S/);
/** As typed; normalised to E.164 by the server (400 on body.phone when invalid). */
const BranchPhoneInput = z.string().min(1).max(32);
const BranchAddress = z.string().max(300).regex(/\S/);

/**
 * A branch's place (A-02-06): an area only with its city (400 on body.areaId,
 * `area_not_in_city`); an archived place chosen anew answers 409 `place_archived` (one the branch
 * already holds is kept); `null` clears it.
 */
const placeFields = {
  cityId: z.uuid().nullable().optional(),
  areaId: z.uuid().nullable().optional(),
};

/** `returned` carries the platform's note (A-11a criterion 50); the page is not affected. */
export const PlaceCheckState = z
  .enum(['waiting', 'checked', 'returned'])
  .meta({ id: 'PlaceCheckState' });
export const PlaceCheck = z
  .object({ state: PlaceCheckState, note: z.string().nullable() })
  .meta({ id: 'PlaceCheck' });
export type PlaceCheck = z.infer<typeof PlaceCheck>;

export const Branch = z
  .object({
    id: z.uuid(),
    name: z.string(),
    address: z.string().nullable(),
    /** E.164. */
    phone: z.string().nullable(),
    archivedAt: z.iso.datetime().nullable(),
    /** Active members with a role in this branch (tenant-wide roles not counted). */
    memberCount: z.int().min(0),
    /** Its city and area (A-02-06), each null when not chosen («لم تُحدَّد المدينة»). */
    city: BranchPlace.nullable(),
    area: BranchPlace.nullable(),
    /**
     * Its IANA zone (A-04 criterion 1; `Asia/Damascus` by default): every time of the branch is
     * shown and computed in it.
     */
    timeZone: z.string(),
    /** Its last save: the edit's `expectedUpdatedAt` (A-04-02). */
    updatedAt: z.iso.datetime(),
    /** On the public page (A-11a-02): its place on the map, a landmark near it, the phone shown. */
    pin: GeoPin.nullable(),
    landmark: z.string().nullable(),
    /** E.164. */
    publicPhone: z.string().nullable(),
    /** What the platform found of its place; null while nothing was sent. */
    placeCheck: PlaceCheck.nullable(),
  })
  .meta({ id: 'Branch' });
export type Branch = z.infer<typeof Branch>;

export const BranchList = z
  .object({ active: z.array(Branch), archived: z.array(Branch) })
  .meta({ id: 'BranchList' });
export type BranchList = z.infer<typeof BranchList>;

export const CreateBranchRequest = z
  .object({
    name: BranchName,
    address: BranchAddress.nullable().optional(),
    phone: BranchPhoneInput.nullable().optional(),
    ...placeFields,
    /** Left out: `Asia/Damascus`. */
    timeZone: IanaTimeZone.optional(),
  })
  .meta({ id: 'CreateBranchRequest' });
export type CreateBranchRequest = z.infer<typeof CreateBranchRequest>;

/**
 * Only the fields given change; `null` clears the address or phone. `expectedUpdatedAt` (A-04-02,
 * optional so earlier forms keep working): the branch's `updatedAt` the form read; 409 `stale`
 * when someone saved since.
 */
export const UpdateBranchRequest = z
  .object({
    name: BranchName.optional(),
    address: BranchAddress.nullable().optional(),
    phone: BranchPhoneInput.nullable().optional(),
    ...placeFields,
    timeZone: IanaTimeZone.optional(),
    /**
     * For the public page (A-11a-02); null clears each. A changed address, landmark or pin shows
     * at once and joins the platform's queue. A landmark takes no link and no number.
     */
    pin: GeoPin.nullable().optional(),
    landmark: publicText(PUBLIC_RULES.landmarkMax).nullable().optional(),
    publicPhone: BranchPhoneInput.nullable().optional(),
    expectedUpdatedAt: z.iso.datetime().optional(),
  })
  .meta({ id: 'UpdateBranchRequest' });
export type UpdateBranchRequest = z.infer<typeof UpdateBranchRequest>;

export const ArchivedMember = z
  .object({ id: z.uuid(), name: z.string() })
  .meta({ id: 'ArchivedMember' });

/** Before archiving: is it the last active branch, and whose sessions end (criterion 4). */
export const ArchiveBranchPreview = z
  .object({ lastBranch: z.boolean(), members: z.array(ArchivedMember) })
  .meta({ id: 'ArchiveBranchPreview' });
export type ArchiveBranchPreview = z.infer<typeof ArchiveBranchPreview>;

export const BranchIdParams = z.object({ id: z.uuid() }).meta({ id: 'BranchIdParams' });

export const branchesList = defineContract({
  operationId: 'branchesList',
  method: 'GET',
  path: '/branches',
  summary: 'The clinic’s active and archived branches',
  responses: { 200: BranchList },
});

export const branchesCreate = defineContract({
  operationId: 'branchesCreate',
  method: 'POST',
  path: '/branches',
  summary: 'Add a branch',
  request: { body: CreateBranchRequest },
  // 400 `validation_failed`: an empty name, an invalid phone, an unknown place or an area outside
  // its city; 409 `limit_reached` (the branch limit, with `limitReached`; A-02-03) or
  // `place_archived` (with `place`; A-02-06).
  responses: { 201: Branch, 400: ErrorEnvelope, 409: ErrorEnvelope },
});

export const branchesUpdate = defineContract({
  operationId: 'branchesUpdate',
  method: 'PATCH',
  path: '/branches/:id',
  summary: 'Rename a branch or change its address, phone, city and area',
  request: { params: BranchIdParams, body: UpdateBranchRequest },
  // 400 `validation_failed` (an unknown zone: reason `time_zone`); 409 `branch_archived`,
  // `place_archived` (with `place`) or `stale` (A-04-02).
  responses: { 200: Branch, 400: ErrorEnvelope, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const branchesArchivePreview = defineContract({
  operationId: 'branchesArchivePreview',
  method: 'GET',
  path: '/branches/:id/archive-preview',
  summary: 'Whether a branch can be archived and whose sessions would end',
  request: { params: BranchIdParams },
  responses: { 200: ArchiveBranchPreview, 404: ErrorEnvelope },
});

export const branchesArchive = defineContract({
  operationId: 'branchesArchive',
  method: 'POST',
  path: '/branches/:id/archive',
  summary: 'Archive a branch; members left without an active branch are signed out here',
  request: { params: BranchIdParams },
  // 409 `last_branch` or `branch_archived`.
  responses: { 200: Branch, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

/**
 * OD-105: the branch returns to switchers and role pickers; the roles that pointed at it stand
 * again (sessions the archive ended stay ended). 409 `branch_not_archived`; `limit_reached` (the
 * branch limit, A-02-03).
 */
export const branchesRestore = defineContract({
  operationId: 'branchesRestore',
  method: 'POST',
  path: '/branches/:id/restore',
  summary: 'Restore an archived branch',
  request: { params: BranchIdParams },
  responses: { 200: Branch, 404: ErrorEnvelope, 409: ErrorEnvelope },
});
