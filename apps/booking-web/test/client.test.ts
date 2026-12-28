// Slice A-11a-05: the parts of the booking that need no browser.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { call } from '../src/client/call.ts';
import { calendarFile } from '../src/client/ics.ts';
import { asksBooker, blankWho, errorsOf, savedOf, type Who, whomOf } from '../src/client/who.ts';
import { bookHref, browserLink, isInApp, readBookLink } from '../src/lib/links.ts';
import { reach } from '../src/lib/reach.ts';
import { CHILD, HOLDER } from './fake-patient.ts';

const typed = (choice: 'me' | 'other', relation: 'self' | 'child'): Who => {
  const { name, sex } = choice === 'me' ? HOLDER : CHILD;
  const one = { ...name, father: name.father ?? '', sex, age: 6, relation };
  return { ...blankWho(), choice, [choice]: one };
};

describe('a line that breaks', () => {
  const fetched = vi.fn<typeof fetch>();
  const broken = () => Promise.reject(new TypeError('Failed to fetch'));
  const answered = () => Promise.resolve(Response.json({ here: true }));
  /** The call's answer, every pause and deadline of it passed. */
  const answerOf = async (method: string) => {
    const answer = call(method, '/patient/session');
    await vi.runAllTimersAsync();
    return answer;
  };
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', fetched);
  });
  afterEach(() => {
    fetched.mockReset();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('is asked once more for a read, after a moment', async () => {
    fetched.mockImplementationOnce(broken).mockImplementationOnce(answered);
    const answer = call('GET', '/patient/session');
    await vi.advanceTimersByTimeAsync(500);
    expect(fetched).toHaveBeenCalledTimes(1);
    await vi.runAllTimersAsync();
    expect(await answer).toEqual({ kind: 'ok', data: { here: true } });
    expect(fetched).toHaveBeenCalledTimes(2);
  });

  it('is lost when the second try breaks too', async () => {
    fetched.mockImplementation(broken);
    expect(await answerOf('GET')).toEqual({ kind: 'lost' });
    expect(fetched).toHaveBeenCalledTimes(2);
  });

  it('keeps to its patience when the line breaks at the end of it', async () => {
    const breaksAt = 24_800;
    fetched.mockImplementation((_, init) =>
      init?.signal?.aborted
        ? Promise.reject(new DOMException('aborted', 'AbortError'))
        : new Promise((_resolve, reject) => {
            setTimeout(() => {
              reject(new TypeError('Failed to fetch'));
            }, breaksAt);
          }),
    );
    const settled = vi.fn();
    void call('GET', '/patient/session').then(settled);
    await vi.advanceTimersByTimeAsync(24_999);
    expect(settled).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(settled).toHaveBeenCalledWith({ kind: 'lost' });
  });

  it.each(['POST', 'DELETE'])('never sends a change again (%s)', async (method) => {
    fetched.mockImplementation(broken);
    expect(await answerOf(method)).toEqual({ kind: 'lost' });
    expect(fetched).toHaveBeenCalledTimes(1);
  });

  it('is not asked again after an answer without a reason, or once patience ran out', async () => {
    fetched.mockImplementationOnce(() => Promise.resolve(new Response(null, { status: 502 })));
    expect(await answerOf('GET')).toEqual({ kind: 'lost' });
    expect(fetched).toHaveBeenCalledTimes(1);
    fetched.mockImplementation(
      (_, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            reject(new DOMException('aborted', 'AbortError'));
          });
        }),
    );
    expect(await answerOf('GET')).toEqual({ kind: 'lost' });
    expect(fetched).toHaveBeenCalledTimes(2);
  });
});

describe('the site’s own line to the API', () => {
  const fetched = vi.fn<typeof fetch>();
  const reset = () => Promise.reject(new TypeError('fetch failed'));
  beforeEach(() => {
    vi.stubGlobal('fetch', fetched);
  });
  afterEach(() => {
    fetched.mockReset();
    vi.unstubAllGlobals();
  });
  const to = (method: string, patience = 5000) =>
    reach('http://api.invalid/', { method, patience });

  it('asks a read once more when the line broke, and no more than that', async () => {
    fetched.mockImplementationOnce(reset).mockResolvedValueOnce(new Response('here'));
    expect(await (await to('GET')).text()).toBe('here');
    fetched.mockReset().mockImplementation(reset);
    await expect(to('GET')).rejects.toThrow('fetch failed');
    expect(fetched).toHaveBeenCalledTimes(2);
  });

  it.each(['POST', 'DELETE'])('never sends a change again (%s)', async (method) => {
    fetched.mockImplementation(reset);
    await expect(to(method)).rejects.toThrow('fetch failed');
    expect(fetched).toHaveBeenCalledTimes(1);
  });

  it('takes an answer as it is, and gives up once its patience ran out', async () => {
    fetched.mockResolvedValueOnce(new Response(null, { status: 503 }));
    expect((await to('GET')).status).toBe(503);
    expect(fetched).toHaveBeenCalledTimes(1);
    fetched.mockReset().mockImplementation(
      (_, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            reject(new DOMException('late', 'TimeoutError'));
          });
        }),
    );
    await expect(to('GET', 50)).rejects.toThrow('late');
    expect(fetched).toHaveBeenCalledTimes(1);
    // The second try has what the first left, not a patience of its own.
    fetched.mockClear().mockImplementationOnce(reset);
    await expect(to('GET', 300)).rejects.toThrow('late');
    const [first, second] = fetched.mock.calls.map(([, init]) => init?.signal);
    expect(second).toBeInstanceOf(AbortSignal);
    expect(second).toBe(first);
  });
});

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
