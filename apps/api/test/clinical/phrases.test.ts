// Spec A-07 criteria 6, 41, 60 (slice A-07-06): a doctor's own phrases follow them to every clinic
// and nobody else reads or changes them; fifty in a section, the same words once, in their order,
// deleted with ten seconds to undo, a use counted once per command. The platform's phrases show only
// while a reviewed version is live, and a doctor hides one for themselves alone.
import { randomUUID } from 'node:crypto';
import { PHRASES_2026_1 } from '@shifa/clinical-templates';
import { PHRASE_RULES } from '@shifa/contracts';
import { doctorPhrase, membership, roleAssignment } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type DayWorld, dayWorld, type Member, post } from '../queue/support.ts';
import { errorOf } from '../scheduling/support.ts';
import { enableList, hideList } from './diagnoses-support.ts';
import {
  addPhraseOf,
  bookOfPhrases,
  changePhraseOf,
  hideOf,
  orderOf,
  phrased,
  removePhraseOf,
  restoreOf,
  showOf,
  usedOf,
} from './extras-support.ts';

let w: DayWorld;
let doctor: Member;
let other: Member;
const db = () => superuserDb(workerDatabaseName());

beforeAll(async () => {
  w = await dayWorld(2026_12_93);
  doctor = await w.doctor();
  other = await w.doctor();
}, 180_000);

afterAll(async () => {
  await w.world.app.app.close();
});

const app = () => w.world.app;
const add = async (linkId: string, text: string, label?: string, m = doctor) =>
  phrased(await addPhraseOf(app(), m.cookie, { linkId, text, ...(label ? { label } : {}) }));
const mine = async (linkId: string, cookie = doctor.cookie) => {
  const found = (await bookOfPhrases(app(), cookie)).sections.find((s) => s.linkId === linkId);
  if (!found) throw new Error('no such section');
  return found;
};
const texts = async (linkId: string) => (await mine(linkId)).mine.map((p) => p.text);
const refusal = (res: Parameters<typeof errorOf>[0]) => [res.statusCode, errorOf(res).code];
const reasons = (res: Parameters<typeof errorOf>[0]) =>
  errorOf(res).details?.map((d) => [d.path, d.reason]);

