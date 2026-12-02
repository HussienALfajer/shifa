// Spec A-05 criteria 19, 29, 30, 37, 45 (slice A-05-06; contract rows «الشاشات»: list, add, pair,
// rename, revoke; the screens strip's test): the owner adds a screen to a branch with the doctors
// or rooms it shows (1–8, of the branch; a name unique in the branch), pairs it with the code its
// TV shows (wrong codes: 400 `code_invalid` with `attemptsLeft`, the fifth 423 `code_locked`;
// 410 `code_expired`; a used code is spent), renames it or changes what it shows (409 `stale`),
// and revokes it (it leaves the list; its TV's next read answers 401 `screen_revoked`).
// Reception tests a screen it reaches (409 `screen_offline` otherwise). A support session reads
// the list and writes nothing. Audit rows hold ids and keys, never a name or a code.
import { QueueScreen } from '@shifa/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { supportTabOn } from '../patients/reads-support.ts';
import { createRoom, get } from '../scheduling/support.ts';
import { addBranch } from '../team/support.ts';
import {
  created,
  createOf,
  FULLY_KIOSK_UA,
  listOf,
  pairedScreen,
  pairingRows,
  pairOf,
  polled,
  revokeOf,
  screenRow,
  screens,
  screenTokenOf,
  stateOf,
  testOf,
  tvCode,
  updateOf,
} from './screen-support.ts';
import { type DayWorld, dayWorld, errorOf, type Member, queueAudit } from './support.ts';

let w: DayWorld;
let doctor: Member;
let samer: Member;
let otherBranch = '';
let roomA = '';
let roomElsewhere = '';

/** Moves the clock on by `minutes`, keeping every session alive (10-minute steps). */
async function later(minutes: number): Promise<void> {
  let left = minutes * 60_000;
  while (left > 0) {
    const step = Math.min(left, 10 * 60_000);
    w.clock.advanceBy(step);
    left -= step;
    for (const cookie of w.cookies) {
      const res = await get(w.world.app, '/auth/session', cookie);
      if (res.statusCode !== 200) throw new Error(`session lost: ${String(res.statusCode)}`);
    }
  }
}

beforeAll(async () => {
  w = await dayWorld(2026_12_06_01);
  doctor = await w.doctor();
  samer = await w.doctor();
  otherBranch = await addBranch(w.clinic.clinicId, 'فرع العزيزية');
  roomA = (await createRoom(w.world.app, w.owner, { branchId: w.clinic.branchId, name: 'غرفة 1' }))
    .id;
  roomElsewhere = (
    await createRoom(w.world.app, w.owner, { branchId: otherBranch, name: 'غرفة الفرع الآخر' })
  ).id;
}, 180_000);

afterAll(async () => {
  await w.world.app.app.close();
});

