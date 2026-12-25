// Slice A-11a-05: the parts of the booking that need no browser.
import { describe, expect, it } from 'vitest';
import { calendarFile } from '../src/client/ics.ts';
import { asksBooker, blankWho, errorsOf, savedOf, type Who, whomOf } from '../src/client/who.ts';
import { bookHref, browserLink, isInApp, readBookLink } from '../src/lib/links.ts';
import { CHILD, HOLDER } from './fake-patient.ts';

const typed = (choice: 'me' | 'other', relation: 'self' | 'child'): Who => {
  const { name, sex } = choice === 'me' ? HOLDER : CHILD;
  const one = { ...name, father: name.father ?? '', sex, age: 6, relation };
  return { ...blankWho(), choice, [choice]: one };
};

describe('whom a booking is for', () => {
  it('sends what was typed, and the booker of someone else', () => {
    const who = typed('other', 'child');
    expect(errorsOf(who, [])).toEqual({
      bookerGiven: 'needYourGiven',
      bookerFamily: 'needYourFamily',
    });
    const booker = { given: ` ${HOLDER.name.given} `, family: HOLDER.name.family };
    expect(whomOf({ ...who, booker }, [])).toEqual({
      whom: { person: { name: CHILD.name, sex: CHILD.sex, ageYears: 6, relation: 'child' } },
      booker: `${HOLDER.name.given} ${HOLDER.name.family}`,
    });
  });

  it('is the account’s own person once it is known, and asks its holder nothing', () => {
    const me = typed('me', 'self');
    expect(savedOf(me, [HOLDER, CHILD])).toBe(HOLDER);
    expect(whomOf(me, [HOLDER])).toEqual({ whom: { personId: HOLDER.id }, booker: null });
    expect(asksBooker({ ...blankWho(), choice: CHILD.id }, [CHILD])).toBe(true);
    expect(asksBooker({ ...blankWho(), choice: CHILD.id }, [HOLDER, CHILD])).toBe(false);
  });

  it('refuses digits in a name', () => {
    const who = typed('me', 'self');
    expect(errorsOf({ ...who, me: { ...who.me, given: 'ab12' } }, [])).toEqual({
      given: 'badName',
    });
  });
});

describe('links', () => {
  it('say the doctor and what was chosen, and read it back', () => {
    const at = '2026-12-26T06:30:00.000Z';
    const link = bookHref({ doctor: 'dr-2', branch: 'b-1', type: 't', at });
    expect(link).toBe('/dr-2/book?branch=b-1&type=t&at=2026-12-26T06%3A30%3A00.000Z');
    expect(readBookLink(link.slice(link.indexOf('?')))).toEqual({
      type: 't',
      at,
      queue: undefined,
    });
    const queue = { date: '2026-12-26', shiftId: '09:00' };
    const number = bookHref({ doctor: 'dr-2', queue });
    expect(readBookLink(number.slice(number.indexOf('?')))).toMatchObject({ queue });
    expect(readBookLink('?at=now&queue=1')).toEqual({});
  });

  it('leave a browser inside another app by the phone’s own way', () => {
    expect(isInApp('Mozilla/5.0 Instagram 300.0')).toBe(true);
    expect(isInApp('Mozilla/5.0 (Linux; Android 11) Chrome/120.0 Mobile')).toBe(false);
    const url = 'https://a.shifa.invalid/dr-2/book?type=t';
    expect(browserLink(url, 'Android')).toBe(
      'intent://a.shifa.invalid/dr-2/book?type=t#Intent;scheme=https;action=android.intent.action.VIEW;end',
    );
    expect(browserLink(url, 'iPhone')).toBe(`x-safari-${url}`);
    expect(browserLink(url, 'Windows')).toBe(url);
  });
});

it('writes a calendar file a phone reads: escaped, folded, in UTC', () => {
  const file = calendarFile({
    id: '1',
    startsAt: '2026-12-26T06:30:00.000Z',
    minutes: 15,
    title: `موعد، ${'أ'.repeat(60)}; آخر`,
    place: 'فرع\nثان',
    at: new Date('2026-12-25T00:00:00Z'),
  });
  expect(file).toContain('DTSTART:20261226T063000Z');
  expect(file).toContain('DTEND:20261226T064500Z');
  expect(file).toContain('\\;');
  expect(file).toContain('فرع\\nثان');
  for (const line of file.split('\r\n')) expect(Buffer.byteLength(line)).toBeLessThanOrEqual(75);
});
