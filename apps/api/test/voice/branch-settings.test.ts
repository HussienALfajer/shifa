// Spec A-10 criteria 2, 3, 25, 26, 28, 36, 41 (slice A-10-03; contract rows «الصوت» and «كتم
// الصوت»): the defaults before the first save; voice only with a pack; the document saved whole
// against what was read (409 `stale` with it now); the reason at each field that does not fit; the
// first screen speaks and later ones show; a mute that ends by the clock; who may do what; and a
// clinic without the entitlement.
import { ErrorBody, suggestedPhrase } from '@shifa/contracts';
import { tenantOverride } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { supportTabOn } from '../patients/reads-support.ts';
import {
  pairedScreen,
  pairOf,
  polled,
  revokeOf,
  screenSignals,
  screenState,
  screens,
  testOf,
  tvCode,
} from '../queue/screen-support.ts';
import {
  at,
  DAY,
  type DayWorld,
  dayWorld,
  errorOf,
  type Member,
  NEXT_DAY,
  queueAudit,
} from '../queue/support.ts';
import { outboxOf, staffChannel } from '../realtime/support.ts';
import { createRoom, patch } from '../scheduling/support.ts';
import {
  boardVoice,
  logOf,
  muted,
  muteOf,
  reported,
  saved,
  saveOf,
  voice,
  voiceOf,
  windowOf,
} from './branch-support.ts';
import { ok, refusal, seedPack } from './support.ts';

let w: DayWorld;
let doctor: Member;
let one = '';
let oneAt = '';
let two = '';
let hall: Awaited<ReturnType<typeof pairedScreen>>;

const reasons = (res: Awaited<ReturnType<typeof saveOf>>) =>
  (errorOf(res).details as { path: string; reason?: string }[]).map((d) => [d.path, d.reason]);
const hallState = () => screenState(w.world.app, hall.token, '?live=true');
const speaking = async () =>
  (await voice(w)).settings.screens.map((s) => [s.name, s.speaks] as const);
const show = () => ({ showBy: 'doctor', memberIds: [doctor.membershipId] });

beforeAll(async () => {
  w = await dayWorld(2026_12_24_31);
  doctor = await w.doctor();
  const room = (name: string) =>
    createRoom(w.world.app, w.owner, { branchId: w.clinic.branchId, name });
  ({ id: one, updatedAt: oneAt } = await room('الغرفة 1'));
  two = (await room('الغرفة رقم ٢')).id;
}, 180_000);

afterAll(async () => {
  await w.world.app.app.close();
});

describe('before the first save', () => {
  it('is off, once, at 70%, the window speaking while no screen is paired', async () => {
    const { settings, phrases, pack, now } = await voice(w);
    expect(settings).toMatchObject({
      ...{ enabled: false, times: 1, volume: 70, periods: [], updatedAt: null, allowed: ['save'] },
      screens: [{ screenId: null, name: null, speaks: true, correction: 0 }],
    });
    expect(settings.screens[0]?.sound.state).toBe('off');
    expect(phrases).toHaveLength(64);
    expect(pack).toBeNull();
    expect(now).toEqual({ volume: 70, source: 'general', until: null });
    // Offered by the name, never set.
    expect(settings.rooms.map((r) => [r.roomId, r.phraseKey, r.suggestedKey])).toEqual([
      [one, null, suggestedPhrase('الغرفة 1')],
      [two, null, suggestedPhrase('الغرفة 2')],
    ]);
    expect(suggestedPhrase('الغرفة 2')).not.toBeNull();
  });

  it('is read, not saved, in a support session', async () => {
    const { tab } = await supportTabOn(w.world, w.clinic);
    const read = await voiceOf(w, tab);
    expect(read.statusCode).toBe(200);
    expect(read.json<{ settings: { allowed: string[] } }>().settings.allowed).toEqual([]);
    expect((await saveOf(w, {}, tab)).statusCode).toBe(403);
  });

  it('cannot be switched on, tested or muted without a pack', async () => {
    hall = await pairedScreen(w, 'شاشة الصالة', show());
    await hallState();
    expect(refusal(await saveOf(w, { enabled: true }))).toEqual([409, 'no_pack']);
    const res = await testSound(hall.screen.id);
    expect(refusal(res)).toEqual([409, 'no_pack']);
    expect(refusal(await muteOf(w, { minutes: 15 }))).toEqual([409, 'voice_off']);
    expect((await boardVoice(w)).enabled).toBe(false);
    expect((await hallState()).voice).toBeNull();
  });
});