describe('adding a screen', () => {
  it('starts with no screens', async () => {
    expect(await screens(w)).toEqual([]);
  });

  it('adds an unpaired screen showing doctors, in the order given', async () => {
    const screen = await created(w, {
      name: 'شاشة الصالة',
      showBy: 'doctor',
      memberIds: [samer.membershipId, doctor.membershipId],
    });
    expect(QueueScreen.parse(screen)).toMatchObject({
      branchId: w.clinic.branchId,
      name: 'شاشة الصالة',
      showBy: 'doctor',
      rooms: [],
      status: 'unpaired',
      lastSeenAt: null,
      lastCall: null,
      deviceKind: null,
      pairedAt: null,
    });
    expect(screen.members.map((m) => m.id)).toEqual([samer.membershipId, doctor.membershipId]);
    expect(screen.members.every((m) => m.name.length > 0)).toBe(true);
    expect((await screens(w)).map((s) => s.id)).toContain(screen.id);
  });

  it('adds a screen showing rooms', async () => {
    const screen = await created(w, { name: 'شاشة الغرف', showBy: 'room', roomIds: [roomA] });
    expect(screen.rooms).toEqual([{ id: roomA, name: 'غرفة 1' }]);
    expect(screen.members).toEqual([]);
  });

  it('refuses a name another screen of the branch holds (409 name_taken)', async () => {
    const res = await createOf(w, {
      name: 'شاشة الصالة',
      showBy: 'doctor',
      memberIds: [doctor.membershipId],
    });
    expect(res.statusCode).toBe(409);
    expect(errorOf(res).code).toBe('name_taken');
  });

  it('refuses the wrong list for its kind, or none (400)', async () => {
    const wrong = await createOf(w, { name: 'خطأ', showBy: 'doctor', roomIds: [roomA] });
    expect(wrong.statusCode).toBe(400);
    const none = await createOf(w, { name: 'خطأ', showBy: 'room' });
    expect(none.statusCode).toBe(400);
    const nine = await createOf(w, {
      name: 'خطأ',
      showBy: 'room',
      roomIds: Array.from({ length: 9 }, () => roomA),
    });
    expect(nine.statusCode).toBe(400);
  });

  it('refuses a room of another branch or someone who is not a doctor of the branch (404)', async () => {
    const room = await createOf(w, { name: 'خطأ', showBy: 'room', roomIds: [roomElsewhere] });
    expect(room.statusCode).toBe(404);
    const member = await createOf(w, {
      name: 'خطأ',
      showBy: 'doctor',
      memberIds: [w.desk.membershipId],
    });
    expect(member.statusCode).toBe(404);
  });

  it('is the owner’s: reception gets 403, a support session reads the list only', async () => {
    const desk = await createOf(
      w,
      { name: 'شاشة', showBy: 'doctor', memberIds: [doctor.membershipId] },
      w.desk.cookie,
    );
    expect(desk.statusCode).toBe(403);
    const { tab } = await supportTabOn(w.world, w.clinic);
    expect((await listOf(w, tab)).statusCode).toBe(200);
    const write = await createOf(
      w,
      { name: 'شاشة', showBy: 'doctor', memberIds: [doctor.membershipId] },
      tab,
    );
    expect(write.statusCode).toBe(403);
    expect(errorOf(write).code).toBe('support_read_only');
  });
});

