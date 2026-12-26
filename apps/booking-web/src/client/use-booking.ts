'use client';
// A booking from its first step to its result (slice A-11a-05, spec A-11a criteria 16 to 26, 32 to 35):
// where it stands, what is kept on the device and what each press asks of the API. The steps only
// draw it.
import type {
  BookedAppointment,
  BookingReview,
  Hold,
  MyAppointment,
  MyAppointmentDetail,
  PatientSession,
  PatientSignIn,
  PhoneProof,
  PrivacyText,
} from '@shifa/contracts';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { bookHref, isInApp } from '../lib/links.ts';
import { beginning } from './beginning.ts';
import { type Answer, call, deviceTime, newId, type Refusal } from './call.ts';
import { clearDraft, type Draft, isSamePick, type Pick, type Step, saveDraft } from './draft.ts';
import { usePhase } from './phase.ts';
import { type Stop, stopOf, type Trouble, troubleOf } from './refusals.ts';
import type { Shop } from './shop.ts';
import { blankWho, savedOf, whomOf } from './who.ts';

const isLive = (hold: Hold | null): hold is Hold =>
  hold?.state === 'held' && deviceTime(hold.until) > Date.now();
const isOpen = (proof: PhoneProof | null): boolean =>
  proof !== null && deviceTime(proof.expiresAt) > Date.now();

/** Still to come, or waits for the clinic's answer: the others are over and say nothing of a next one. */
const stands = ({ state }: MyAppointment): boolean =>
  state === 'confirmed' || state === 'moved_by_clinic' || state === 'waiting_approval';

/** `closed`: nobody is signed in to ask, so the question waits for the sign-in. */
type Outcome = 'booked' | 'not' | 'unknown' | 'closed';

export type Booking = ReturnType<typeof useBooking>;