const testSound = (id: string, cookie = w.desk.cookie) =>
  w.world.app.app.inject({
    method: 'POST',
    url: `/queue/screens/${id}/test`,
    headers: { cookie, 'content-type': 'application/json' },
    payload: { sound: true },
  });

describe('the document', () => {
  it('is saved whole, reaches the screens, and is audited without a name', async () => {
    await seedPack('2026.1');
    expect(refusal(await testSound(hall.screen.id))).toEqual([409, 'voice_off']);
    const key = suggestedPhrase('الغرفة 1');
    const before = (await screenSignals(w.clinic.clinicId)).length;
    const { settings, pack } = await saved(w, {
      ...{ enabled: true, times: 2, volume: 60 },
      periods: [{ from: '22:00', to: '06:00', volume: null }],
      rooms: [
        { roomId: one, phraseKey: key },
        { roomId: two, phraseKey: null },
      ],
      screens: [{ screenId: hall.screen.id, speaks: true, correction: 50 }],
    });
    expect(pack).toEqual({ version: '2026.1' });
    expect(settings).toMatchObject({ enabled: true, times: 2, volume: 60 });
    expect(settings.rooms[0]).toMatchObject({ phraseKey: key, renamedFrom: null, sharedWith: [] });
    expect((await hallState()).voice).toEqual({
      ...{ packVersion: '2026.1', speaks: true, times: 2, volume: 100, mutedUntil: null },
      periods: [{ from: '22:00', to: '06:00', volume: null }],
    });
    const sent = (await screenSignals(w.clinic.clinicId)).slice(before).map((s) => s.payload);
    expect(sent).toEqual([
      { kind: 'voice', version: new Date(settings.updatedAt ?? '').getTime() },
    ]);
    expect((await outboxOf(w.clinic.clinicId)).at(-1)).toMatchObject({
      channel: staffChannel(w.clinic.clinicId, w.clinic.branchId),
      payload: { kind: 'screens' },
    });
    const audit = (await queueAudit(w.clinic.clinicId)).at(-1);
    expect(audit).toMatchObject({
      event: 'queue.voice_settings_changed',
      data: {
        ...{ enabled: true, times: 2, volume: 60 },
        periods: ['22:00-06:00 silent'],
        // What changed alone: the other room had no phrase before.
        ...{ rooms: 1, screens: 1 },
        changed: [`${hall.screen.id} speaks 50`, `${one} ${key ?? ''}`],
      },
    });
    expect(JSON.stringify(audit?.data)).not.toContain('غرفة');
  });

  it('refuses a save decided on an older one, with the document now', async () => {
    const { settings } = await voice(w);
    const stale = { expectedUpdatedAt: null, volume: 10 };
    const res = await saveOf(w, stale);
    expect(refusal(res)).toEqual([409, 'stale']);
    const error = ErrorBody.parse(errorOf(res));
    expect(error.voice).toEqual(settings);
    expect(error.stale?.updatedAt).toBe(settings.updatedAt);
    // Two decided on the same document: one wins.
    const both = await Promise.all([
      saveOf(w, { expectedUpdatedAt: settings.updatedAt, volume: 50 }),
      saveOf(w, { expectedUpdatedAt: settings.updatedAt, volume: 60 }),
    ]);
    expect(both.map((r) => r.statusCode).sort()).toEqual([200, 409]);
    // Nothing left out of the save was lost.
    expect((await voice(w)).settings.rooms[0]?.phraseKey).toBe(suggestedPhrase('الغرفة 1'));
  });

  it('names what does not fit at its field, and saves nothing of it', async () => {
    const { settings } = await voice(w);
    const stranger = '7d1b7f0e-3f0a-4c53-9f58-0c5b7f0e1a01';
    const period = (from: string, to: string) => ({ from, to, volume: 20 });
    const res = await saveOf(w, {
      periods: [period('08:00', '10:00'), period('09:00', '11:00'), period('12:00', '12:00')],
      rooms: [
        { roomId: stranger, phraseKey: null },
        { roomId: one, phraseKey: 'd.room.none' },
      ],
      screens: [{ screenId: stranger, speaks: true, correction: 0 }],
    });
    expect(refusal(res)).toEqual([400, 'validation_failed']);
    expect(reasons(res)).toEqual([
      ['body.periods.0', 'periods_overlap'],
      ['body.periods.1', 'periods_overlap'],
      ['body.periods.2', 'period_empty'],
      ['body.rooms.0.roomId', 'unknown_room'],
      ['body.rooms.1.phraseKey', 'unknown_phrase'],
      ['body.screens.0.screenId', 'unknown_screen'],
    ]);
    const five = ['01', '03', '05', '07', '09'].map((h) => period(`${h}:00`, `${h}:30`));
    expect(reasons(await saveOf(w, { periods: five }))).toEqual([
      ['body.periods.4', 'too_many_periods'],
    ]);
    expect((await voice(w)).settings).toEqual(settings);
  });

  it('asks for a second look at a renamed room and at a phrase two rooms share', async () => {
    const key = suggestedPhrase('الغرفة 1');
    await saved(w, { rooms: [{ roomId: two, phraseKey: key }] });
    const change = { name: 'الغرفة 3', expectedUpdatedAt: oneAt };
    ok(await patch(w.world.app, `/scheduling/rooms/${one}`, change, w.owner));
    const [first, second] = (await voice(w)).settings.rooms;
    expect(first).toMatchObject({
      ...{ name: 'الغرفة 3', phraseKey: key, renamedFrom: 'الغرفة 1' },
      ...{ suggestedKey: suggestedPhrase('الغرفة 3'), sharedWith: [{ roomId: two }] },
    });
    expect(second).toMatchObject({ renamedFrom: null, sharedWith: [{ roomId: one }] });
    // Looked at and kept: no longer to be checked.
    const { settings } = await saved(w, {
      rooms: [
        { roomId: one, phraseKey: key },
        { roomId: two, phraseKey: null },
      ],
    });
    expect(settings.rooms[0]).toMatchObject({ renamedFrom: null, sharedWith: [] });
  });
});