describe('pairing', () => {
  it('pairs with the TV’s code; the TV’s poll gets its token once; the device kind is kept', async () => {
    const screen = await created(w, {
      name: 'شاشة الاستقبال',
      showBy: 'doctor',
      memberIds: [doctor.membershipId],
    });
    const tv = await tvCode(w.world.app, undefined, FULLY_KIOSK_UA);
    expect(tv.code).toMatch(/^\d{6}$/);
    expect((await polled(w.world.app, tv.pollToken)).status).toBe('pending');
    const res = await pairOf(w, screen.id, tv.code);
    expect(res.statusCode).toBe(200);
    const paired = res.json<{ screen: { deviceKind: string; pairedAt: string; status: string } }>()
      .screen;
    expect(paired.deviceKind).toBe('fully_kiosk');
    expect(paired.pairedAt).not.toBeNull();
    const first = await polled(w.world.app, tv.pollToken);
    expect(first.status).toBe('paired');
    expect(first.deviceToken).toMatch(/^v1\./);
    // The token is handed over once.
    const again = await stateOrPoll(tv.pollToken);
    expect(again).toBe(404);
    // Its read works.
    expect((await stateOf(w.world.app, first.deviceToken ?? '')).statusCode).toBe(200);
    // No code, poll token or device token is stored in clear.
    const rows = await pairingRows();
    const text = JSON.stringify(rows);
    expect(text).not.toContain(tv.code);
    expect(text).not.toContain(tv.pollToken);
    expect(text).not.toContain(first.deviceToken);
    const [row] = await screenRow(screen.id);
    expect(JSON.stringify(row)).not.toContain(first.deviceToken?.split('.')[3] ?? 'none');
  });

  it('spends a used code: a second screen cannot take it', async () => {
    const one = await created(w, { name: 'أ', showBy: 'doctor', memberIds: [doctor.membershipId] });
    const two = await created(w, { name: 'ب', showBy: 'doctor', memberIds: [doctor.membershipId] });
    const tv = await tvCode(w.world.app);
    expect((await pairOf(w, one.id, tv.code)).statusCode).toBe(200);
    const res = await pairOf(w, two.id, tv.code);
    expect(res.statusCode).toBe(400);
    expect(errorOf(res).code).toBe('code_invalid');
  });

  it('counts wrong codes: 4, 3, 2, 1 left, then 423 code_locked even for the right code', async () => {
    const screen = await created(w, {
      name: 'شاشة الأخطاء',
      showBy: 'doctor',
      memberIds: [doctor.membershipId],
    });
    const tv = await tvCode(w.world.app);
    const wrong = tv.code === '000000' ? '000001' : '000000';
    const left: number[] = [];
    for (let i = 0; i < 4; i += 1) {
      const res = await pairOf(w, screen.id, wrong);
      expect(res.statusCode).toBe(400);
      left.push(res.json<{ error: { attemptsLeft: number } }>().error.attemptsLeft);
    }
    expect(left).toEqual([4, 3, 2, 1]);
    const fifth = await pairOf(w, screen.id, wrong);
    expect(fifth.statusCode).toBe(423);
    expect(errorOf(fifth).code).toBe('code_locked');
    const right = await pairOf(w, screen.id, tv.code);
    expect(right.statusCode).toBe(423);
    // The lock ends with its 10-minute window; by then that code has expired too.
    await later(11);
    const fresh = await tvCode(w.world.app);
    expect((await pairOf(w, screen.id, fresh.code)).statusCode).toBe(200);
  });

  it('answers 410 code_expired after 10 minutes, and the TV’s poll says expired', async () => {
    const screen = await created(w, {
      name: 'شاشة متأخرة',
      showBy: 'doctor',
      memberIds: [doctor.membershipId],
    });
    const tv = await tvCode(w.world.app);
    await later(11);
    const res = await pairOf(w, screen.id, tv.code);
    expect(res.statusCode).toBe(410);
    expect(errorOf(res).code).toBe('code_expired');
    expect((await polled(w.world.app, tv.pollToken)).status).toBe('expired');
  });

  it('is the owner’s (403 for reception)', async () => {
    const screen = await created(w, {
      name: 'شاشة ممنوعة',
      showBy: 'doctor',
      memberIds: [doctor.membershipId],
    });
    const tv = await tvCode(w.world.app);
    expect((await pairOf(w, screen.id, tv.code, w.desk.cookie)).statusCode).toBe(403);
  });

  it('re-pairing a screen replaces its TV: the old token answers 401 screen_revoked', async () => {
    const { screen, token } = await pairedScreen(w, 'شاشة تُستبدل', {
      showBy: 'doctor',
      memberIds: [doctor.membershipId],
    });
    const tv = await tvCode(w.world.app);
    expect((await pairOf(w, screen.id, tv.code)).statusCode).toBe(200);
    const old = await stateOf(w.world.app, token);
    expect(old.statusCode).toBe(401);
    expect(errorOf(old).code).toBe('screen_revoked');
  });
});

