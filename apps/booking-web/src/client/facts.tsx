'use client';
// What an appointment says of its place and its papers (slice A-11a-05), in the review, the result and
// «مواعيدي», with the way there, the calendar file and the share.
import type { MyAppointment } from '@shifa/contracts';
import { mapsLink } from '@shifa/map/points';
import { Button } from '@shifa/ui/booking';
import { useState } from 'react';
import { doctorName } from '../lib/say.ts';
import { Fact, LinkButton } from '../ui/bits.tsx';
import { calendarFile } from './ics.ts';
import { text, whenOf } from './when.ts';

type Place = Pick<MyAppointment, 'clinic' | 'branch'>;

export const doctorOf = (name: string): string => doctorName({ title: 'د.', name });

/** «مجمع النجار الطبي، فرع الشهباء». */
export const placeWords = ({ clinic, branch }: Place): string =>
  clinic.name === branch.name
    ? clinic.name
    : text('place', { clinic: clinic.name, branch: branch.name });

export const streetWords = ({ branch }: Place): string =>
  [branch.address, branch.landmark].filter((part) => part !== null && part !== '').join(' · ');

export function PlaceFact(place: Place) {
  const street = streetWords(place);
  return (
    <Fact icon="buildings">
      <span>{placeWords(place)}</span>
      {street !== '' && (
        <small className="text-caption leading-body text-text-muted">{street}</small>
      )}
    </Fact>
  );
}

export function DirectionsButton({ branch }: Pick<Place, 'branch'>) {
  if (branch.pin === null) return null;
  return (
    <LinkButton
      href={mapsLink(branch.pin, navigator.userAgent)}
      icon="arrow-forward"
      label={text('directionsTo', { branch: branch.name })}
    >
      {text('directions')}
    </LinkButton>
  );
}

const titleOf = (of: MyAppointment): string => {
  const words = { doctor: doctorOf(of.doctor.name), clinic: of.clinic.name };
  return of.queue === null
    ? text('calendarTitle', words)
    : text('calendarNumber', { ...words, number: of.queue.number });
};

export function CalendarButton({
  of,
  variant = 'secondary',
}: {
  of: MyAppointment;
  variant?: 'primary' | 'secondary' | 'ghost';
}) {
  const save = () => {
    const { id, startsAt, type, branch } = of;
    const street = [branch.name, branch.address].filter((part) => part !== null).join('، ');
    const file = calendarFile({
      id,
      startsAt,
      minutes: type.minutes,
      title: titleOf(of),
      place: street,
      at: new Date(),
    });
    const url = URL.createObjectURL(new Blob([file], { type: 'text/calendar' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'shifa.ics';
    link.click();
    setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 10_000);
  };
  return (
    <Button variant={variant} startIcon="calendar-plus" onClick={save}>
      {text('addCalendar')}
    </Button>
  );
}

/** The doctor, the time and the place; never whose appointment it is. */
export function ShareButton({ of }: { of: MyAppointment }) {
  const [copied, setCopied] = useState(false);
  const share = async () => {
    const words = text('shareText', {
      doctor: doctorOf(of.doctor.name),
      when: whenOf(of.branch.timeZone, of),
      place: placeWords(of),
    });
    const url = `${window.location.origin}/${of.doctor.slug ?? ''}`;
    try {
      if (typeof navigator.share === 'function') await navigator.share({ text: words, url });
      else {
        await navigator.clipboard.writeText(`${words}\n${url}`);
        setCopied(true);
      }
    } catch {
      // Closed without choosing: nothing to say.
    }
  };
  return (
    <Button startIcon="share" onClick={() => void share()}>
      <span aria-live="polite">{text(copied ? 'shareCopied' : 'share')}</span>
    </Button>
  );
}