describe('who speaks (criterion 26)', () => {
  it('is the first screen paired; a later one shows, and a new TV keeps what it had', async () => {
    w.clock.advanceBy(1_000);
    const second = await pairedScreen(w, 'شاشة الممر', show());
    expect(await speaking()).toEqual([
      ['شاشة الصالة', true],
      ['شاشة الممر', false],
      [null, false],
    ]);
    expect((await screenState(w.world.app, second.token)).voice?.speaks).toBe(false);
    const listed = await screens(w);
    expect(listed.map((s) => s.sound.state)).toEqual(['unknown', 'show_only']);

    await reported(w, hall.token);
    expect((await screens(w))[0]?.sound).toMatchObject({ state: 'on', packVersion: '2026.1' });
    const tv = await tvCode(w.world.app);
    ok(await pairOf(w, hall.screen.id, tv.code));
    const state = await polled(w.world.app, tv.pollToken);
    hall = { ...hall, token: state.status === 'paired' ? (state.deviceToken ?? '') : '' };
    // The new TV has said nothing yet.
    expect((await screens(w))[0]?.sound.state).toBe('unknown');
    expect((await speaking())[0]).toEqual(['شاشة الصالة', true]);
    expect((await revokeOf(w, second.screen.id)).statusCode).toBe(204);
    expect((await voice(w)).settings.screens).toHaveLength(2);
  });

  it('stays worked out for the window when the page sends back what it read', async () => {
    const sendBack = async () => {
      const { screens: read } = (await voice(w)).settings;
      const same = read.map(({ screenId, speaks, correction }) => ({
        ...{ screenId, speaks, correction },
      }));
      await saved(w, { screens: same });
    };
    await sendBack();
    // The branch's only screen goes: its window speaks, and stops once a screen is paired.
    expect((await revokeOf(w, hall.screen.id)).statusCode).toBe(204);
    expect(await speaking()).toEqual([[null, true]]);
    await sendBack();
    hall = await pairedScreen(w, 'شاشة الصالة', show());
    expect(await speaking()).toEqual([
      ['شاشة الصالة', true],
      [null, false],
    ]);
  });

  it('knows nothing of a window that was closed', async () => {
    const only = { screenId: null, speaks: true, correction: 0 };
    await saved(w, { screens: [only] });
    expect((await windowOf(w)).statusCode).toBe(202);
    expect((await boardVoice(w)).windowSound.state).toBe('on');
    w.clock.advanceBy(91_000);
    expect((await boardVoice(w)).windowSound.state).toBe('unknown');
    await saved(w, { screens: [{ ...only, speaks: false }] });
  });
});

