// «وصلت؟» on the waiting-room screen (slice A-11b-06; `A11bTv`; spec A-11b criteria 33, 35): the day's
// code beside the columns, before the first shift too; taken off while the screen cannot read; none
// where the clinic takes no arrival by phone.
import { describe, expect, it } from 'vitest';
import { advance, fakeFetch, json, screenState, text } from './a05t-support.tsx';
import { columns, RT, RT_TOKEN, STATE, useTvHarness } from './a05t-tv-support.tsx';

const tv = useTvHarness();
const CHECK_IN = { code: '5T9K', qr: 'https://shifa.example.test/arrive/5T9K' };
const aside = (root: HTMLElement) => root.querySelector('[data-slot="tv-check-in"]');

describe('TV: arriving by phone', () => {
  it('shows the code to scan and to type beside the columns', async () => {
    tv.paired();
    fakeFetch({
      [STATE]: () => json(200, { ...screenState(), checkIn: CHECK_IN }),
      [RT]: () => json(200, RT_TOKEN),
    });
    const root = await tv.open();
    expect(columns(root)).toHaveLength(4);
    expect(text(aside(root))).toContain('وصلت؟');
    expect(text(aside(root))).toContain('5T9K');
    expect(aside(root)?.querySelector('[data-slot="qr-code"][data-state="ready"]')).not.toBeNull();
  });

  it('a screen that cannot read sends the patient to reception, until it reads again', async () => {
    tv.paired();
    let down = false;
    const answer = () => json(200, { ...screenState(), checkIn: CHECK_IN });
    fakeFetch({
      [STATE]: () => (down ? Promise.reject(new TypeError('offline')) : answer()),
      [RT]: () => json(503, { error: { code: 'realtime_unavailable', message: 'Error' } }),
    });
    const root = await tv.open();
    down = true;
    await advance(15_000);
    expect(text(aside(root))).toContain('أخبر الاستقبال أنك وصلت.');
    expect(text(aside(root))).not.toContain('5T9K');
    expect(aside(root)?.querySelector('[data-slot="qr-code"]')).toBeNull();
    down = false;
    await advance(15_000);
    expect(text(aside(root))).toContain('5T9K');
  });

  it('stands before the first shift, and nowhere the clinic takes no arrival', async () => {
    tv.paired();
    let checkIn: typeof CHECK_IN | null = CHECK_IN;
    fakeFetch({
      [STATE]: () => json(200, { ...screenState(), columns: [], checkIn }),
      [RT]: () => json(503, { error: { code: 'realtime_unavailable', message: 'Error' } }),
    });
    const root = await tv.open();
    expect(text(root)).toContain('لا دوام الآن');
    expect(text(aside(root))).toContain('5T9K');
    checkIn = null;
    await advance(15_000);
    expect(aside(root)).toBeNull();
  });
});
