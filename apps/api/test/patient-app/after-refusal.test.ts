// What a refusal of its holder's leaves open (ADR-0069; spec A-11b criteria 1, 3, 74): a member's word on
// the phone opens nothing for four weeks, but an identity paper does; a paper that was refused itself
// is remembered as long, in the clinic that read it, and another clinic may still read one.
import { AccountRecovery, AccountRecoveryRead } from '@shifa/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  byReception,
  byWhatsApp,
  closeDesks,
  type Desk,
  here,
  holderOf,
  pass,
  push,
  showPaper,
  startDesks,
  there,
  w,
} from './signing-in.ts';
import { type App, ok, said } from './support.ts';

beforeAll(() => startDesks(2028_02_11), 180_000);
afterAll(closeDesks);

const used = async (app: App) => {
  ok(await app.raw('GET', '/patient/home'));
};
/** A sign-in at `desk` that the holder refused by using the account. */
async function refusedAt(desk: Desk) {
  const { app, token } = await holderOf();
  const signing = await byReception(desk, app.phone);
  await signing.say({ year: 1984 });
  await pass(1);
  await used(app);
  await pass(1);
  return { app, token, signing };
}

describe('after a member’s word was refused', () => {
  it('an identity paper begins a new wait, its phones told, and opens the account', async () => {
    const { app, token, signing } = await refusedAt(here);
    const stopped = { next: 'stopped', opensAt: null, token: null };
    expect(await signing.read()).toMatchObject({ ...stopped, identity: null });
    // Also at once in a sign-in that begins after it: the right year alone does not wait.
    const again = await byReception(here, app.phone);
    expect(await again.say({ year: 1984 })).toMatchObject(stopped);
    await w.settled();
    const told = push.to(token).length;
    const code = await again.code('identity-claim');
    expect(await again.read()).toMatchObject({ ...stopped, identity: 'waiting' });
    await showPaper(here, code);
    const waiting = await again.read();
    expect(waiting).toMatchObject({ next: 'waiting', token: null, identity: null });
    expect(await again.read()).toMatchObject({ next: 'waiting', opensAt: waiting.opensAt });
    expect(said(await again.codeRaw('identity-claim'))).toEqual([409, 'conflict']);
    await w.settled();
    expect(push.to(token)).toHaveLength(told + 1);
    await pass(24);
    expect((await again.read()).next).toBe('open');
    expect((await again.app()).accountId).toBe(app.accountId);
  });

  it('a refused paper stands four weeks in its clinic, and another clinic may read one', async () => {
    const { app, signing } = await refusedAt(here);
    await showPaper(here, await signing.code('identity-claim'));
    expect((await signing.read()).next).toBe('waiting');
    await pass(1);
    await used(app);
    expect((await signing.read()).next).toBe('stopped');
    await pass(1);
    // The same desk again, the next hour and weeks later.
    await showPaper(here, await signing.code('identity-claim'));
    expect((await signing.read()).next).toBe('stopped');
    await pass(26 * 24);
    const late = await byReception(here, app.phone);
    await late.say({ year: 1984 });
    await showPaper(here, await late.code('identity-claim'));
    expect((await late.read()).next).toBe('stopped');

    const elsewhere = await byReception(there, app.phone);
    await elsewhere.say({ year: 1984 });
    await showPaper(there, await elsewhere.code('identity-claim'));
    expect((await elsewhere.read()).next).toBe('waiting');
  });
});

/** An empty account on a new number, to ask for another from. */
const asking = async () => {
  const signing = await byWhatsApp(w.phone());
  await signing.read();
  return signing.app();
};
/** Asks for the account of `oldPhone` by the paper that `desk` reads; how it stands, read again. */
const askAt = async (from: App, oldPhone: string, desk: Desk) => {
  const asked = await from.call('POST', '/patient/account/recovery', { oldPhone });
  const { id, code } = AccountRecovery.parse(asked);
  await showPaper(desk, code);
  return async () =>
    AccountRecoveryRead.parse(await from.call('GET', `/patient/account/recovery/${id}`));
};

describe('which clinic a refusal is remembered of', () => {
  it('not the one whose paper had opened the account before', async () => {
    const { signing } = await refusedAt(here);
    const byPaper = async (at: Desk, of: typeof signing) => {
      await showPaper(at, await of.code('identity-claim'));
      return (await of.read()).next;
    };
    const again = async (at: Desk) => {
      const other = await byReception(at, signing.phone);
      await other.say({ year: 1984 });
      return other;
    };
    expect(await byPaper(here, signing)).toBe('waiting');
    await pass(24);
    expect((await signing.read()).next).toBe('open');
    const elsewhere = await again(there);
    expect(await byPaper(there, elsewhere)).toBe('waiting');
    await pass(1);
    await used(await signing.app());
    expect((await elsewhere.read()).next).toBe('stopped');
    await pass(1);
    expect(await byPaper(there, await again(there))).toBe('stopped');
    expect(await byPaper(here, await again(here))).toBe('waiting');
  });

  it('but the one whose paper still waited when another asked', async () => {
    const { app } = await holderOf();
    const read = await askAt(await asking(), app.phone, here);
    await pass(1);
    await (await byReception(there, app.phone)).say({ year: 1984 });
    await pass(1);
    await used(app);
    expect((await read()).state).toBe('stopped');
    await pass(1);
    expect((await (await askAt(await asking(), app.phone, here))()).state).toBe('stopped');
  });
});

describe('an older account asked for on another number (OD-306)', () => {
  it('a refused paper stands four weeks in its clinic there too', async () => {
    const { app } = await holderOf();
    const recovery = async (from: App, desk: Desk) => {
      const read = await askAt(from, app.phone, desk);
      return async () => (await read()).state;
    };
    const fresh = await asking();
    const first = await recovery(fresh, here);
    expect(await first()).toBe('waiting');
    await pass(1);
    await used(app);
    expect(await first()).toBe('stopped');
    await pass(2);
    expect(await (await recovery(fresh, here))()).toBe('stopped');
    expect(await (await recovery(await asking(), there))()).toBe('waiting');
    await pass(28 * 24);
    expect(await (await recovery(await asking(), here))()).toBe('waiting');
  });
});
