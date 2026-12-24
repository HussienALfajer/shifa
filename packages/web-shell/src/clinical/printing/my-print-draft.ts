// What a doctor changed on «طباعتي» (slice A-08-08; spec A-08 criteria 30, 31): the fields typed, and the
// pictures sent but not saved, with how each looks as it was sent and cleaned.
import type { Schemas } from '@shifa/api-client-ts';
import type { ImageKind, PrintProfile } from './data.ts';

type Previews = Schemas['SigningPreviews'];

export interface NewImage {
  fileId: string;
  clean: boolean;
  previews: Previews;
}

export interface MyDraft
  extends Partial<
    Pick<PrintProfile, 'title' | 'specialty' | 'licenceKind' | 'licence' | 'defaultSigning'>
  > {
  signature?: NewImage;
  stamp?: NewImage;
}

export const NOTHING: MyDraft = {};

const words = (value: string | null) => {
  const kept = value?.trim() ?? '';
  return kept === '' ? null : kept;
};

/** The profile with the draft over it; without a signature the hand signs. */
export function merged(read: PrintProfile, draft: MyDraft) {
  const { signature, stamp, ...typed } = draft;
  const of = (kind: ImageKind, sent: NewImage | undefined) =>
    sent === undefined ? read[kind] : { fileId: sent.fileId, clean: sent.clean };
  const next = {
    ...read,
    ...typed,
    signature: of('signature', signature),
    stamp: of('stamp', stamp),
  };
  return next.signature === null ? { ...next, defaultSigning: 'hand' as const } : next;
}

export const isDirty = (read: PrintProfile, draft: MyDraft): boolean => {
  const next = merged(read, draft);
  return (
    draft.signature !== undefined ||
    draft.stamp !== undefined ||
    next.title !== read.title ||
    words(next.specialty) !== read.specialty ||
    next.licenceKind !== read.licenceKind ||
    words(next.licence) !== read.licence ||
    next.defaultSigning !== read.defaultSigning
  );
};

export const without = (draft: MyDraft, ...keys: (keyof MyDraft)[]): MyDraft =>
  Object.fromEntries(Object.entries(draft).filter(([key]) => !keys.includes(key as keyof MyDraft)));

/** Null while the specialty is missing. */
export function bodyOf(
  read: PrintProfile,
  draft: MyDraft,
): Schemas['SavePrintProfileRequest'] | null {
  const next = merged(read, draft);
  const specialty = words(next.specialty);
  if (specialty === null) return null;
  return {
    expectVersion: read.version,
    title: next.title,
    specialty,
    licenceKind: next.licenceKind,
    licence: words(next.licence),
    defaultSigning: next.defaultSigning,
    // One left out stays as it is.
    ...(draft.signature === undefined || next.signature === null
      ? {}
      : { signature: next.signature }),
    ...(draft.stamp === undefined || next.stamp === null ? {} : { stamp: next.stamp }),
  };
}
