'use client';
// Deleting an account on the platform's own page, without the app (slice A-11b-06, spec A-11b criterion
// 69; drawing `A11bDelete`). The number is proven first, by a WhatsApp message or at a reception, and
// only then does the page say whether it has an account. The proof opens no session. The device keeps
// it for an hour at most, so a browser closed for WhatsApp goes on from the same step. A number that a
// reception alone confirmed waits a day (ADR-0069): then its id stays until the server's last moment,
// without the number.
import type {
  DeletionAppointments,
  PhoneProof,
  ReceptionCode,
  WebDeletion,
} from '@shifa/contracts';
import { type ReactNode, useEffect, useEffectEvent, useState } from 'react';
import { call, deviceTime, newId, type Refusal } from './call.ts';
import { storage } from './draft.ts';
import { type Trouble, troubleOf } from './refusals.ts';

const KEY = 'shifa.deletion';
const KEEP = 60 * 60_000;
const POLL = 3000;
/** While it waits a day. */
const SELDOM = 60_000;

interface Kept {
  phone: string;
  proof: PhoneProof;
  /** WhatsApp was opened once: the page waits for its message. */
  opened: boolean;
  /** The same through every retry of the deletion. */
  commandId: string;
  since: number;
  /** Of one that waits a day: until when it can be confirmed. */
  until?: number;
}

function readKept(): Kept | null {
  const text = storage((s) => s.getItem(KEY));
  if (!text) return null;
  try {
    const kept = JSON.parse(text) as Kept;
    const until = kept.until ?? kept.since + KEEP;
    if (Date.now() < until && typeof kept.proof.id === 'string') return kept;
  } catch {
    // Written by an older page: begin again.
  }
  keep(null);
  return null;
}

function keep(kept: Kept | null): void {
  storage((s) => {
    if (kept === null) s.removeItem(KEY);
    else s.setItem(KEY, JSON.stringify(kept));
  });
}

export type DeletionView =
  | 'loading'
  | 'start'
  | 'code'
  | 'wait'
  | 'claim'
  | 'expired'
  | 'birth'
  | 'stop'
  | 'appointments'
  | 'held'
  | 'refused'
  | 'failed'
  | 'done'
  | 'none';

/** `failed`: the server says it has not begun. `unsure`: nobody could be asked. */
export type Failed = 'failed' | 'unsure';
/** `stopped`: three papers that did not match today. */
export type DeletionTrouble = Trouble | { kind: 'stopped' };

const isOver = (error: Refusal, status: number): boolean =>
  status === 404 || status === 410 || error.code === 'proof_expired';

/** What the proof's own state and the server's next step ask for. */
function viewOf(
  kept: Kept | null,
  read: WebDeletion | null,
  claim: ReceptionCode | null,
): DeletionView {
  if (kept === null) return 'start';
  switch (read?.next ?? null) {
    case 'done':
      return 'done';
    case 'no_account':
      return 'none';
    case 'appointments':
    case 'confirm':
      return 'appointments';
    case 'waiting':
      return 'held';
    case 'stopped':
      return 'refused';
    case 'birth_year':
      return 'birth';
    case 'reception':
      return claim === null ? 'stop' : 'claim';
    case null:
  }
  if (read?.state === 'expired') return 'expired';
  if (claim !== null) return 'claim';
  // Only a reception proves a number that has no message to send.
  if (kept.proof.code === null) return 'expired';
  return kept.opened ? 'wait' : 'code';
}

