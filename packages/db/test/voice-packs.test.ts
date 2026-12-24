// A-10-02 at the database (spec A-10 criteria 8–11, 35, 43): the super admin writes each row in its
// action and as themselves; a checked version, its clips, sounds, marks and releases never change,
// for the owner either; a clinic's path reads only what was released; the screens' signal reaches
// every paired screen through a role that can do nothing else.
import { createHash } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  type PlatformEvent,
  type PlatformTx,
  playableClips,
  playableSound,
  voiceClipAudio,
  voiceClipMark,
  voicePack,
  voicePackClip,
  voicePackRelease,
  voicePackUpload,
} from '../src/index.ts';
import { VOICE_FUNCTIONS } from '../src/schema/classification-voice.ts';
import {
  createTestTenants,
  fixtureId,
  ownerDb,
  superuserDb,
  testDb,
  testPlatformDb,
  withoutTenant,
  workerDatabaseName,
} from '../test-harness/index.ts';

const A = fixtureId('voice packs clinic A');
const B = fixtureId('voice packs clinic B');
const ADMIN = fixtureId('voice packs admin');
const OTHER = fixtureId('voice packs other admin');
const sound = (n: number) => Buffer.from(`sound ${String(n)}`);
const hash = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex');

async function refused(fn: () => Promise<unknown>): Promise<string | undefined> {
  try {
    await fn();
  } catch (err) {
    const e = err as { code?: string; cause?: { code?: string } };
    return e.code ?? e.cause?.code;
  }
  return undefined;
}

const act = <T>(event: PlatformEvent, fn: (tx: PlatformTx) => Promise<T>, actorId = ADMIN) =>
  testPlatformDb().withPlatformAdmin({ actorId, event }, fn);
const root = () => superuserDb(workerDatabaseName());

/** A version of two clips, chime and look, checked unless `check` says otherwise. */
async function pack(version: string, { check = true, sounds = [1, 2], by = ADMIN } = {}) {
  const id = fixtureId(`voice pack ${version}`);
  await act('voice_pack.uploaded', async (tx) => {
    await tx.insert(voicePack).values({
      ...{ id, version, state: 'checking', engine: 'tones 1', weights: 'none', clipCount: 2 },
      ...{ bytes: 14, checks: [], uploadedBy: by, uploadedByName: 'مشرف تجريبي' },
      uploadedAt: new Date(),
    });
    for (const n of sounds) {
      const bytes = sound(n);
      await tx
        .insert(voiceClipAudio)
        .values({ sha256: hash(bytes), bytes })
        .onConflictDoNothing();
    }
    await tx.insert(voicePackClip).values(
      ['chime', 'look'].map((key, i) => ({
        ...{ packId: id, key, ms: 700 },
        sha256: hash(sound(sounds[i] ?? 0)),
      })),
    );
  });
  if (check) await checked(id);
  return id;
}

const checked = (id: string, event: PlatformEvent = 'voice_pack.checked') =>
  act(event, (tx) =>
    tx.execute(sql`update voice_pack set state = 'checked', checked_at = now() where id = ${id}`),
  );

const mark = (
  packId: string,
  key: string,
  n: number,
  verdict: 'right' | 'wrong' = 'right',
  { event = 'voice_pack.clip_marked', by = ADMIN }: { event?: PlatformEvent; by?: string } = {},
) =>
  act(event, (tx) =>
    tx.insert(voiceClipMark).values({
      ...{ packId, clipKey: key, sha256: hash(sound(n)), verdict },
      ...{ reviewer: 'مستمع تجريبي', markedBy: by, at: new Date() },
      seq: sql`(select coalesce(max(m.seq), 0) + 1 from voice_clip_mark m
                 where m.clip_key = ${key} and m.sha256 = ${hash(sound(n))})`,
    }),
  );

const EVENT = { publish: 'voice_pack.published', restore: 'voice_pack.restored' } as const;
const release = (
  packId: string,
  action: 'publish' | 'restore' = 'publish',
  { event = EVENT[action], by = ADMIN } = {},
) =>
  act(event, (tx) =>
    tx.insert(voicePackRelease).values({
      ...{ packId, action, releasedBy: by, releasedByName: 'مشرف تجريبي', at: new Date() },
      seq: sql`(select coalesce(max(r.seq), 0) + 1 from voice_pack_release r)`,
    }),
  );

beforeEach(async () => {
  await createTestTenants(A, B);
});

