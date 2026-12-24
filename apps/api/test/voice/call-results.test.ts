// Spec A-10 criteria 20–24, 32, 33, 40, 42 (slice A-10-03; contract rows «النتائج», the card's
// `confirm`, «سجل النداءات»): each screen says once what it did with a call it shows; a call nobody
// said after 15 s is unconfirmed, with its cause; nothing is expected in quiet time, while muted or
// of a call brought in late; a silent screen is told since when; the log's totals, pages and a
// doctor's own. The screen's read says what is to be said and nothing of a patient.
import { CALL_LOG_RULES, suggestedPhrase } from '@shifa/contracts';
import { patient, queueCall } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { cmd, deviceOf, one } from '../offline/commands-support.ts';
import { changesOf, changesSince, snapshot } from '../offline/support.ts';
import { called, callsOf, nextOf, recalled, recallOf, undoOf } from '../queue/call-support.ts';
import { saveDoctor } from '../queue/order-support.ts';
import { pairedScreen, screenState, screens } from '../queue/screen-support.ts';
import {
  arrived,
  cardOf,
  type DayWorld,
  dayWorld,
  errorOf,
  type Member,
  moveTo,
  slotAt,
  today,
} from '../queue/support.ts';
import { outboxOf, staffChannel } from '../realtime/support.ts';
import { createRoom, post } from '../scheduling/support.ts';
import {
  confirmOf,
  log,
  logOf,
  muted,
  ON,
  reported,
  reportOf,
  saved,
  voice,
  windowOf,
} from './branch-support.ts';
import { refusal, seedPack } from './support.ts';

let w: DayWorld;
let doctor: Member;
let samer: Member;
let hall: Awaited<ReturnType<typeof pairedScreen>>;
let side: Awaited<ReturnType<typeof pairedScreen>>;
let queueId = '';
const later = (seconds: number) => {
  w.clock.advanceBy(seconds * 1_000);
};
/** «التالي» for the first doctor; the call's id. */
async function call(): Promise<string> {
  later(1);
  const { call: made } = called(await nextOf(w, w.desk.cookie, queueId));
  if (!made) throw new Error('nobody called');
  return made.callId;
}
const confirm = () => confirmOf(w, doctor.membershipId);
const hallSees = () => screenState(w.world.app, hall.token, '?live=true');
const hallSound = async () => (await today(w)).screens.find((s) => s.id === hall.screen.id)?.sound;

beforeAll(async () => {
  w = await dayWorld(2026_12_24_32);
  await seedPack('2026.1');
  doctor = await w.doctor();
  samer = await w.doctor();
  const { branchId } = w.clinic;
  const room = await createRoom(w.world.app, w.owner, { branchId, name: 'الغرفة 1' });
  const set = await saveDoctor(w.world.app, w.owner, branchId, doctor.membershipId, {
    ...{ walkInRule: 'every_n', n: 2, defaultRoomId: room.id, expectedUpdatedAt: null },
  });
  if (set.statusCode !== 200) throw new Error(set.body);
  const booked: string[] = [];
  for (let i = 0; i < 16; i += 1) {
    const time = `${i < 6 ? '09' : i < 12 ? '10' : '11'}:${String((i % 6) * 10).padStart(2, '0')}`;
    booked.push((await slotAt(w, doctor.membershipId, time)).id);
  }
  booked.push((await slotAt(w, samer.membershipId, '09:00')).id);
  hall = await pairedScreen(w, 'شاشة الصالة', {
    showBy: 'doctor',
    memberIds: [doctor.membershipId],
  });
  side = await pairedScreen(w, 'شاشة سامر', { showBy: 'doctor', memberIds: [samer.membershipId] });
  await saved(w, {
    enabled: true,
    rooms: [{ roomId: room.id, phraseKey: suggestedPhrase('الغرفة 1') }],
  });
  await moveTo(w, '08:50');
  for (const id of booked) await arrived(w, id);
  queueId = cardOf(await today(w), doctor.membershipId).queueId;
}, 180_000);

afterAll(async () => {
  await w.world.app.app.close();
});

