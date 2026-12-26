'use client';
// «مواعيدي» on the clinic's site (slice A-11a-05, spec A-11a criteria 24, 27, 28; drawing `A11My`): what this
// device's account booked in this clinic, one appointment at a time after the hash, so nothing of a
// person is in an address that travels.
import type { MyAppointment, MyAppointmentList, PatientSession } from '@shifa/contracts';
import { DirectionProvider, SkeletonGroup, SkeletonText } from '@shifa/ui/booking';
import { useEffect, useEffectEvent, useRef, useState, useSyncExternalStore } from 'react';
import { Card } from '../ui/bits.tsx';
import { call, now } from './call.ts';
import { forgetAll, keepSignIn, readDraft } from './draft.ts';
import { Offline, PageFailed, useOnline } from './look.tsx';
import { MyList } from './my-list.tsx';
import { MyMove } from './my-move.tsx';
import { MyOne } from './my-one.tsx';
import { MySignIn } from './my-sign-in.tsx';
import { Restore } from './restore.tsx';
import { text, timeOf } from './when.ts';

export interface Home {
  clinic: string;
  phone: string | null;
  zone: string;
  privacyVersion: number;
}

const watchHash = (changed: () => void) => {
  window.addEventListener('hashchange', changed);
  return () => {
    window.removeEventListener('hashchange', changed);
  };
};
const ROUTE = /^#([0-9a-f-]{36})(\/move)?$/;

function useRoute(): { id: string | null; moves: boolean } {
  const hash = useSyncExternalStore(
    watchHash,
    () => window.location.hash,
    () => '',
  );
  const found = ROUTE.exec(hash);
  return { id: found?.[1] ?? null, moves: found?.[2] !== undefined };
}

export interface Listed {
  list: MyAppointmentList;
  at: Date;
  account: string;
}

/** Which account a session is of: two phones may look the same once masked. */
const accountOf = ({ phoneMasked, persons }: PatientSession) =>
  [phoneMasked, ...persons.map((p) => p.id).sort()].join(' ');

/** The first page read again, with the older ones that were read after it. */
function withOlder(fresh: MyAppointmentList, before: MyAppointmentList): MyAppointmentList {
  const read = new Set([...fresh.upcoming, ...fresh.past].map((a) => a.id));
  const older = before.past.filter((a) => !read.has(a.id));
  if (older.length === 0) return fresh;
  return { ...fresh, past: [...fresh.past, ...older], nextCursor: before.nextCursor };
}