describe('the super admin’s writes', () => {
  it('send an archive as its own sender only, in the upload actions', async () => {
    const id = fixtureId('voice pack upload');
    const start = (event: PlatformEvent, createdBy = ADMIN) =>
      act(event, (tx) =>
        tx.insert(voicePackUpload).values({
          ...{ id, size: 4, sha256: hash(sound(1)), createdBy },
          expiresAt: new Date(Date.now() + 3_600_000),
        }),
      );
    const add = (actorId: string) =>
      act(
        'voice_pack.upload_continued',
        (tx) => tx.execute(sql`update voice_pack_upload set content = content || '\\x0102'::bytea`),
        actorId,
      );
    expect(await refused(() => start('voice_pack.listed'))).toBe('42501');
    expect(await refused(() => start('voice_pack.upload_started', OTHER))).toBe('42501');
    await start('voice_pack.upload_started');
    expect((await add(OTHER)).rowCount).toBe(0);
    expect((await add(ADMIN)).rowCount).toBe(1);
    await add(ADMIN);
    // Never more than it said.
    expect(await refused(() => add(ADMIN))).toBe('23514');
    const end = (actorId: string) =>
      act('voice_pack.uploaded', (tx) => tx.delete(voicePackUpload), actorId);
    expect((await end(OTHER)).rowCount).toBe(0);
    expect((await end(ADMIN)).rowCount).toBe(1);
  });

  it('add a version unchecked, once, and record its check once', async () => {
    const id = await pack('2026.1', { check: false });
    expect(await refused(() => pack('2026.1'))).toBeDefined();
    expect(await refused(() => pack('2026.2', { by: OTHER }))).toBe('42501');
    expect((await checked(id, 'voice_pack.published')).rowCount).toBe(0);
    expect((await checked(id)).rowCount).toBe(1);
    expect((await checked(id)).rowCount).toBe(0);
  });

  it('refuse a sound under another’s hash', async () => {
    const forged = () =>
      act('voice_pack.uploaded', (tx) =>
        tx.insert(voiceClipAudio).values({ sha256: hash(sound(1)), bytes: sound(2) }),
      );
    expect(await refused(forged)).toBe('23514');
  });

  it('mark a sound of a checked version, as themselves', async () => {
    const waiting = await pack('2026.1', { check: false });
    expect(await refused(() => mark(waiting, 'look', 2))).toBe('42501');
    await checked(waiting);
    expect(await refused(() => mark(waiting, 'look', 1))).toBe('23503');
    expect(await refused(() => mark(waiting, 'look', 2, 'right', { by: OTHER }))).toBe('42501');
    expect(
      await refused(() => mark(waiting, 'look', 2, 'right', { event: 'voice_pack.viewed' })),
    ).toBe('42501');
    await mark(waiting, 'look', 2);
  });

  it('publish a checked version once, and return only to one published before', async () => {
    const id = await pack('2026.1', { check: false });
    expect(await refused(() => release(id))).toBe('42501');
    await checked(id);
    expect(await refused(() => release(id, 'restore'))).toBe('42501');
    expect(await refused(() => release(id, 'publish', { event: 'voice_pack.restored' }))).toBe(
      '42501',
    );
    expect(await refused(() => release(id, 'publish', { by: OTHER }))).toBe('42501');
    await release(id);
    expect(await refused(() => release(id))).toBe('23505');
    await release(id, 'restore');
  });
});

describe('a checked version', () => {
  it.each([
    ['the version', sql`update voice_pack set version = '2026.9'`],
    ['its state', sql`update voice_pack set state = 'failed'`],
    ['the version’s row', sql`delete from voice_pack`],
    ['a clip', sql`update voice_pack_clip set ms = 1`],
    ['a clip’s row', sql`delete from voice_pack_clip`],
    ['a sound', sql`update voice_clip_audio set bytes = 'x', sha256 = encode(sha256('x'), 'hex')`],
    ['a verdict', sql`update voice_clip_mark set verdict = 'wrong'`],
    ['a verdict’s row', sql`delete from voice_clip_mark`],
    ['a release', sql`delete from voice_pack_release`],
  ])('keeps %s, whoever asks', async (_name, change) => {
    const id = await pack('2026.1');
    await mark(id, 'look', 2);
    await release(id);
    expect(await refused(() => root().execute(change))).toBe('42501');
    // No privilege, or no row its policy lets it see.
    let changed: number | null = 0;
    const asked = await refused(() =>
      act('voice_pack.checked', async (tx) => {
        changed = (await tx.execute(change)).rowCount;
      }),
    );
    expect(asked === '42501' || changed === 0).toBe(true);
  });
});