describe('one’s own phrases (criterion 41)', () => {
  it('lists every section of the template, empty at first, then what was added in order', async () => {
    const book = await bookOfPhrases(app(), doctor.cookie);
    expect(book.listVersion).toBeNull();
    expect(book.sections.map((s) => s.linkId)).toEqual([
      'chief_complaint',
      'present_illness',
      'examination',
      'assessment',
      'plan',
      'follow_up_advice',
    ]);
    for (const s of book.sections) {
      expect(s).toMatchObject({ count: 0, limit: 50, mine: [], platform: [] });
    }
    const first = await add('plan', '  راحة في المنزل  ', 'راحة');
    expect(first).toMatchObject({
      linkId: 'plan',
      label: 'راحة',
      text: 'راحة في المنزل',
      useCount: 0,
      lastUsedAt: null,
      version: 1,
    });
    const second = await add('plan', 'سوائل دافئة');
    expect(await mine('plan')).toMatchObject({ count: 2, mine: [first, second] });
    const unknown = await addPhraseOf(app(), doctor.cookie, { linkId: 'home_care', text: 'نص' });
    expect(reasons(unknown)).toEqual([['body.linkId', 'unknown_link_id']]);
  });

  it('refuses the same words twice in a section, however spelled', async () => {
    const twice = await addPhraseOf(app(), doctor.cookie, {
      linkId: 'plan',
      text: 'راحه  فى المنزل',
    });
    expect(refusal(twice)).toEqual([409, 'duplicate_phrase']);
    await add('assessment', 'راحة في المنزل');
  });

  it('changes over the version read, moving to another section’s end', async () => {
    const phrase = await add('examination', 'الحلق سليم');
    const change = (body: Record<string, unknown>, m = doctor) =>
      changePhraseOf(app(), m.cookie, phrase.id, body);
    const changed = phrased(await change({ expectVersion: 1, label: 'حلق', text: 'الحلق طبيعي' }));
    expect(changed).toMatchObject({ label: 'حلق', text: 'الحلق طبيعي', version: 2 });
    expect(refusal(await change({ expectVersion: 1, text: 'غيره' }))).toEqual([409, 'stale']);
    expect(refusal(await change({ expectVersion: 2, text: 'غيره' }, other))).toEqual([
      404,
      'not_found',
    ]);
    const moved = phrased(await change({ expectVersion: 2, linkId: 'plan', label: null }));
    expect(moved).toMatchObject({ linkId: 'plan', label: null, version: 3 });
    expect((await texts('plan')).at(-1)).toBe('الحلق طبيعي');
    expect(await texts('examination')).toEqual([]);
    const clash = await change({ expectVersion: 3, linkId: 'assessment', text: 'راحة في المنزل' });
    expect(refusal(clash)).toEqual([409, 'duplicate_phrase']);
  });

  it('keeps the doctor’s order, of exactly the section’s phrases', async () => {
    const { mine: before } = await mine('plan');
    const ids = before.map((p) => p.id).reverse();
    expect((await orderOf(app(), doctor.cookie, 'plan', ids)).statusCode).toBe(204);
    expect((await mine('plan')).mine.map((p) => p.id)).toEqual(ids);
    const strange = (await mine('assessment')).mine[0]?.id ?? '';
    for (const sent of [ids.slice(1), [...ids, strange], [...ids.slice(1), ids[1] ?? '']]) {
      const res = await orderOf(app(), doctor.cookie, 'plan', sent);
      expect(reasons(res)).toEqual([['body.ids', 'ids_mismatch']]);
    }
  });

  it('deletes with ten seconds to undo, back in its place', async () => {
    const before = (await mine('plan')).mine;
    const gone = before[1]?.id ?? '';
    const words = { linkId: 'plan', text: before[1]?.text ?? '' };
    const remove = (id: string, m = doctor) => removePhraseOf(app(), m.cookie, id);
    const restore = (id: string, m = doctor) => restoreOf(app(), m.cookie, id);
    expect((await remove(gone, other)).statusCode).toBe(404);
    expect((await remove(gone)).statusCode).toBe(204);
    expect((await remove(gone)).statusCode).toBe(404);
    expect(await texts('plan')).toHaveLength(before.length - 1);
    w.clock.advanceBy(9_000);
    expect(refusal(await restore(gone, other))).toEqual([410, 'gone']);
    expect(phrased(await restore(gone))).toEqual(before[1]);
    expect((await mine('plan')).mine).toEqual(before);
    // Its words taken meanwhile.
    await remove(gone);
    const taker = phrased(await addPhraseOf(app(), doctor.cookie, words));
    expect(refusal(await restore(gone))).toEqual([409, 'duplicate_phrase']);
    await remove(taker.id);
    w.clock.advanceBy(11_000);
    expect(refusal(await restore(gone))).toEqual([410, 'gone']);
    // For good with the person's next write.
    await add('plan', words.text);
    const rows = await db().select().from(doctorPhrase).where(eq(doctorPhrase.id, gone));
    expect(rows).toEqual([]);
  });

  it('counts a use once per command', async () => {
    const phrase = (await mine('plan')).mine[0];
    const id = phrase?.id ?? '';
    const commandId = randomUUID();
    const use = async () => (await usedOf(app(), doctor.cookie, id, commandId)).statusCode;
    expect([await use(), await use()]).toEqual([204, 204]);
    expect((await usedOf(app(), doctor.cookie, id)).statusCode).toBe(204);
    expect((await mine('plan')).mine[0]).toMatchObject({
      useCount: 2,
      lastUsedAt: w.clock.now().toISOString(),
      version: phrase?.version,
    });
    const otherOne = (await mine('assessment')).mine[0]?.id ?? '';
    expect(refusal(await usedOf(app(), doctor.cookie, otherOne, commandId))).toEqual([
      409,
      'command_id_taken',
    ]);
    expect((await usedOf(app(), other.cookie, id)).statusCode).toBe(404);
  });

  it('holds fifty in a section, also when two are added at once', async () => {
    const at = new Date();
    await db()
      .insert(doctorPhrase)
      .values(
        Array.from({ length: PHRASE_RULES.sectionMax - 1 }, (_, i) => ({
          userId: doctor.userId,
          linkId: 'follow_up_advice',
          text: `نصيحة رقم ${String(i)}`,
          position: i,
          createdAt: at,
          updatedAt: at,
        })),
      );
    const both = await Promise.all(
      ['راجع عند الحرارة', 'راجع عند الألم'].map((text) =>
        addPhraseOf(app(), doctor.cookie, { linkId: 'follow_up_advice', text }),
      ),
    );
    expect(both.map((r) => r.statusCode).sort()).toEqual([200, 409]);
    expect((await mine('follow_up_advice')).count).toBe(50);
    const phrase = (await mine('assessment')).mine[0];
    const moved = await changePhraseOf(app(), doctor.cookie, phrase?.id ?? '', {
      expectVersion: phrase?.version,
      linkId: 'follow_up_advice',
    });
    expect(refusal(moved)).toEqual([409, 'phrase_limit']);
  });

  it('are the person’s in every clinic, and nobody else’s', async () => {
    const before = await bookOfPhrases(app(), doctor.cookie);
    const otherBook = await bookOfPhrases(app(), other.cookie);
    expect(otherBook.sections.every((s) => s.count === 0)).toBe(true);
    const second = await w.world.clinic();
    const [own] = await db()
      .select()
      .from(membership)
      .where(eq(membership.id, doctor.membershipId));
    const id = randomUUID();
    await db()
      .insert(membership)
      .values({
        id,
        tenantId: second.clinicId,
        userId: doctor.userId,
        phoneE164: own?.phoneE164 ?? '',
        displayName: 'طبيب تجريبي',
        status: 'active',
      });
    await db()
      .insert(roleAssignment)
      .values({ tenantId: second.clinicId, membershipId: id, role: 'doctor', branchId: null });
    const switchTo = (tenantId: string) => post(app(), '/me/switch', { tenantId }, doctor.cookie);
    expect((await switchTo(second.clinicId)).statusCode).toBe(200);
    expect(await bookOfPhrases(app(), doctor.cookie)).toEqual(before);
    await add('examination', 'لا ضخامة عقد');
    expect((await switchTo(w.clinic.clinicId)).statusCode).toBe(200);
    expect(await texts('examination')).toEqual(['لا ضخامة عقد']);
  });
});