describe('the mute (criterion 28)', () => {
  it('ends by itself, says who and until when, and leaves the document alone', async () => {
    await hallState();
    const { settings } = await voice(w);
    const now = w.clock.now().getTime();
    const mute = await muted(w, { minutes: 15 });
    expect(Date.parse(mute.mutedUntil ?? '')).toBe(now + 15 * 60_000);
    expect(mute.mutedByName).not.toBeNull();
    expect(await boardVoice(w)).toMatchObject({ enabled: true, ...mute });
    expect((await hallState()).voice?.mutedUntil).toBe(mute.mutedUntil);
    expect((await voice(w)).now).toEqual({ volume: null, source: 'mute', until: mute.mutedUntil });
    expect((await voice(w)).settings.updatedAt).toBe(settings.updatedAt);
    expect(refusal(await testSound(hall.screen.id))).toEqual([409, 'muted']);

    w.clock.advanceBy(15 * 60_000 - 1_000);
    expect((await boardVoice(w)).mutedUntil).toBe(mute.mutedUntil);
    w.clock.advanceBy(1_000);
    expect(await boardVoice(w)).toMatchObject({ mutedUntil: null, mutedByName: null });
    await hallState();
    expect((await testSound(hall.screen.id)).statusCode).toBe(202);
    expect((await screenSignals(w.clinic.clinicId)).at(-1)?.payload).toEqual({
      kind: 'test',
      sound: true,
    });
    expect((await testOf(w, hall.screen.id)).statusCode).toBe(202);
    expect((await screenSignals(w.clinic.clinicId)).at(-1)?.payload).toEqual({ kind: 'test' });
  });

  it('lasts the rest of the branch’s day, or is taken off', async () => {
    const midnight = await muted(w, { restOfDay: true });
    expect(midnight.mutedUntil).toBe(at(NEXT_DAY, '00:00'));
    expect(Date.parse(midnight.mutedUntil ?? '')).toBeGreaterThan(Date.parse(at(DAY, '23:59')));
    expect(await muted(w, { off: true })).toEqual({ mutedUntil: null, mutedByName: null });
    expect((await boardVoice(w)).mutedUntil).toBeNull();
    const events = (await queueAudit(w.clinic.clinicId)).map((a) => a.event).slice(-3);
    expect(events).toEqual(['queue.voice_muted', 'queue.voice_muted', 'queue.voice_unmuted']);
    // Exactly one of the three.
    for (const body of [{}, { minutes: 20 }, { minutes: 15, off: true }]) {
      expect((await muteOf(w, body)).statusCode).toBe(400);
    }
  });
});

describe('who may', () => {
  it('sets up, mutes and reports only in a branch of theirs, by their role', async () => {
    const accountant = await w.member('accountant');
    // A doctor held to their own queue does not touch every doctor's calls.
    expect(refusal(await muteOf(w, { off: true }, doctor.cookie))).toEqual([403, 'forbidden']);
    const theirWindow = await windowOf(w, [], undefined, doctor.cookie);
    expect(refusal(theirWindow)).toEqual([403, 'forbidden']);
    const stranger = await w.world.clinic();
    expect((await voiceOf(w, w.desk.cookie)).statusCode).toBe(403);
    expect((await saveOf(w, {}, w.desk.cookie)).statusCode).toBe(403);
    expect((await muteOf(w, { off: true }, accountant.cookie)).statusCode).toBe(403);
    expect((await windowOf(w, [], undefined, accountant.cookie)).statusCode).toBe(403);
    expect((await voiceOf(w, w.owner, stranger.branchId)).statusCode).toBe(404);
    const theirs = { branchId: stranger.branchId };
    expect((await saveOf(w, theirs)).statusCode).toBe(404);
    expect((await muteOf(w, { off: true, ...theirs })).statusCode).toBe(404);
    const report = await windowOf(w, [], undefined, w.desk.cookie, stranger.branchId);
    expect(report.statusCode).toBe(404);
  });
});

describe('a clinic without `queue.voice` (criterion 28)', () => {
  it('has no voice anywhere, and still its log', async () => {
    await superuserDb(workerDatabaseName())
      .insert(tenantOverride)
      .values({
        ...{
          tenantId: w.clinic.clinicId,
          key: 'queue.voice',
          value: false,
          reason: 'اختبار إيقاف الميزة',
        },
        setBy: w.desk.userId,
      });
    // What the guard caches of a clinic ends by itself; the screen's read asks each time.
    w.clock.advanceBy(10 * 60_000);
    const off = [403, 'feature_unavailable'];
    expect(refusal(await voiceOf(w))).toEqual(off);
    expect(refusal(await muteOf(w, { minutes: 15 }))).toEqual(off);
    expect(refusal(await windowOf(w))).toEqual(off);
    expect((await hallState()).voice).toBeNull();
    expect(await boardVoice(w)).toMatchObject({
      enabled: false,
      window: null,
      windowSound: { state: 'off' },
    });
    expect((await logOf(w)).json()).toMatchObject({ voiceEnabled: false });
  });
});
