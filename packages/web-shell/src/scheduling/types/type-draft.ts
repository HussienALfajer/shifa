// The appointment type form's draft (slice A-04-08 part 2; `A04Types` rows "Add, edit" and "Limits
// removed"; criterion 3; gaps 30, 31): what the form holds, its checks before sending (the
// contract's ranges, a name, a doctor when «أطباء بعينهم»), the add's body, the edit's body (only
// what changed, with the stamp the form read), and the preview's body when an edit removes a doctor
// or a room the type had (gap 31).
import type { Schemas } from '@shifa/api-client-ts';
import { SCHEDULING_RULES } from '@shifa/contracts';

export type AppointmentType = Schemas['AppointmentType'];
export type BookingColour = Schemas['BookingColour'];
type CreateBody = Schemas['CreateAppointmentTypeRequest'];
type UpdateBody = Schemas['UpdateAppointmentTypeRequest'];
type PreviewBody = Schemas['TypePreviewRequest'];

export interface TypeDraft {
  name: string;
  durationMinutes: number | null;
  bufferMinutes: number | null;
  colour: BookingColour;
  /** «كل الأطباء» (and whoever joins later): `doctorIds` null. */
  allDoctors: boolean;
  doctorIds: string[];
  roomIds: string[];
}

export type TypeField = 'name' | 'durationMinutes' | 'bufferMinutes' | 'doctorIds';

export function newTypeDraft(colour: BookingColour = 'teal'): TypeDraft {
  return {
    name: '',
    durationMinutes: 20,
    bufferMinutes: 0,
    colour,
    allDoctors: true,
    doctorIds: [],
    roomIds: [],
  };
}

export function typeDraftOf(t: AppointmentType): TypeDraft {
  return {
    name: t.name,
    durationMinutes: t.durationMinutes,
    bufferMinutes: t.bufferMinutes,
    colour: t.colour,
    allDoctors: t.doctorIds === null,
    doctorIds: [...(t.doctorIds ?? [])],
    roomIds: [...t.roomIds],
  };
}

const within = (n: number | null, min: number, max: number) =>
  n !== null && Number.isInteger(n) && n >= min && n <= max;

/** `required` or `range` per field; empty when the draft may be sent. */
export function checkTypeDraft(d: TypeDraft): Map<TypeField, string> {
  const found = new Map<TypeField, string>();
  const name = d.name.trim();
  if (name === '') found.set('name', 'required');
  else if (name.length > SCHEDULING_RULES.nameMax) found.set('name', 'range');
  if (d.durationMinutes === null) found.set('durationMinutes', 'required');
  else if (!within(d.durationMinutes, SCHEDULING_RULES.durationMin, SCHEDULING_RULES.durationMax)) {
    found.set('durationMinutes', 'range');
  }
  if (d.bufferMinutes === null) found.set('bufferMinutes', 'required');
  else if (!within(d.bufferMinutes, 0, SCHEDULING_RULES.bufferMax)) {
    found.set('bufferMinutes', 'range');
  }
  if (!d.allDoctors && d.doctorIds.length === 0) found.set('doctorIds', 'required');
  return found;
}

const doctorsOf = (d: TypeDraft): string[] | null => (d.allDoctors ? null : [...d.doctorIds]);

export function createTypeBody(d: TypeDraft): CreateBody {
  return {
    name: d.name.trim(),
    durationMinutes: d.durationMinutes ?? 0,
    bufferMinutes: d.bufferMinutes ?? 0,
    colour: d.colour,
    doctorIds: doctorsOf(d),
    roomIds: [...d.roomIds],
  };
}

const sameSet = (a: readonly string[] | null, b: readonly string[] | null) =>
  a === null || b === null ? a === b : a.length === b.length && a.every((x) => b.includes(x));

/** Only the fields the edit changed, and the stamp the form read. */
export function updateTypeBody(d: TypeDraft, t: AppointmentType): UpdateBody {
  const body = createTypeBody(d);
  return {
    ...(body.name !== t.name ? { name: body.name } : {}),
    ...(body.durationMinutes !== t.durationMinutes
      ? { durationMinutes: body.durationMinutes }
      : {}),
    ...(body.bufferMinutes !== t.bufferMinutes ? { bufferMinutes: body.bufferMinutes } : {}),
    ...(body.colour !== t.colour ? { colour: body.colour } : {}),
    ...(sameSet(body.doctorIds, t.doctorIds) ? {} : { doctorIds: body.doctorIds }),
    ...(sameSet(body.roomIds, t.roomIds) ? {} : { roomIds: body.roomIds }),
    expectedUpdatedAt: t.updatedAt,
  };
}

/** Whether the edit changes the length a booking of the type takes (gap 30). */
export const lengthChanged = (d: TypeDraft, t: AppointmentType): boolean =>
  d.durationMinutes !== t.durationMinutes || d.bufferMinutes !== t.bufferMinutes;

/**
 * The preview's body when the edit removes a doctor (or limits «كل الأطباء» to some) or a room
 * the type had; null when it only adds or keeps them (nothing can stop fitting).
 */
export function limitsRemoved(d: TypeDraft, t: AppointmentType): PreviewBody | null {
  const doctorIds = doctorsOf(d);
  // «أطباء بعينهم» with none chosen yet is refused before sending: nothing to preview (review N4).
  if (doctorIds !== null && doctorIds.length === 0) return null;
  const lostDoctor =
    doctorIds !== null &&
    (t.doctorIds === null || t.doctorIds.some((id) => !doctorIds.includes(id)));
  const lostRoom = t.roomIds.some((id) => !d.roomIds.includes(id));
  // A type that had no room and now has some limits where its bookings may sit too.
  const roomAdded = t.roomIds.length === 0 && d.roomIds.length > 0;
  if (!lostDoctor && !lostRoom && !roomAdded) return null;
  return { doctorIds, roomIds: [...d.roomIds] };
}

/** The form field a 400's issue path names (`body.durationMinutes`). */
export function typeFieldOf(path: string): TypeField | null {
  const field = path.replace(/^body\./, '').split('.')[0];
  return field === 'name' ||
    field === 'durationMinutes' ||
    field === 'bufferMinutes' ||
    field === 'doctorIds'
    ? field
    : null;
}
