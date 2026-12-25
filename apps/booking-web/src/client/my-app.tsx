'use client';
// «مواعيدي» on the clinic's site (slice A-11a-05, spec A-11a criteria 24, 27, 28; drawing `A11My`): what this
// device's account booked in this clinic, one appointment at a time after the hash, so nothing of a
// person is in an address that travels.
import type { MyAppointment, MyAppointmentList, PatientSession } from '@shifa/contracts';
import { DirectionProvider, SkeletonGroup, SkeletonText } from '@shifa/ui/booking';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Card } from '../ui/bits.tsx';
import { call, now } from './call.ts';
import { forgetAll, keepSignIn } from './draft.ts';
import { Offline, PageFailed, useOnline } from './look.tsx';
import { MyList } from './my-list.tsx';
import { MyMove } from './my-move.tsx';
import { MyOne } from './my-one.tsx';
import { MySignIn } from './my-sign-in.tsx';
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
}

export function MyApp({ home }: { home: Home }) {
  const [session, setSession] = useState<PatientSession | null>();
  const [listed, setListed] = useState<Listed | null>(null);
  const [failed, setFailed] = useState(false);
  /** The time an appointment had before it was moved here. */
  const [movedFrom, setMovedFrom] = useState<{ id: string; startsAt: string } | null>(null);
  const { id, moves } = useRoute();
  const online = useOnline();

  const readList = async () => {
    const answer = await call<MyAppointmentList>('GET', '/patient/appointments');
    if (answer.kind === 'ok') setListed({ list: answer.data, at: now() });
    else if (answer.kind === 'refused' && answer.status === 401) setSession(null);
    else setFailed(true);
  };
  const open = async (): Promise<boolean> => {
    setFailed(false);
    const answer = await call<PatientSession>('GET', '/patient/session');
    if (answer.kind === 'lost') {
      setFailed(true);
      return false;
    }
    if (answer.kind === 'refused') {
      setSession(null);
      return false;
    }
    keepSignIn(null);
    setSession(answer.data);
    await readList();
    return true;
  };
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void open();
  });

  const signOut = async (): Promise<boolean> => {
    const answer = await call('DELETE', '/patient/session');
    if (answer.kind === 'lost') return false;
    forgetAll();
    setListed(null);
    setSession(null);
    window.location.hash = '';
    return true;
  };
  const changed = (next: MyAppointment, from?: string) => {
    setMovedFrom(from === undefined ? null : { id: next.id, startsAt: from });
    setListed((old) => old && { ...old, list: withChange(old.list, next) });
    void readList();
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
          onMore={(more) => {
            setListed({ ...listed, list: more });
          }}
          onSignOut={signOut}
        />
      ) : moves && shown ? (
        <MyMove key={id} home={home} of={shown} onMoved={changed} />
      ) : (
        <MyOne
          key={id}
          id={id}
          home={home}
          known={shown}
          movedFrom={movedFrom?.id === id ? movedFrom.startsAt : undefined}
          online={online}
          onChanged={changed}
          onSignedOut={() => {
            setSession(null);
          }}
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