export function useBooking(shop: Shop) {
  const [draft, setDraft] = useState<Draft | null>(null);
  const [session, setSession] = useState<PatientSession | null>(null);
  const [version, setVersion] = useState(shop.privacyVersion);
  const [stop, setStop] = useState<Stop | null>(null);
  const [trouble, setTrouble] = useState<Trouble | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [booked, setBooked] = useState<BookedAppointment | null>(null);
  // What the handlers read after an answer: the draft and session as they are then.
  const latest = useRef<{ draft: Draft | null; session: PatientSession | null }>({
    draft: null,
    session: null,
  });

  const update = (change: Partial<Draft>) => {
    const { current } = latest;
    if (!current.draft) return;
    current.draft = { ...current.draft, ...change };
    setDraft(current.draft);
    saveDraft(current.draft);
  };
  const signedIn = (next: PatientSession | null) => {
    latest.current.session = next;
    setSession(next);
  };
  const go = (step: Step) => {
    setStop(null);
    setTrouble(null);
    update({ step });
  };

  const readSession = async (): Promise<Answer<PatientSession>> => {
    const answer = await call<PatientSession>('GET', '/patient/session');
    // An account being deleted books nothing: proving the number offers to keep it.
    if (answer.kind === 'ok') signedIn(answer.data.deletesOn === null ? answer.data : null);
    else if (answer.kind === 'refused') {
      // A server that is busy says nothing of who is signed in.
      if (answer.status !== 401) return { kind: 'lost' };
      signedIn(null);
    }
    return answer;
  };

  const finish = (made: BookedAppointment) => {
    // Nothing is left to end, to ask about or to keep again.
    latest.current.draft = null;
    setDraft(null);
    clearDraft();
    setStop(null);
    setTrouble(null);
    setBooked(made);
    // Opened again, the address shows the appointment and books nothing.
    window.history.replaceState(null, '', `/my#${made.id}`);
  };

  /** What was sent before the line was lost; its id is the account's alone to ask about. */
  const lookUp = async (id: string): Promise<Outcome> => {
    const answer = await call<MyAppointmentDetail>('GET', `/patient/appointments/${id}`);
    if (answer.kind === 'ok') {
      if (!stands(answer.data)) {
        // It was made and ended since; the next one is another booking.
        update({ sent: false, id: newId() });
        return 'not';
      }
      finish({ ...answer.data, optIn: null, appLink: null });
      return 'booked';
    }
    if (answer.kind === 'refused' && answer.status === 401) return 'closed';
    if (answer.kind !== 'refused' || answer.status !== 404) return 'unknown';
    // The id stays: should the first try still arrive, the next one meets it.
    update({ sent: false });
    return 'not';
  };

  /** Before anything new begins: a booking sent and not answered may stand already. */
  const settle = async (): Promise<Outcome> => {
    const d = latest.current.draft;
    return d?.sent ? lookUp(d.id) : 'not';
  };

  /** The step after the time: only what is still missing is asked. */
  const following = (): Step => {
    const { draft: d, session: s } = latest.current;
    if (!d?.whoDone || whomOf(d.who, s?.persons ?? []) === undefined) return 'who';
    if (s) return 'review';
    return isOpen(d.proof) ? 'code' : 'phone';
  };

  const lose = async (stopped: Stop) => {
    const before = await settle();
    if (before === 'booked') return;
    if (before === 'unknown') {
      setFailed(true);
      return;
    }
    const hold = latest.current.draft?.hold;
    let shown = stopped;
    if (hold && stopped.kind === 'ended') {
      const answer = await call<Hold>('GET', `/public/holds/${hold.id}`);
      // The clocks disagreed: it still stands.
      if (answer.kind === 'ok' && isLive(answer.data)) {
        update({ hold: answer.data });
        return;
      }
      if (answer.kind === 'ok') {
        const taken = answer.data.state === 'taken_by_clinic';
        shown = { kind: taken ? 'taken' : 'ended', nearest: answer.data.nearest };
      }
    }
    setTrouble(null);
    setStop(shown);
    update({ hold: null });
  };

  const refused = async (status: number, error: Refusal) => {
    const stopped = stopOf(error);
    if (stopped) return lose(stopped);
    if (status === 401) {
      signedIn(null);
      update({ agreed: null, proof: null });
      go('phone');
      return;
    }
    if (error.code === 'privacy_changed') {
      const text = await call<PrivacyText>('GET', '/public/privacy');
      if (text.kind === 'ok') setVersion(text.data.version);
      if (latest.current.session) await readSession();
      update({ agreed: null });
    }
    setTrouble(troubleOf(status, error));
  };

  /** One press at a time; what it finds is said where the person is. */
  const doing = async (work: () => Promise<void>) => {
    setBusy(true);
    setTrouble(null);
    try {
      await work();
    } finally {
      setBusy(false);
    }
  };

  const holding = async (pick: Pick): Promise<Hold | null> => {
    const { draft: d } = latest.current;
    if (!d) return null;
    if (isLive(d.hold) && isSamePick(d.pick, pick)) return d.hold;
    const before = await settle();
    if (before === 'booked') return null;
    if (before === 'unknown') {
      setTrouble({ kind: 'lost' });
      return null;
    }
    const answer = await call<Hold>('POST', '/public/holds', {
      address: shop.address,
      doctorSlug: shop.doctor.slug,
      branch: shop.branch.slug,
      typeId: d.typeId,
      ...('startsAt' in pick ? pick : { queue: pick }),
    });
    if (answer.kind === 'ok') {
      // The code asked for before keeps the time it was asked with, not this one.
      update({ hold: answer.data, pick, proof: null });
      return answer.data;
    }
    if (answer.kind === 'lost') setTrouble({ kind: 'lost' });
    else await refused(answer.status, answer.error);
    return null;
  };

  const take = (pick: Pick) =>
    doing(async () => {
      if (await holding(pick)) go(following());
    });

  const prove = () =>
    doing(async () => {
      const { draft: d } = latest.current;
      if (!d?.pick) return;
      const hold = await holding(d.pick);
      if (!hold) return;
      const answer = await call<PhoneProof>('POST', '/patient/sign-in', {
        phone: d.phone,
        holdId: hold.id,
        privacyVersion: version,
      });
      if (answer.kind === 'ok') {
        update({ proof: answer.data });
        go('code');
      } else if (answer.kind === 'lost') setTrouble({ kind: 'lost' });
      else if (answer.status === 400) setTrouble({ kind: 'badPhone' });
      else await refused(answer.status, answer.error);
    });

  /** The phone is proven: false while the account could not be read, to be asked again. */
  const opened = async (): Promise<boolean> => {
    const answer = await readSession();
    if (answer.kind !== 'ok') return false;
    const before = await settle();
    if (before === 'booked') return true;
    if (before === 'unknown') return false;
    update({ proof: null });
    go(following());
    return true;
  };

  const readHold = ({ hold }: PatientSignIn) => {
    if (hold?.state === 'held') update({ hold });
  };

  const review = async (): Promise<BookingReview | null> => {
    const { draft: d, session: s } = latest.current;
    const whom = d && whomOf(d.who, s?.persons ?? []);
    if (!d?.hold || !whom) {
      go(d?.hold ? 'who' : 'time');
      return null;
    }
    const before = await settle();
    if (before === 'booked') return null;
    if (before === 'unknown') {
      setTrouble({ kind: 'lost' });
      return null;
    }
    const body = { holdId: d.hold.id, ...whom.whom };
    const answer = await call<BookingReview>('POST', '/patient/bookings/review', body);
    if (answer.kind === 'ok') return answer.data;
    if (answer.kind === 'lost') setTrouble({ kind: 'lost' });
    else await refused(answer.status, answer.error);
    return null;
  };

  const confirm = () =>
    doing(async () => {
      const { draft: d, session: s } = latest.current;
      const whom = d && whomOf(d.who, s?.persons ?? []);
      if (!d?.hold || !whom) return;
      update({ sent: true });
      const answer = await call<BookedAppointment>('POST', '/patient/bookings', {
        id: d.id,
        holdId: d.hold.id,
        ...whom.whom,
        booker: whom.booker,
        privacyVersion: s?.currentVersion ?? version,
      });
      if (answer.kind === 'ok') {
        if (stands(answer.data)) {
          finish(answer.data);
          return;
        }
        // The first try's booking, ended since: its time is not held any more.
        update({ sent: false, id: newId() });
        await lose({ kind: 'ended', nearest: [] });
        return;
      }
      if (answer.kind === 'lost') {
        setTrouble({ kind: 'fail' });
        return;
      }
      // An earlier try may have booked it, whatever this one is refused for.
      const taken = answer.error.code === 'appointment_id_taken';
      if (answer.status !== 401 && (d.sent || taken)) {
        const before = await lookUp(d.id);
        if (before === 'booked') return;
        if (before !== 'not') {
          setTrouble({ kind: 'fail' });
          return;
        }
        if (taken) update({ id: newId() });
      }
      update({ sent: answer.status === 401 && d.sent });
      await refused(answer.status, answer.error);
    });

  const extend = () =>
    doing(async () => {
      const hold = latest.current.draft?.hold;
      if (!hold) return;
      const answer = await call<Hold>('POST', `/public/holds/${hold.id}/extend`);
      if (answer.kind === 'ok') update({ hold: answer.data });
      else if (answer.kind === 'lost') setTrouble({ kind: 'lost' });
      else await refused(answer.status, answer.error);
    });

  /** From «لمن الموعد»: a browser inside another app is left first, its hold freed for the next one. */
  const whoChosen = () => {
    update({ whoDone: true });
    const step = following();
    if (step !== 'phone' || !isInApp(navigator.userAgent)) {
      go(step);
      return;
    }
    const hold = latest.current.draft?.hold;
    update({ hold: null });
    go('inApp');
    if (hold) void call('DELETE', `/public/holds/${hold.id}`);
  };

  const start = async () => {
    setFailed(false);
    const answer = await readSession();
    if (answer.kind === 'lost') {
      setFailed(true);
      return;
    }
    const begun = latest.current.draft ?? beginning(shop, window.location.search);
    latest.current.draft = begun;
    const before = await settle();
    if (before === 'booked') return;
    if (before === 'unknown') {
      setFailed(true);
      return;
    }
    update({});
    const { step, hold } = begun;
    if (hold && step !== 'time') {
      const standing = await call<Hold>('GET', `/public/holds/${hold.id}`);
      if (standing.kind === 'ok' && standing.data.state === 'held') update({ hold: standing.data });
      // The code says by itself that it ended.
      else if (standing.kind !== 'lost' && step !== 'code')
        await lose({ kind: 'ended', nearest: [] });
    }
    if (latest.current.session && (step === 'phone' || step === 'code')) go(following());
  };
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void start();
  });

  // Signed out in another tab: what this one shows and keeps of the account goes with it.
  const signedOut = useEffectEvent(async () => {
    if (document.visibilityState === 'hidden' || latest.current.session === null || busy) return;
    const answer = await readSession();
    if (answer.kind !== 'refused') return;
    const at = latest.current.draft?.step;
    update({ who: blankWho(), whoDone: false, phone: '', agreed: null, proof: null });
    if (at !== undefined && at !== 'time') go('who');
  });
  useEffect(() => {
    const back = () => void signedOut();
    document.addEventListener('visibilitychange', back);
    return () => {
      document.removeEventListener('visibilitychange', back);
    };
  }, []);

  const step = draft?.step;
  const phase = usePhase(draft?.hold?.until);
  const counts = step === 'who' || step === 'phone' || step === 'review';
  const over = phase === 'ended' && counts && !busy && stop === null;
  useEffect(() => {
    if (over) void lose({ kind: 'ended', nearest: [] });
    // Only the moment it ends.
  }, [over]);

  const link = () => {
    const d = latest.current.draft;
    const { pick, typeId } = d ?? {};
    const path = bookHref({
      doctor: shop.doctor.slug,
      branch: shop.branch.slug,
      type: typeId ?? undefined,
      at: pick && 'startsAt' in pick ? pick.startsAt : undefined,
      queue: pick && 'date' in pick ? pick : undefined,
    });
    return `${window.location.origin}${path}`;
  };

  return {
    shop,
    draft,
    session,
    version,
    persons: session?.persons ?? [],
    saved: draft === null ? undefined : savedOf(draft.who, session?.persons ?? []),
    stop,
    trouble,
    busy,
    failed,
    booked,
    phase,
    update,
    go,
    take,
    prove,
    opened,
    readHold,
    review,
    confirm,
    extend,
    whoChosen,
    link,
    retry: start,
  };
}