describe('what a screen may play', () => {
  it('is the newest release’s clips whose last mark is right', async () => {
    expect(await playableClips(testDb())).toBeNull();
    const first = await pack('2026.1');
    await mark(first, 'chime', 1);
    await mark(first, 'look', 2);
    // Checked and heard, not yet published: nothing of it is out.
    expect(await playableClips(testDb())).toBeNull();
    expect(await playableSound(testDb(), hash(sound(2)))).toBeNull();
    await release(first);
    expect(await playableClips(testDb())).toEqual({
      version: '2026.1',
      clips: [
        { key: 'chime', sha256: hash(sound(1)), ms: 700 },
        { key: 'look', sha256: hash(sound(2)), ms: 700 },
      ],
    });
    expect(await playableSound(testDb(), hash(sound(2)))).toEqual(sound(2));

    // The next version keeps the chime's mark, by its sound; the new «look» waits for its own.
    const second = await pack('2026.2', { sounds: [1, 3] });
    await release(second);
    const keys = async () => (await playableClips(testDb()))?.clips.map((c) => c.key);
    expect(await keys()).toEqual(['chime']);
    expect(await playableSound(testDb(), hash(sound(3)))).toBeNull();
    expect(await playableSound(testDb(), hash(sound(2)))).toBeNull();

    await mark(second, 'chime', 1, 'wrong');
    expect(await keys()).toEqual([]);
    await release(first, 'restore');
    // Stopped in every version that says it.
    expect(await keys()).toEqual(['look']);
    expect(await playableSound(testDb(), 'x')).toBeNull();
  });

  it('is all a clinic’s path reads: never an unreleased version, a listener or a super admin', async () => {
    const id = await pack('2026.1');
    await mark(id, 'look', 2);
    const read = (query: ReturnType<typeof sql>) =>
      withoutTenant(testDb(), (tx) => tx.execute(query));
    expect((await read(sql`select id from voice_pack`)).rows).toEqual([]);
    expect((await read(sql`select key from voice_pack_clip`)).rows).toEqual([]);
    expect((await read(sql`select sha256 from voice_clip_audio`)).rows).toEqual([]);
    for (const column of ['reviewer', 'marked_by', 'at', 'pack_id']) {
      const query = sql`select ${sql.raw(column)} from voice_clip_mark`;
      expect(await refused(() => read(query)), column).toBe('42501');
    }
    for (const query of [
      sql`select uploaded_by_name from voice_pack`,
      sql`select released_by from voice_pack_release`,
      sql`select id from voice_pack_upload`,
      sql`insert into voice_pack_release (pack_id, seq, action) values (${id}, 9, 'publish')`,
      sql`delete from voice_clip_mark`,
      sql`select voice_pack_signal(1)`,
    ]) {
      expect(await refused(() => read(query))).toBe('42501');
    }
  });
});