describe('changing and revoking', () => {
  it('renames and changes what it shows; an older updatedAt answers 409 stale', async () => {
    const screen = await created(w, {
      name: 'شاشة قديمة',
      showBy: 'doctor',
      memberIds: [doctor.membershipId],
    });
    const res = await updateOf(w, screen.id, {
      name: 'شاشة جديدة',
      showBy: 'room',
      roomIds: [roomA],
      expectedUpdatedAt: screen.updatedAt,
    });
    expect(res.statusCode).toBe(200);
    const changed = res.json<{ screen: { name: string; showBy: string; rooms: unknown[] } }>()
      .screen;
    expect(changed).toMatchObject({ name: 'شاشة جديدة', showBy: 'room' });
    const stale = await updateOf(w, screen.id, {
      name: 'شاشة ثالثة',
      showBy: 'doctor',
      memberIds: [doctor.membershipId],
      expectedUpdatedAt: screen.updatedAt,
    });
    expect(stale.statusCode).toBe(409);
    expect(errorOf(stale).code).toBe('stale');
  });

  it('revokes: the screen leaves the list, its reads and its channel token answer 401', async () => {
    const { screen, token } = await pairedScreen(w, 'شاشة تُلغى', {
      showBy: 'doctor',
      memberIds: [doctor.membershipId],
    });
    const res = await revokeOf(w, screen.id);
    expect(res.statusCode).toBe(204);
    expect((await screens(w)).map((s) => s.id)).not.toContain(screen.id);
    const read = await stateOf(w.world.app, token);
    expect(read.statusCode).toBe(401);
    expect(errorOf(read).code).toBe('screen_revoked');
    expect((await screenTokenOf(w.world.app, token)).statusCode).toBe(401);
    // A revoked screen is gone: a second revoke, a rename or a pair answers 404.
    expect((await revokeOf(w, screen.id)).statusCode).toBe(404);
    const tv = await tvCode(w.world.app);
    expect((await pairOf(w, screen.id, tv.code)).statusCode).toBe(404);
    // Its name is free again.
    expect(
      (await createOf(w, { name: 'شاشة تُلغى', showBy: 'doctor', memberIds: [doctor.membershipId] }))
        .statusCode,
    ).toBe(201);
  });

  it('answers 404 for a screen of another clinic', async () => {
    const other = await w.world.clinic();
    const res = await revokeOf(w, (await screens(w))[0]?.id ?? '', other.owner.cookie);
    expect(res.statusCode).toBe(404);
  });
});

describe('testing a screen («اختبار»)', () => {
  it('answers 409 screen_offline for an unpaired screen or one not seen for 90 s', async () => {
    const unpaired = await created(w, {
      name: 'شاشة بلا جهاز',
      showBy: 'doctor',
      memberIds: [doctor.membershipId],
    });
    const res = await testOf(w, unpaired.id);
    expect(res.statusCode).toBe(409);
    expect(errorOf(res).code).toBe('screen_offline');
  });

  it('answers 202 for a screen read in the last 90 s; reception may, the accountant may not', async () => {
    const { screen, token } = await pairedScreen(w, 'شاشة للاختبار', {
      showBy: 'doctor',
      memberIds: [doctor.membershipId],
    });
    expect((await stateOf(w.world.app, token)).statusCode).toBe(200);
    expect((await testOf(w, screen.id)).statusCode).toBe(202);
    const accountant = await w.member('accountant');
    expect((await testOf(w, screen.id, accountant.cookie)).statusCode).toBe(403);
    await later(2);
    expect((await testOf(w, screen.id)).statusCode).toBe(409);
  });
});

describe('audit', () => {
  it('records added, changed, paired and revoked with ids and keys only', async () => {
    const rows = await queueAudit(w.clinic.clinicId);
    const events = new Set(rows.map((r) => r.event));
    for (const event of [
      'queue.screen_added',
      'queue.screen_changed',
      'queue.screen_paired',
      'queue.screen_revoked',
    ]) {
      expect(events).toContain(event);
    }
    const text = JSON.stringify(rows.filter((r) => r.event.startsWith('queue.screen_')));
    expect(text).not.toContain('شاشة');
    const paired = rows.find((r) => r.event === 'queue.screen_paired');
    expect(typeof (paired?.data as Record<string, unknown> | undefined)?.['deviceKind']).toBe(
      'string',
    );
  });
});

async function stateOrPoll(pollToken: string): Promise<number> {
  const res = await w.world.app.app.inject({
    method: 'POST',
    url: '/screen-devices/pairing-codes/poll',
    headers: { 'content-type': 'application/json' },
    payload: { pollToken },
  });
  return res.statusCode;
}