describe('the platform’s phrases (criteria 6, 60)', () => {
  it('show while a version is live, hidden by each doctor for themselves', async () => {
    const plan = PHRASES_2026_1.items.filter((p) => p.linkId === 'plan');
    const id = plan[0]?.id ?? '';
    // Known before any is live, so a device kept offline can still hide one.
    expect((await hideOf(app(), doctor.cookie, id)).statusCode).toBe(204);
    expect((await mine('plan')).platform).toEqual([]);
    await enableList('phrases', '2026.1');
    expect((await bookOfPhrases(app(), doctor.cookie)).listVersion).toBe('2026.1');
    const shown = (hidden: boolean) =>
      plan.map((p) => ({ id: p.id, text: p.text, hidden: hidden && p.id === id }));
    expect((await hideOf(app(), doctor.cookie, id)).statusCode).toBe(204);
    expect((await mine('plan')).platform).toEqual(shown(true));
    expect((await mine('plan', other.cookie)).platform).toEqual(shown(false));
    const show = async () => (await showOf(app(), doctor.cookie, id)).statusCode;
    expect([await show(), await show()]).toEqual([204, 204]);
    expect((await mine('plan')).platform).toEqual(shown(false));
    expect((await hideOf(app(), doctor.cookie, 'plan:none')).statusCode).toBe(404);
    await hideList('phrases', '2026.1');
    expect((await mine('plan')).platform).toEqual([]);
  });
});