describe('voice_pack_signal()', () => {
  const screen = (tenantId: string, name: string, change: object = {}) => ({
    ...{ tenantId, id: fixtureId(`voice ${name}`), name, pairedAt: 'now()', seen: '1 hour' },
    ...{ revoked: false },
    ...change,
  });

  async function screens() {
    for (const s of [
      screen(A, 'A on'),
      screen(A, 'A unpaired', { pairedAt: 'null' }),
      screen(A, 'A old', { seen: '2 days' }),
      screen(B, 'B on'),
      screen(B, 'B revoked', { revoked: true }),
    ]) {
      const branch = fixtureId(`voice branch ${s.tenantId}`);
      await root().execute(sql`insert into organization (tenant_id, name) values
        (${s.tenantId}, 'جهة تجريبية') on conflict do nothing`);
      await root().execute(sql`insert into branch (tenant_id, id, name) values
        (${s.tenantId}, ${branch}, 'فرع تجريبي') on conflict do nothing`);
      await root().execute(sql`insert into queue_screen
          (tenant_id, id, branch_id, name, show_by, room_ids, token_hash, device_kind, paired_at,
           last_seen_at, revoked_at, created_by)
        select ${s.tenantId}, ${s.id}, ${branch}, ${s.name}, 'room', array[${branch}::uuid],
               case when p.at is null then null else ${hash(Buffer.from(s.name))} end,
               case when p.at is null then null else 'browser' end, p.at,
               now() - ${s.seen}::interval, case when ${s.revoked} then now() end, ${ADMIN}
          from (select ${sql.raw(s.pairedAt)}::timestamptz as at) p`);
    }
  }

  it('tells every paired screen of every clinic, in the release actions only', async () => {
    await screens();
    const tell = (event: PlatformEvent) =>
      act(event, async (tx) => {
        const { rows } = await tx.execute<{ n: number }>(sql`select voice_pack_signal(3) as n`);
        return rows[0]?.n;
      });
    expect(await tell('voice_pack.listed')).toBe(0);
    expect(await tell('voice_pack.published')).toBe(2);
    const { rows } = await root().execute(
      sql`select tenant_id, channel, payload from realtime_outbox order by channel`,
    );
    const told = [
      [A, 'A on'],
      [B, 'B on'],
    ] as const;
    expect(rows).toEqual(
      told
        .map(([tenantId, name]) => ({
          tenant_id: tenantId,
          channel: `screen:${tenantId}:${fixtureId(`voice ${name}`)}`,
          payload: { kind: 'voice', version: 3 },
        }))
        .sort((a, b) => a.channel.localeCompare(b.channel)),
    );
    // Not from inside a clinic, even with a tenant set on the path.
    const inside = await act('voice_pack.published', async (tx) => {
      await tx.execute(sql`select set_config('app.tenant_id', ${A}, true)`);
      return tx.execute<{ n: number }>(sql`select voice_pack_signal(3) as n`);
    });
    expect(inside.rows).toEqual([{ n: 0 }]);
  });

  it('counts the paired screens that hold a version, in voice pack actions only (A-10-03)', async () => {
    await screens();
    for (const [tenantId, name] of [
      [A, 'A on'],
      [A, 'A old'],
      [A, 'A unpaired'],
      [B, 'B on'],
      [B, 'B revoked'],
    ] as const)
      await root().execute(sql`insert into queue_voice_screen
          (tenant_id, branch_id, screen_id, sound, sound_at, pack_version)
        values (${tenantId}, ${fixtureId(`voice branch ${tenantId}`)}, ${fixtureId(`voice ${name}`)},
                'on', now(), ${name === 'B on' ? '2026.2' : '2026.1'})`);
    // A reception's window is not a screen.
    await root().execute(sql`insert into queue_voice_screen
        (tenant_id, branch_id, sound, sound_at, pack_version)
      values (${A}, ${fixtureId(`voice branch ${A}`)}, 'on', now(), '2026.1')`);
    const count = (event: PlatformEvent, tenantId = '') =>
      act(event, async (tx) => {
        await tx.execute(sql`select set_config('app.tenant_id', ${tenantId}, true)`);
        const { rows } = await tx.execute(
          sql`select voice_pack_screens('2026.1') as one, voice_pack_screens('2026.2') as two`,
        );
        return rows[0];
      });
    expect(await count('voice_pack.listed')).toEqual({ one: 2, two: 1 });
    expect(await count('voice_pack.listed', A)).toEqual({ one: 0, two: 0 });
    expect(await count('clinic.listed')).toEqual({ one: 0, two: 0 });
  });

  it('is owned by a role that logs in nowhere and reaches three tables by column', async () => {
    const { rows } = await ownerDb().execute(sql`
      select regexp_replace(p.oid::regprocedure::text, '^public[.]|[[:space:]]', '', 'g') as fn,
             p.prosecdef as definer, p.proconfig as config,
             array(select r.rolname::text from pg_roles r
                    where r.rolname in ('shifa_app', 'shifa_auth', 'shifa_platform')
                      and has_function_privilege(r.oid, p.oid, 'EXECUTE')) as roles,
             exists (select 1 from aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) x
                      where x.grantee = 0) as public
        from pg_proc p where p.proowner = 'shifa_voice'::regrole order by p.proname`);
    expect(rows).toEqual(
      Object.keys(VOICE_FUNCTIONS).map((fn) => ({
        fn,
        definer: true,
        config: ['search_path=pg_catalog, public'],
        roles: ['shifa_platform'],
        public: false,
      })),
    );
    const { rows: role } = await ownerDb().execute(sql`
      select r.rolcanlogin as login, r.rolbypassrls as bypass, r.rolsuper as superuser,
             has_schema_privilege(r.oid, 'public', 'CREATE') as creates,
             array(select format('%s.%s %s', c.relname, a.attname, x.privilege_type)
                     from pg_attribute a join pg_class c on c.oid = a.attrelid
                     cross join lateral aclexplode(a.attacl) x
                    where x.grantee = r.oid order by 1) as columns,
             array(select c.relname::text from pg_class c
                     cross join lateral aclexplode(c.relacl) x where x.grantee = r.oid) as tables,
             array(select m.member::regrole::text from pg_auth_members m
                    where m.roleid = r.oid or m.member = r.oid) as members
        from pg_roles r where r.rolname = 'shifa_voice'`);
    expect(role).toEqual([
      {
        ...{ login: false, bypass: false, superuser: false, creates: false },
        columns: [
          'queue_screen.id SELECT',
          'queue_screen.last_seen_at SELECT',
          'queue_screen.paired_at SELECT',
          'queue_screen.revoked_at SELECT',
          'queue_screen.tenant_id SELECT',
          'queue_voice_screen.pack_version SELECT',
          'queue_voice_screen.screen_id SELECT',
          'queue_voice_screen.tenant_id SELECT',
          'realtime_outbox.channel INSERT',
          'realtime_outbox.payload INSERT',
          'realtime_outbox.tenant_id INSERT',
        ],
        tables: [],
        members: ['shifa_owner'],
      },
    ]);
  });
});