export function useDeletion() {
  const [kept, setKept] = useState<Kept | null>(null);
  const [read, setRead] = useState<WebDeletion | null>(null);
  const [claim, setClaim] = useState<ReceptionCode | null>(null);
  const [claimOver, setClaimOver] = useState(false);
  const [phone, setPhone] = useState('');
  const [trouble, setTrouble] = useState<DeletionTrouble | null>(null);
  const [failed, setFailed] = useState<Failed | null>(null);
  const [busy, setBusy] = useState(false);
  /** Back on the page: where it stands is asked first, and shown as kept when nobody answers. */
  const [returning, setReturning] = useState(false);
  const id = kept?.proof.id;

  const save = (next: Kept | null) => {
    keep(next);
    setKept(next);
  };
  useEffect(() => {
    const found = readKept();
    if (found === null) return;
    setReturning(true);
    setKept(found);
    setPhone(found.phone);
  }, []);

  const expire = () => {
    setClaim(null);
    setRead(
      (old) =>
        ({
          birthYearOf: null,
          attemptsLeft: null,
          opensAt: null,
          plan: null,
          deletion: null,
          expiresAt: new Date().toISOString(),
          ...old,
          state: 'expired',
          next: null,
        }) satisfies WebDeletion,
    );
  };
  const take = (next: WebDeletion) => {
    // Kept meanwhile, by a sign-in with the number: this deletion is over.
    if (next.next === 'done' && next.deletion === null) {
      again();
      return;
    }
    setRead(next);
    if (next.next !== null && next.next !== 'reception') setClaim(null);
    // Nothing of a person is left on a computer others use.
    if (next.next === 'done' && kept !== null) save({ ...kept, phone: '' });
    if (next.next === 'waiting' && kept !== null) {
      save({ ...kept, phone: '', until: deviceTime(next.expiresAt) });
    }
  };

  // Read every three seconds while something outside this page is waited for, and at once on return.
  const unproven = (read?.next ?? null) === null;
  const isHeld = read?.next === 'waiting';
  const waits =
    kept !== null && read?.state !== 'expired' && (unproven || isHeld || claim !== null);
  const onRead = useEffectEvent((next: WebDeletion) => {
    take(next);
  });
  const onGone = useEffectEvent(expire);
  const onTick = useEffectEvent(() => {
    if (claim !== null && deviceTime(claim.expiresAt) <= Date.now()) {
      setClaim(null);
      setClaimOver(true);
    }
  });
  useEffect(() => {
    if (id === undefined || !waits) return;
    let left = false;
    let asking = false;
    const ask = async () => {
      if (asking || document.visibilityState === 'hidden') return;
      asking = true;
      const answer = await call<WebDeletion>('GET', `/public/account-deletion/${id}`);
      asking = false;
      if (left) return;
      setReturning(false);
      if (answer.kind === 'ok') onRead(answer.data);
      else if (answer.kind === 'refused' && answer.status === 404) onGone();
      onTick();
    };
    void ask();
    const timer = setInterval(() => void ask(), isHeld ? SELDOM : POLL);
    const back = () => void ask();
    document.addEventListener('visibilitychange', back);
    return () => {
      left = true;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', back);
    };
  }, [id, waits, isHeld]);

  const clear = () => {
    setTrouble(null);
    setFailed(null);
    setClaimOver(false);
  };
  const refuse = (status: number, error: Refusal) => {
    if (isOver(error, status)) expire();
    else if (error.code === 'claim_stopped') setTrouble({ kind: 'stopped' });
    else setTrouble(troubleOf(status, error));
  };
  /** One request at a time: the buttons wait, and a second press sends nothing. */
  const doing = async (work: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    clear();
    await work();
    setBusy(false);
  };

  const askClaim = async (of: string, identity: boolean) => {
    const answer = await call<ReceptionCode>(
      'POST',
      `/public/account-deletion/${of}/${identity ? 'identity-claim' : 'claim'}`,
    );
    if (answer.kind === 'ok') setClaim(answer.data);
    else if (answer.kind === 'lost') setTrouble({ kind: 'lost' });
    else refuse(answer.status, answer.error);
  };

  const start = (way?: 'reception') =>
    doing(async () => {
      const answer = await call<PhoneProof>('POST', '/public/account-deletion', {
        phone,
        ...(way === undefined ? {} : { way }),
      });
      if (answer.kind === 'lost') setTrouble({ kind: 'lost' });
      else if (answer.kind === 'refused') {
        setTrouble(
          answer.status === 400 ? { kind: 'badPhone' } : troubleOf(answer.status, answer.error),
        );
      } else {
        const proof = answer.data;
        setRead(null);
        setClaim(null);
        save({ phone, proof, opened: false, commandId: newId(), since: Date.now() });
        if (way === 'reception') await askClaim(proof.id, false);
      }
    });

  const again = () => {
    clear();
    save(null);
    setRead(null);
    setClaim(null);
  };
  const shown = (): DeletionView => {
    if (returning) return 'loading';
    if (failed !== null) return 'failed';
    // An identity's code is asked for again from «يلزم أن تمرّ بالاستقبال».
    if (claimOver && unproven) return 'expired';
    return viewOf(kept, read, claim);
  };

  return {
    phone,
    setPhone,
    proof: kept?.proof ?? null,
    read,
    claim,
    trouble,
    busy,
    failed,
    view: shown(),
    start,
    /** WhatsApp is in front now; the page waits behind it. */
    opened: () => {
      if (kept !== null && !kept.opened) save({ ...kept, opened: true });
    },
    showClaim: () =>
      doing(async () => {
        if (id !== undefined) await askClaim(id, read?.next === 'reception');
      }),
    hideClaim: () => {
      clear();
      setClaim(null);
      // Nothing to send instead: the number is asked for again.
      if (kept?.proof.code === null && unproven) again();
    },
    /** The way that was chosen before, with a new code. */
    newCode: () => start(kept?.proof.code === null ? 'reception' : undefined),
    /** True for a year that does not fit, with tries left or without. */
    birthYear: async (year: number): Promise<boolean> => {
      let wrong = false;
      await doing(async () => {
        if (id === undefined) return;
        const answer = await call<WebDeletion>(
          'POST',
          `/public/account-deletion/${id}/birth-year`,
          { year },
        );
        if (answer.kind === 'ok') take(answer.data);
        else if (answer.kind === 'lost') setTrouble({ kind: 'lost' });
        else if (answer.error.code === 'year_wrong') {
          const attemptsLeft = answer.error.attemptsLeft ?? 0;
          const next = attemptsLeft === 0 ? 'reception' : 'birth_year';
          setRead((old) => old && { ...old, attemptsLeft, next });
          wrong = true;
        } else refuse(answer.status, answer.error);
      });
      return wrong;
    },
    confirm: (appointments: DeletionAppointments) =>
      doing(async () => {
        if (kept === null || id === undefined) return;
        const { commandId } = kept;
        const answer = await call<WebDeletion>('POST', `/public/account-deletion/${id}/confirm`, {
          commandId,
          appointments,
        });
        if (answer.kind === 'ok') {
          take(answer.data);
          return;
        }
        if (answer.kind === 'refused' && isOver(answer.error, answer.status)) {
          expire();
          return;
        }
        // It may have begun with its answer lost: the server is asked before anything is said.
        const now = await call<WebDeletion>('GET', `/public/account-deletion/${id}`);
        if (now.kind === 'ok') {
          take(now.data);
          if (now.data.next === 'appointments' || now.data.next === 'confirm') setFailed('failed');
        } else setFailed('unsure');
      }),
    /** From the start with another number, or away from the deletion. */
    again,
  };
}
export type Deletion = ReturnType<typeof useDeletion>;

/** The clinics' own zone: this page belongs to none of them. */
export const ZONE = 'Asia/Damascus';

export interface DeleteRules {
  /** Between asking and being erased. */
  days: number;
  /** A code's. */
  minutes: number;
}
export interface StepProps {
  deletion: Deletion;
  rules: DeleteRules;
  /** What stopped the last press, said above the step's buttons. */
  said: ReactNode;
}