export function MyApp({ home }: { home: Home }) {
  const [session, setSession] = useState<PatientSession | null>();
  const [listed, setListed] = useState<Listed | null>(null);
  const [failed, setFailed] = useState(false);
  /** The time an appointment had before it was moved here. */
  const [movedFrom, setMovedFrom] = useState<{ id: string; startsAt: string } | null>(null);
  /** Nothing of the account stays on the page for who signs in next. */
  const signedOut = () => {
    setListed(null);
    setMovedFrom(null);
    setSession(null);
  };
  const { id, moves } = useRoute();
  const online = useOnline();

  const readList = async (account: string) => {
    const answer = await call<MyAppointmentList>('GET', '/patient/appointments');
    if (answer.kind === 'ok') {
      const fresh = answer.data;
      setListed((old) => ({
        list: old?.account === account ? withOlder(fresh, old.list) : fresh,
        at: now(),
        account,
      }));
    } else if (answer.kind === 'refused' && answer.status === 401) signedOut();
    else setFailed(true);
  };
  const open = async (): Promise<boolean> => {
    setFailed(false);
    const answer = await call<PatientSession>('GET', '/patient/session');
    if (answer.kind === 'refused' && answer.status === 401) {
      signedOut();
      return false;
    }
    if (answer.kind !== 'ok') {
      setFailed(true);
      return false;
    }
    keepSignIn(null);
    const account = accountOf(answer.data);
    if (!session || accountOf(session) !== account) {
      setListed(null);
      setMovedFrom(null);
    }
    setSession(answer.data);
    // Nothing else of an account being deleted answers.
    if (answer.data.deletesOn !== null) return true;
    await readList(account);
    return true;
  };
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    // A booking left for more than its hour goes from the device.
    readDraft();
    void open();
  });
  // Signed out, or in as another, in another tab.
  const back = useEffectEvent(() => {
    if (document.visibilityState === 'visible' && session) void open();
  });
  useEffect(() => {
    const seen = () => {
      back();
    };
    document.addEventListener('visibilitychange', seen);
    // Two windows side by side are never hidden.
    window.addEventListener('focus', seen);
    return () => {
      document.removeEventListener('visibilitychange', seen);
      window.removeEventListener('focus', seen);
    };
  }, []);

  const signOut = async (): Promise<boolean> => {
    const answer = await call('DELETE', '/patient/session');
    // Only the server ends a session: until it says so, whoever is next would still be in it.
    if (answer.kind !== 'ok' && !(answer.kind === 'refused' && answer.status === 401)) return false;
    forgetAll();
    signedOut();
    window.location.hash = '';
    return true;
  };
  const freshen = (next: MyAppointment) => {
    setListed((old) => old && { ...old, list: withChange(old.list, next) });
  };
  const changed = (next: MyAppointment, from?: string) => {
    setMovedFrom(from === undefined ? null : { id: next.id, startsAt: from });
    freshen(next);
    if (session) void readList(accountOf(session));
  };
  /** Only onto the list it was asked for: not another account's, nor one read further since. */
  const addOlder = (asked: Listed, page: MyAppointmentList) => {
    setListed((old) => {
      if (old?.account !== asked.account || old.list.nextCursor !== asked.list.nextCursor) {
        return old;
      }
      const past = [...old.list.past, ...page.past];
      return { ...old, list: { ...old.list, past, nextCursor: page.nextCursor } };
    });
  };

  if (failed && listed === null) {
    return <PageFailed phone={home.phone} onRetry={() => void open()} />;
  }
  if (session === null) {
    return (
      <DirectionProvider dir="rtl">
        <MySignIn home={home} onOpen={open} />
      </DirectionProvider>
    );
  }
  if (session !== undefined && session.deletesOn !== null) {
    return (
      <DirectionProvider dir="rtl">
        <Restore
          deletesOn={session.deletesOn}
          zone={home.zone}
          onRestored={open}
          onLeave={signOut}
        />
      </DirectionProvider>
    );
  }
  if (session === undefined || listed === null) return <Loading />;
  const shown =
    id === null
      ? undefined
      : [...listed.list.upcoming, ...listed.list.past].find((a) => a.id === id);
  return (
    <DirectionProvider dir="rtl">
      {!online && (
        <Offline>
          {text('offlineMine', { time: timeOf(home.zone, listed.at.toISOString()) })}
        </Offline>
      )}
      {id === null ? (
        <MyList
          home={home}
          session={session}
          listed={listed}
          onMore={(page) => {
            addOlder(listed, page);
          }}
          onSignOut={signOut}
        />
      ) : moves && shown ? (
        <MyMove key={id} home={home} of={shown} onMoved={changed} onRead={freshen} />
      ) : (
        <MyOne
          key={id}
          id={id}
          home={home}
          known={shown}
          movedFrom={movedFrom?.id === id ? movedFrom.startsAt : undefined}
          online={online}
          onChanged={changed}
          onRead={freshen}
          onSignedOut={signedOut}
        />
      )}
    </DirectionProvider>
  );
}

const withChange = (list: MyAppointmentList, next: MyAppointment): MyAppointmentList => {
  const put = (a: MyAppointment) => (a.id === next.id ? next : a);
  return { ...list, upcoming: list.upcoming.map(put), past: list.past.map(put) };
};

export function Loading() {
  return (
    <Card>
      <SkeletonGroup label={text('loading')}>
        <SkeletonText lines={4} />
      </SkeletonGroup>
    </Card>
  );
}