describe('a call that is heard', () => {
  it('waits, then holds what the screen said, once, and tells the staff', async () => {
    await reported(w, hall.token);
    const id = await call();
    expect(await confirm()).toMatchObject({ state: 'waiting', results: [], cause: null });
    const seen = (await hallSees()).lastCalls[0];
    expect(seen).toMatchObject({ callId: id, undone: false, reported: false });
    expect(seen?.phraseKey).toBe(suggestedPhrase('الغرفة 1'));
    later(4);
    await reported(w, hall.token, [{ callId: id, result: 'voice' }]);
    const staff = await outboxOf(w.clinic.clinicId);
    expect(staff.at(-1)).toMatchObject({
      channel: staffChannel(w.clinic.clinicId, w.clinic.branchId),
      payload: { kind: 'call_result', callId: id },
    });
    // The first word stands, and a repeat tells nobody.
    await reported(w, hall.token, [{ callId: id, result: 'silent', reason: 'blocked' }]);
    expect(await outboxOf(w.clinic.clinicId)).toHaveLength(staff.length);
    const at = w.clock.now().toISOString();
    expect(await confirm()).toMatchObject({
      state: 'heard',
      results: [
        { screenId: hall.screen.id, screenName: 'شاشة الصالة', result: 'voice', reason: null, at },
      ],
    });
    expect((await hallSees()).lastCalls[0]?.reported).toBe(true);
    const listed = (await screens(w)).find((s) => s.id === hall.screen.id);
    expect(listed?.lastCall?.result?.result).toBe('voice');
  });

  it('is not another screen’s to report, nor a call nobody knows', async () => {
    const id = (await callsOf(queueId)).at(-1)?.id ?? '';
    const unknown = '5a2f6b1c-9d1e-4f7a-8b3c-2d4e6f8a0b1c';
    await reported(w, side.token, [{ callId: id }, { callId: unknown }]);
    expect((await confirm())?.results.map((r) => r.screenId)).toEqual([hall.screen.id]);
    expect((await reportOf(w, null)).statusCode).toBe(401);
    expect((await reportOf(w, 'forged.token')).statusCode).toBe(401);
  });

  it('keeps the device’s time between the call and now', async () => {
    const id = await call();
    await reported(w, hall.token, [{ callId: id, at: '2020-01-01T00:00:00.000Z' }]);
    const early = await confirm();
    expect(Date.parse(early?.results[0]?.at ?? '')).toBe(
      (await callsOf(queueId)).at(-1)?.at.getTime(),
    );
    later(1);
    await windowOf(w, [{ callId: id, at: '2099-01-01T00:00:00.000Z' }]);
    const both = await confirm();
    expect(both?.results.map((r) => [r.screenId, r.screenName])).toEqual([
      [hall.screen.id, 'شاشة الصالة'],
      [null, null],
    ]);
    expect(both?.results[1]?.at).toBe(w.clock.now().toISOString());
  });
});

describe('a call nobody said (criteria 22, 32, 40)', () => {
  it('is unconfirmed after 15 s for want of an answer, and the screen silent since it', async () => {
    const id = await call();
    await hallSees();
    later(14);
    expect((await confirm())?.state).toBe('waiting');
    later(1);
    expect(await confirm()).toMatchObject({ state: 'unconfirmed', cause: 'no_answer' });
    const made = (await callsOf(queueId)).at(-1);
    expect(made?.id).toBe(id);
    const since = made?.at.toISOString();
    expect(await hallSound()).toMatchObject({ state: 'on', silentSince: since });
    // A recall unheard as well: silent since the first of them.
    const again = recalled(await recallOf(w, w.desk.cookie, queueId)).call;
    later(15);
    expect(await hallSound()).toMatchObject({ silentSince: since });
    // Heard again: silent no more.
    await reported(w, hall.token, [{ callId: again.callId, result: 'chime' }]);
    expect((await confirm())?.state).toBe('heard');
    expect((await hallSound())?.silentSince).toBeNull();
  });

  it('names a blocked sound, and a screen that is not there', async () => {
    await reported(w, hall.token, [], { ...ON, state: 'blocked' });
    const id = await call();
    await reported(w, hall.token, [{ callId: id, result: 'silent', reason: 'blocked' }], {
      ...ON,
      state: 'blocked',
    });
    later(15);
    expect(await confirm()).toMatchObject({ state: 'unconfirmed', cause: 'blocked' });
    expect((await hallSound())?.state).toBe('blocked');
    later(91);
    expect(await confirm()).toMatchObject({ state: 'unconfirmed', cause: 'offline' });
  });

  it('shows a download’s progress', async () => {
    const sound = { state: 'downloading', percent: 40, packVersion: null } as const;
    await reported(w, hall.token, [], sound);
    expect(await hallSound()).toMatchObject({ state: 'downloading', percent: 40 });
    await reported(w, hall.token);
  });
});

