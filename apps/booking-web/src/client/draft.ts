'use client';
// What a patient typed, kept on their own device while they book (slice A-11a-05, spec A-11a criterion
// 32; gap 3): a browser closed for the code goes on from the same step. It is read for an
// hour at most, and erased when the booking is made, on sign-out and by the next visit after that hour; it never leaves the device by itself.
import type { Hold, PhoneProof } from '@shifa/contracts';
import { blankWho, type Who } from './who.ts';

export type Step = 'time' | 'who' | 'phone' | 'inApp' | 'code' | 'review';
export type Pick = { startsAt: string } | { date: string; shiftId: string };

export interface Draft {
  /** The doctor and branch it is of. */
  place: string;
  /** The link it began from: another link begins again, with the names typed. */
  link: string;
  step: Step;
  typeId: string | null;
  pick: Pick | null;
  hold: Hold | null;
  who: Who;
  whoDone: boolean;
  phone: string;
  /** The version of the privacy text it was given for. */
  agreed: number | null;
  proof: PhoneProof | null;
  /** Of the booking to come: the same through every retry. */
  id: string;
  /** Sent, its answer not seen yet. */
  sent: boolean;
  /** When it began: it is kept for an hour of this. */
  since: number;
}

const KEY = 'shifa.booking';
const KEEP = 60 * 60_000;

/** Private windows and full devices refuse to keep anything: the booking goes on without. */
export function storage<T>(use: (at: Storage) => T): T | undefined {
  try {
    return use(window.localStorage);
  } catch {
    return undefined;
  }
}

export function readDraft(): Draft | null {
  const kept = storage((s) => s.getItem(KEY));
  if (!kept) return null;
  try {
    const draft = JSON.parse(kept) as Draft;
    if (Date.now() - draft.since < KEEP && typeof draft.id === 'string') return draft;
  } catch {
    // Written by an older page: begin again.
  }
  clearDraft();
  return null;
}

export function saveDraft(draft: Draft): void {
  storage((s) => {
    s.setItem(KEY, JSON.stringify(draft));
  });
}

export function clearDraft(): void {
  storage((s) => {
    s.removeItem(KEY);
  });
}

/** Signed out: nothing of the account stays on the device. */
export function forgetAll(): void {
  clearDraft();
  keepSignIn(null);
}

const SIGN_IN = 'shifa.signIn';
export interface SignIn {
  phone: string;
  proof: PhoneProof;
}

/** The proof «مواعيدي» waits for: a browser closed for WhatsApp finds it again. */
export function keepSignIn(signIn: SignIn | null): void {
  storage((s) => {
    if (signIn === null) s.removeItem(SIGN_IN);
    else s.setItem(SIGN_IN, JSON.stringify(signIn));
  });
}

export function readSignIn(): SignIn | null {
  const kept = storage((s) => s.getItem(SIGN_IN));
  if (!kept) return null;
  try {
    const signIn = JSON.parse(kept) as SignIn;
    if (Date.parse(signIn.proof.expiresAt) > Date.now()) return signIn;
  } catch {
    // Written by an older page.
  }
  keepSignIn(null);
  return null;
}

export const isSamePick = (a: Pick | null, b: Pick | null): boolean =>
  JSON.stringify(a) === JSON.stringify(b);

export const newDraft = (of: { place: string; link: string; id: string }): Draft => ({
  ...of,
  step: 'time',
  typeId: null,
  pick: null,
  hold: null,
  who: blankWho(),
  whoDone: false,
  phone: '',
  agreed: null,
  proof: null,
  sent: false,
  since: Date.now(),
});

/** «احجز مرة ثانية»: the person of a past appointment, for the next booking on this device. */
export function rememberPerson(personId: string | null, id: string): void {
  // What was sent and not answered is found first.
  if (personId === null || readDraft()?.sent) return;
  const draft = newDraft({ place: '', link: '', id });
  saveDraft({ ...draft, who: { ...draft.who, choice: personId } });
}
