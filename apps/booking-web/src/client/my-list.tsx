'use client';
// The list of «مواعيدي» (slice A-11a-05, drawing `A11My`: `list`, `empty`, `outAsk`): what is to come, what is
// over with «احجز مرة ثانية», and the way out of this device.
import type { MyAppointment, MyAppointmentList, PatientSession } from '@shifa/contracts';
import {
  Badge,
  Button,
  Callout,
  cn,
  Dialog,
  DialogActions,
  DialogContent,
  EmptyState,
} from '@shifa/ui/booking';
import { useState } from 'react';
import { bookHref } from '../lib/links.ts';
import { ltr } from '../lib/ltr.ts';
import { Card, H2, LinkButton } from '../ui/bits.tsx';
import { call, newId } from './call.ts';
import { rememberPerson } from './draft.ts';
import { doctorOf } from './facts.tsx';
import { CARD, PRESS, Title } from './look.tsx';
import type { Home, Listed } from './my-app.tsx';
import { badgeOf } from './standing.ts';
import { text, whenOf } from './when.ts';
import { nameOf } from './who.ts';

export interface MyListProps {
  home: Home;
  session: PatientSession;
  listed: Listed;
  onMore: (list: MyAppointmentList) => void;
  onSignOut: () => Promise<boolean>;
}

export function MyList({ session, listed: { list }, onMore, onSignOut }: MyListProps) {
  const { upcoming, past, nextCursor, failed } = list;
  const [busy, setBusy] = useState(false);
  const [lost, setLost] = useState(false);
  const more = async () => {
    setBusy(true);
    setLost(false);
    const path = `/patient/appointments?cursor=${encodeURIComponent(nextCursor ?? '')}`;
    const answer = await call<MyAppointmentList>('GET', path);
    if (answer.kind === 'ok') {
      const next = answer.data;
      onMore({ ...list, past: [...past, ...next.past], nextCursor: next.nextCursor });
    } else setLost(true);
    setBusy(false);
  };
  return (
    <>
      <Title>{text('mine')}</Title>
      {failed.length > 0 && (
        <Callout tone="warning" title={text('unreadTitle')}>
          {text('someFailed')}
        </Callout>
      )}
      {upcoming.length === 0 && failed.length === 0 && (
        <EmptyState
          icon="calendar"
          title={text('emptyTitle')}
          description={text('emptyBody')}
          headingLevel={2}
        />
      )}
      {upcoming.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className={H2}>{text('upcoming')}</h2>
          {upcoming.map((a) => {
            const badge = badgeOf(a);
            return (
              <a key={a.id} href={`#${a.id}`} className={cn(CARD, PRESS, 'no-underline')}>
                <Words of={a} />
                <Badge
                  tone={badge.tone}
                  {...(badge.icon === undefined ? {} : { icon: badge.icon })}
                >
                  {badge.label}
                </Badge>
              </a>
            );
          })}
        </section>
      )}
      {past.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className={H2}>{text('past')}</h2>
          {past.map((a) => (
            <Past key={a.id} of={a} />
          ))}
          {lost && (
            <div role="alert">
              <Callout tone="warning">{text('notRead')}</Callout>
            </div>
          )}
          {nextCursor !== null && (
            <div>
              <Button loading={busy} onClick={() => void more()}>
                {text('morePast')}
              </Button>
            </div>
          )}
        </section>
      )}
      <SignOut phone={session.phoneMasked} onSignOut={onSignOut} />
    </>
  );
}

function Words({ of }: { of: MyAppointment }) {
  return (
    <span className="flex min-w-0 flex-col leading-body">
      <b className="font-semibold">{whenOf(of.branch.timeZone, of)}</b>
      <span className="break-words">{nameOf(of.person.name)}</span>
      <small className="text-caption leading-body text-text-muted">
        {text('dots', { first: doctorOf(of.doctor.name), second: of.branch.name })}
      </small>
    </span>
  );
}

function Past({ of }: { of: MyAppointment }) {
  const { doctor, branch, type, person, state } = of;
  return (
    <div className={cn(CARD, 'flex-wrap')}>
      <Words of={of} />
      <span className="flex flex-wrap items-center gap-2">
        {state === 'cancelled' && <Badge icon="x-circle">{text('stCancelled')}</Badge>}
        {doctor.slug !== null && (
          // Named once more for the next booking on this device; the link holds no person.
          <LinkButton
            href={bookHref({ doctor: doctor.slug, branch: branch.slug, type: type.id })}
            size="sm"
            label={text('bookAgainWith', { doctor: doctorOf(doctor.name) })}
            onClick={() => {
              rememberPerson(person.id, newId());
            }}
          >
            {text('bookAgain')}
          </LinkButton>
        )}
      </span>
    </div>
  );
}

function SignOut({ phone, onSignOut }: { phone: string; onSignOut: () => Promise<boolean> }) {
  const [asks, setAsks] = useState(false);
  const [busy, setBusy] = useState(false);
  const [lost, setLost] = useState(false);
  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-data leading-body">
          {text('yourPhone')} <span dir="ltr">{phone}</span>
        </span>
        <Button
          variant="ghost"
          startIcon="sign-out"
          onClick={() => {
            setAsks(true);
          }}
        >
          {text('signOut')}
        </Button>
      </div>
      <Dialog open={asks} onOpenChange={setAsks}>
        <DialogContent
          title={text('signOutTitle')}
          description={text('signOutPhone', { phone: ltr(phone) })}
          closeLabel={text('close')}
        >
          <p className="m-0 text-data leading-body">{text('signOutBody')}</p>
          {lost && (
            <Callout tone="danger" title={text('failTitle')}>
              {text('notSent')}
            </Callout>
          )}
          <DialogActions>
            <Button
              onClick={() => {
                setAsks(false);
              }}
            >
              {text('stay')}
            </Button>
            <Button
              variant="primary"
              loading={busy}
              onClick={() => {
                setBusy(true);
                setLost(false);
                void onSignOut().then((out) => {
                  setBusy(false);
                  setLost(!out);
                });
              }}
            >
              {text('signOut')}
            </Button>
          </DialogActions>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