describe('a call nobody ought to say', () => {
  it('is not expected while muted, in quiet time, or once voice is off', async () => {
    const { mutedUntil } = await muted(w, { minutes: 15 });
    await call();
    later(20);
    expect(await confirm()).toMatchObject({ state: 'not_expected', cause: null });
    expect(await hallSound()).toMatchObject({ state: 'muted', until: mutedUntil });
    // The mute off: the call made in it is still not held against the screen.
    await muted(w, { off: true });
    expect((await confirm())?.state).toBe('not_expected');

    await saved(w, { periods: [{ from: '06:00', to: '23:00', volume: null }] });
    expect((await voice(w)).now).toMatchObject({ volume: null, source: 'period' });
    await call();
    later(20);
    expect((await confirm())?.state).toBe('not_expected');
    expect((await hallSound())?.state).toBe('quiet');
    // A test sounds even then.
    await hallSees();
    const test = `/queue/screens/${hall.screen.id}/test`;
    const sounded = await post(w.world.app, test, { sound: true }, w.desk.cookie);
    expect(sounded.statusCode).toBe(202);
    await saved(w, { periods: [], enabled: false });
    expect(await confirm()).toBeNull();
    expect((await hallSound())?.state).toBe('off');
    await saved(w, { enabled: true });
  });

  it('is not expected when its screen says it was quiet when it came', async () => {
    // Silent since a call of before, until something of it is heard.
    expect((await hallSound())?.silentSince).not.toBeNull();
    await reported(w, hall.token, [{ callId: await call() }]);
    const id = await call();
    await reported(w, hall.token, [{ callId: id, result: 'silent', reason: 'quiet' }]);
    later(20);
    expect((await confirm())?.state).toBe('not_expected');
    expect((await hallSound())?.silentSince).toBeNull();
  });
});

describe('a call taken back', () => {
  it('stays in the screen’s read for a minute, marked, and is in no total', async () => {
    const before = (await log(w)).summary;
    const id = await call();
    expect((await undoOf(w, w.desk.cookie, id)).statusCode).toBe(200);
    expect((await hallSees()).lastCalls.find((c) => c.callId === id)?.undone).toBe(true);
    const after = await log(w);
    expect(after.summary).toEqual(before);
    expect(after.items.find((i) => i.callId === id)).toMatchObject({
      undone: true,
      state: 'not_expected',
    });
    later(61);
    expect((await hallSees()).lastCalls.some((c) => c.callId === id)).toBe(false);
    expect((await hallSees()).lastCalls).toHaveLength(5);
  });
});

describe('without internet (criteria 14, 20)', () => {
  it('gives the reception’s window its voice and the clips', async () => {
    const snap = await snapshot(w);
    expect(snap.voice).toMatchObject({ packVersion: '2026.1', speaks: false, volume: 70 });
    expect(snap.playList?.packVersion).toBe('2026.1');
    expect(snap.rooms[0]?.phraseKey).toBe(suggestedPhrase('الغرفة 1'));
    // They come with a snapshot only: once the voice changed, the device is sent for another.
    expect((await changesSince(w, snap.cursor)).cursor.split('.')[3]).toMatch(/^v/);
    await saved(w, { volume: 60 });
    const old = await changesOf(w, w.desk.cookie, snap.cursor);
    expect(refusal(old)).toEqual([410, 'cursor_too_old']);
    expect((await snapshot(w)).voice?.volume).toBe(60);
    await saved(w, { volume: 70 });
  });

  it('does not have an old call said when it is brought in, nor holds it against anyone', async () => {
    const device = await deviceOf(w, w.desk.cookie, 'جهاز الاستقبال');
    const send = async (type: 'next' | 'recall', payload: Record<string, unknown>, age: number) => {
      const made = new Date(w.clock.now().getTime() - age * 1_000).toISOString();
      const c = cmd(w, type, payload, made);
      expect((await one(w, w.desk.cookie, device, c)).outcome).toBe('applied');
      const [row] = await superuserDb(workerDatabaseName())
        .select()
        .from(queueCall)
        .where(eq(queueCall.id, c.commandId));
      return { id: c.commandId, voice: row?.voice };
    };
    const card = cardOf(await today(w), doctor.membershipId);
    const old = await send(
      'next',
      {
        queueId,
        appointmentId: card.waiting[0]?.appointmentId,
        doneAppointmentId: card.inRoom?.appointmentId ?? null,
      },
      90,
    );
    expect(old.voice).toBe('late');
    expect((await hallSees()).lastCalls[0]).toMatchObject({ callId: old.id, reported: true });
    later(20);
    expect((await confirm())?.state).toBe('not_expected');
    const fresh = await send('recall', { queueId }, 5);
    expect(fresh.voice).toBe('due');
    // The window said it while there was no internet; its word comes after the call.
    await windowOf(w, [{ callId: fresh.id }]);
    expect((await confirm())?.state).toBe('heard');
  });
});

