// Review fixes of A-05-06 (security review 1, 3; review 4, 8, 12):
// * wrong codes sent at once still count one by one: of ten parallel guesses, four answer 400
//   and the rest 423, and the screen holds five failures; a right code does not wipe the count;
// * a screen paired through an upper-case id gets a token that works;
// * a call reaches only the screens of its own branch;
// * a used code's value is free again (its row no longer holds it);
// * code requests from IPv6 count by /48, IPv4 by address.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { networkOf } from '../../src/modules/identity/screen-devices.ts';
import { activeMember, addBranch } from '../team/support.ts';
import { called, nextOf } from './call-support.ts';
import {
  codeOf,
  created,
  pairedScreen,
  pairingRows,
  pairOf,
  polled,
  screenChannel,
  screenRow,
  screenSignals,
  stateOf,
  tvCode,
} from './screen-support.ts';
import {
  arrived,
  cardOf,
  type DayWorld,
  dayWorld,
  type Member,
  moveTo,
  post,
  slotAt,
  today,
} from './support.ts';

let w: DayWorld;
let doctor: Member;

beforeAll(async () => {
  w = await dayWorld(2026_12_06_05);
  doctor = await w.doctor();
}, 180_000);

afterAll(async () => {
  await w.world.app.app.close();
});

describe('wrong codes at once', () => {
  it('count one by one: four 400, the rest 423, five failures kept', async () => {
    const screen = await created(w, {
      name: 'شاشة السباق',
      showBy: 'doctor',
      memberIds: [doctor.membershipId],
    });
    const tv = await tvCode(w.world.app);
    const guesses = Array.from({ length: 10 }, (_, i) =>
      String((Number(tv.code) + i + 1) % 1_000_000).padStart(6, '0'),
    );
    const answers = await Promise.all(guesses.map((g) => pairOf(w, screen.id, g)));
    const codes = answers.map((r) => r.statusCode).sort();
    expect(codes.filter((c) => c === 400)).toHaveLength(4);
    expect(codes.filter((c) => c === 423)).toHaveLength(6);
    const [row] = await screenRow(screen.id);
    expect(row?.pairFailures).toBe(5);
  });

  it('a right code keeps the count of the wrong ones before it', async () => {
    const screen = await created(w, {
      name: 'شاشة العدّ',
      showBy: 'doctor',
      memberIds: [doctor.membershipId],
    });
    const tv = await tvCode(w.world.app);
    const wrong = tv.code === '000000' ? '000001' : '000000';
    for (let i = 0; i < 3; i += 1) expect((await pairOf(w, screen.id, wrong)).statusCode).toBe(400);
    expect((await pairOf(w, screen.id, tv.code)).statusCode).toBe(200);
    const [row] = await screenRow(screen.id);
    expect(row?.pairFailures).toBe(3);
  });
});

describe('the token', () => {
  it('works for a screen paired through its id in upper case', async () => {
    const screen = await created(w, {
      name: 'شاشة الحروف',
      showBy: 'doctor',
      memberIds: [doctor.membershipId],
    });
    const tv = await tvCode(w.world.app);
    expect((await pairOf(w, screen.id.toUpperCase(), tv.code)).statusCode).toBe(200);
    const state = await polled(w.world.app, tv.pollToken);
    expect((await stateOf(w.world.app, state.deviceToken ?? '')).statusCode).toBe(200);
  });
});

describe('codes', () => {
  it('free a used code’s value', async () => {
    const screen = await created(w, {
      name: 'شاشة الرمز',
      showBy: 'doctor',
      memberIds: [doctor.membershipId],
    });
    const tv = await tvCode(w.world.app);
    const before = new Set((await pairingRows()).map((r) => r.codeHmac));
    expect((await pairOf(w, screen.id, tv.code)).statusCode).toBe(200);
    const after = await pairingRows();
    const spent = after.filter((r) => r.pairedAt !== null && !before.has(r.codeHmac));
    expect(spent.length).toBeGreaterThan(0);
  });

  it('count IPv6 by /48 and IPv4 by address', () => {
    expect(networkOf('2001:db8:1:2:3:4:5:6')).toBe('2001:0db8:0001::/48');
    expect(networkOf('2001:db8:1:ffff::1')).toBe('2001:0db8:0001::/48');
    expect(networkOf('198.51.100.7')).toBe('198.51.100.7');
    expect(networkOf('::ffff:198.51.100.7')).toBe('198.51.100.7');
  });

  it('answer 429 for the eleventh code from one /48', async () => {
    for (let i = 0; i < 10; i += 1) {
      expect((await codeOf(w.world.app, `2001:db8:7:${String(i + 1)}::1`)).statusCode).toBe(201);
    }
    expect((await codeOf(w.world.app, '2001:db8:7:ff::1')).statusCode).toBe(429);
  });
});

describe('signals', () => {
  it('reach only the screens of the call’s branch', async () => {
    const other = await addBranch(w.clinic.clinicId, 'فرع الشيخ مقصود');
    const there = await activeMember(w.world, w.clinic, [{ role: 'doctor', branchId: other }]);
    w.cookies.add(there.cookie);
    const res = await post(
      w.world.app,
      '/queue/screens',
      { branchId: other, name: 'شاشة الفرع', showBy: 'doctor', memberIds: [there.membershipId] },
      w.owner,
    );
    expect(res.statusCode).toBe(201);
    const elsewhere = res.json<{ screen: { id: string } }>().screen.id;
    const tv = await tvCode(w.world.app);
    expect((await pairOf(w, elsewhere, tv.code)).statusCode).toBe(200);
    const here = await pairedScreen(w, 'شاشة هنا', {
      showBy: 'doctor',
      memberIds: [doctor.membershipId],
    });
    const id = (await slotAt(w, doctor.membershipId, '09:00')).id;
    await moveTo(w, '08:50');
    await arrived(w, id);
    called(await nextOf(w, w.desk.cookie, cardOf(await today(w), doctor.membershipId).queueId));
    const signals = await screenSignals(w.clinic.clinicId);
    const to = (screenId: string) =>
      signals.filter((s) => s.channel === screenChannel(w.clinic.clinicId, screenId));
    expect(to(here.screen.id).some((s) => s.payload['kind'] === 'call')).toBe(true);
    expect(to(elsewhere).some((s) => s.payload['kind'] === 'call')).toBe(false);
    expect(to(elsewhere).some((s) => s.payload['kind'] === 'screen')).toBe(false);
  });
});