describe('«سجل النداءات» (criteria 24, 42)', () => {
  it('lists the day newest first with its totals, and only the unheard when asked', async () => {
    const all = await log(w);
    const rows = await callsOf(queueId);
    expect(all.items.map((i) => i.callId)).toEqual(rows.map((r) => r.id).reverse());
    const standing = all.items.filter((i) => !i.undone);
    expect(all.summary).toEqual({
      calls: standing.length,
      heard: standing.filter((i) => i.state === 'heard').length,
      unheard: standing.filter((i) => i.state === 'unconfirmed').length,
      recalls: standing.filter((i) => i.kind === 'recall').length,
    });
    expect(all.summary.unheard).toBeGreaterThan(0);
    expect(all.items[0]).toMatchObject({ destination: 'الغرفة 1', kind: 'recall' });
    expect(all.items[0]?.calledBy).not.toBeNull();
    expect(all).toMatchObject({ voiceEnabled: true, nextCursor: null });
    // The hall was one press from the log: a call nobody heard is in it (criterion 42).
    const unheard = await log(w, '&unheard=true');
    expect(unheard.items).toHaveLength(all.summary.unheard);
    expect(unheard.summary).toEqual(all.summary);
  });

  it('is a doctor’s own, whoever they ask for; reception filters by doctor', async () => {
    const theirs = `&memberId=${doctor.membershipId}`;
    expect((await log(w, theirs, samer.cookie)).items).toEqual([]);
    const own = await log(w, `&memberId=${samer.membershipId}`, doctor.cookie);
    expect(own.items).toHaveLength((await log(w)).items.length);
    expect((await log(w, theirs)).items.length).toBeGreaterThan(0);
    expect((await log(w, `&memberId=${samer.membershipId}`)).items).toEqual([]);
    const stranger = await w.world.clinic();
    expect((await logOf(w, '', stranger.owner.cookie)).statusCode).toBe(404);
  });

  it('comes in pages that neither repeat nor skip', async () => {
    const [last] = (await callsOf(queueId)).slice(-1);
    if (!last) throw new Error('no call');
    // Same moment on purpose: the id decides.
    const at = new Date(last.at.getTime() + 1_000);
    const more = Array.from({ length: CALL_LOG_RULES.page + 5 }, () => ({
      ...{ ...last, id: crypto.randomUUID(), at, kind: 'recall' as const },
    }));
    await superuserDb(workerDatabaseName()).insert(queueCall).values(more);
    later(2);
    const first = await log(w);
    expect(first.items).toHaveLength(CALL_LOG_RULES.page);
    const second = await log(w, `&cursor=${first.nextCursor ?? ''}`);
    const ids = [...first.items, ...second.items].map((i) => i.callId);
    expect(second.nextCursor).toBeNull();
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toHaveLength(first.summary.calls + ids.length - standingOf(first, second));
  });
});

const standingOf = (...pages: { items: { undone: boolean }[] }[]) =>
  pages.flatMap((p) => p.items).filter((i) => !i.undone).length;

describe('privacy and limits', () => {
  it('says nothing of a patient in the screen’s read or the log', async () => {
    const charts = await superuserDb(workerDatabaseName())
      .select()
      .from(patient)
      .where(eq(patient.tenantId, w.clinic.clinicId));
    expect(charts.length).toBeGreaterThan(10);
    const text = JSON.stringify([await hallSees(), await log(w)]);
    for (const c of charts) {
      expect(text).not.toContain(c.id);
      expect(text).not.toContain(`${c.givenName} ${c.familyName ?? ''}`);
    }
  });

  it('refuses a device that reports without end', async () => {
    let last = await reportOf(w, side.token);
    for (let i = 0; i < 60 && last.statusCode === 202; i += 1) last = await reportOf(w, side.token);
    expect(last.statusCode).toBe(429);
    expect(errorOf(last).code).toBe('rate_limited');
    expect(Number(last.headers['retry-after'])).toBeGreaterThan(0);
    // The other screen is not held back.
    expect((await reportOf(w, hall.token)).statusCode).toBe(202);
  });
});
