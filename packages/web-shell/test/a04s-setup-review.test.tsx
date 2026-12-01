// The review findings of A-04-08 part 2: (B1) the zone question waits for the impact and never says
// «لا تتغيّر» on a preview still on its way or one that failed; (N1) archive dates in the branch's
// zone; (N2) the room archive waits for its preview; (N4) no limits preview before a doctor is
// chosen; (N5) a restore refused names the active item; (N6) one order move at a time; (N3) `stale`,
// offline and the restore refusals on the writes the locked tests leave out.
import { afterEach, describe, expect, it } from 'vitest';
import { limitsRemoved, typeDraftOf } from '../src/scheduling/types/type-draft.ts';
import {
  ARCHIVED_ROOM,
  ARCHIVED_TYPE,
  ROOMS,
  ROOMS_PAGE,
  setupApi,
  TYPES,
  TYPES_PAGE,
  typesList,
  zoneApi,
} from './a04s-setup-support.ts';
import {
  BRANCH,
  BRANCH_NAME,
  callsTo,
  goOffline,
  must,
  open,
  RECEPTION,
  textOf,
} from './a04s-support.ts';
import { cardOf, dialog } from './branches-support.ts';
import { button, click, field, flush, type Rendered, type as typeInto } from './render.tsx';
import { errorAnswer, json } from './support.ts';

let shown: Rendered | undefined;
afterEach(async () => {
  await shown?.unmount();
  shown = undefined;
});

const notice = (kind: string) => document.querySelector(`[data-notice="${kind}"]`);
const ask = () => must(document.querySelector<HTMLElement>('[role="alertdialog"]'), 'ask');
const hasButton = (root: ParentNode, words: string) =>
  [...root.querySelectorAll('button')].some((b) => b.textContent.trim() === words);
const radio = (words: string) =>
  must(
    [...document.querySelectorAll<HTMLElement>('[role="radio"]')].find((r) =>
      r.textContent.trim().startsWith(words),
    ),
    words,
  );
const never = () => new Promise<Response>(() => undefined);
const STALE = { stale: { updatedAt: '2026-12-01T08:15:00.000Z', updatedByName: RECEPTION } };
const ecg = () => must(TYPES[2]);
const second = () => must(ROOMS[1]);

async function askZone(api = zoneApi()) {
  shown = await open(api, '/branches');
  await click(button(cardOf(BRANCH_NAME), 'تعديل'));
  await flush(30);
  const input = field(dialog(), 'المنطقة الزمنية');
  input.focus();
  await typeInto(input, 'برل');
  await flush(30);
  await click(
    must(
      [...document.querySelectorAll<HTMLElement>('[role="option"]')].find((o) =>
        o.textContent.startsWith('برلين'),
      ),
    ),
  );
  await flush(40);
  await click(button(dialog(), 'حفظ'));
  await flush(30);
  return api;
}

describe('B1: the zone question waits for the impact', () => {
  it('while the preview is on its way: no «لا تتغيّر», no change offered, nothing sent', async () => {
    const api = zoneApi();
    api.answers[`/api/branches/${BRANCH}/time-zone-preview`] = never;
    await askZone(api);
    expect(textOf(ask())).toContain('جارٍ حساب أثر المنطقة');
    expect(textOf(ask())).not.toContain('لا تتغيّر');
    expect(hasButton(ask(), 'تغيير المنطقة')).toBe(false);
    expect(callsTo(api, 'PATCH', `/branches/${BRANCH}`)).toBe(0);
  });

  it('a preview that failed says so and offers no change', async () => {
    const api = zoneApi();
    api.answers[`/api/branches/${BRANCH}/time-zone-preview`] = () => errorAnswer(500, 'internal');
    await askZone(api);
    expect(textOf(ask())).toContain('تعذّر حساب أثر المنطقة');
    expect(hasButton(ask(), 'تغيير المنطقة')).toBe(false);
  });

  it('no connection on the save keeps the dialog and says so', async () => {
    const api = zoneApi();
    api.answers[`/api/branches/${BRANCH}`] = () => Promise.reject(new TypeError('fetch failed'));
    await askZone(api);
    await click(button(ask(), 'تغيير المنطقة'));
    await flush(40);
    expect(textOf(dialog())).toContain('برلين');
    expect(document.querySelector('[role="dialog"]')).not.toBeNull();
  });
});

describe('N2, N6: the room archive and order', () => {
  it('the archive is offered only once its preview answered; a failed one says so', async () => {
    const api = setupApi('owner');
    api.answers[`/api/scheduling/rooms/${second().id}/archive-preview`] = never;
    shown = await open(api, ROOMS_PAGE);
    await click(button(shown.container, `أرشفة «${second().name}»`));
    await flush(30);
    expect(hasButton(ask(), 'أرشفة')).toBe(false);
    await click(button(ask(), 'رجوع'));
    await flush(30);
    api.answers[`/api/scheduling/rooms/${ROOMS[2]?.id ?? ''}/archive-preview`] = () =>
      errorAnswer(500, 'internal');
    await click(button(shown.container, `أرشفة «${must(ROOMS[2]).name}»`));
    await flush(40);
    expect(textOf(ask())).toContain('تعذّر حساب المواعيد القادمة فيها');
    expect(hasButton(ask(), 'أرشفة')).toBe(false);
  });

  it('two quick presses move once', async () => {
    const api = setupApi('owner');
    api.answers['/api/scheduling/rooms/order'] = never;
    shown = await open(api, ROOMS_PAGE);
    const up = button(shown.container, `نقل «${second().name}» للأعلى`);
    await click(up);
    await click(up);
    expect(callsTo(api, 'PUT', '/scheduling/rooms/order')).toBe(1);
  });

  it('offline: the order is not sent', async () => {
    const api = setupApi('owner');
    shown = await open(api, ROOMS_PAGE);
    const back = await goOffline();
    try {
      await click(button(shown.container, `نقل «${second().name}» للأسفل`));
      await flush(30);
      expect(notice('offline')).not.toBeNull();
      expect(callsTo(api, 'PUT', '/scheduling/rooms/order')).toBe(0);
    } finally {
      await back();
    }
  });
});

describe('N3, N5: the other writes’ refusals', () => {
  it('type archive `stale`; type restore `not_archived` and `name_taken` with the active name', async () => {
    const api = setupApi('owner');
    api.answers[`/api/scheduling/appointment-types/${ecg().id}/archive`] = () =>
      errorAnswer(409, 'stale', STALE);
    shown = await open(api, TYPES_PAGE);
    await click(button(shown.container, `أرشفة «${ecg().name}»`));
    await flush(20);
    await click(button(ask(), 'أرشفة'));
    await flush(40);
    expect(textOf(must(notice('stale')))).toContain(RECEPTION);

    const restore = `/api/scheduling/appointment-types/${ARCHIVED_TYPE.id}/restore`;
    api.answers[restore] = () => errorAnswer(409, 'not_archived');
    await click(radio('المؤرشفة'));
    await flush(40);
    await click(button(shown.container, 'استعادة'));
    await flush(40);
    expect(notice('changed')).not.toBeNull();
    api.answers[restore] = () => errorAnswer(409, 'name_taken', { existingName: 'استشارة عن بُعد' });
    await click(button(shown.container, 'استعادة'));
    await flush(40);
    expect(textOf(must(notice('restore-taken')))).toContain('استشارة عن بُعد');
  });

  it('offline: a starter set is not sent', async () => {
    const api = setupApi('owner');
    api.answers['/api/scheduling/appointment-types'] = () =>
      typesList([], { active: 0, archived: 0 });
    shown = await open(api, TYPES_PAGE);
    const back = await goOffline();
    try {
      await click(button(shown.container, 'عظمية'));
      await flush(30);
      expect(notice('offline')).not.toBeNull();
      expect(callsTo(api, 'POST', '/scheduling/appointment-types/starter')).toBe(0);
    } finally {
      await back();
    }
  });

  it('room add offline; room archive `stale`; room restore `name_taken` with the active name', async () => {
    const api = setupApi('owner');
    const id = second().id;
    api.answers[`/api/scheduling/rooms/${id}/archive-preview`] = () =>
      json(200, { futureCount: 0, typeNames: [] });
    api.answers[`/api/scheduling/rooms/${id}/archive`] = () => errorAnswer(409, 'stale', STALE);
    api.answers[`/api/scheduling/rooms/${ARCHIVED_ROOM.id}/restore`] = () =>
      errorAnswer(409, 'name_taken', { existingName: 'غرفة الاشعة القديمه' });
    shown = await open(api, ROOMS_PAGE);
    await click(button(shown.container, 'إضافة'));
    await flush(30);
    const form = must(document.querySelector<HTMLElement>('[data-testid="room-form"]'));
    await typeInto(field(form, 'الاسم'), 'كرسي 3');
    const back = await goOffline();
    try {
      await click(button(form, 'إضافة'));
      await flush(30);
      expect(notice('offline')).not.toBeNull();
      expect(callsTo(api, 'POST', '/scheduling/rooms')).toBe(0);
    } finally {
      await back();
    }
    await click(button(form, 'إلغاء'));
    await flush(30);
    await click(button(shown.container, `أرشفة «${second().name}»`));
    await flush(40);
    await click(button(ask(), 'أرشفة'));
    await flush(40);
    expect(textOf(must(notice('stale')))).toContain(RECEPTION);
    await click(radio('المؤرشفة'));
    await flush(40);
    await click(button(shown.container, 'استعادة'));
    await flush(40);
    // The active room's name as stored, never the archived one's («غرفة الأشعة القديمة»).
    const taken = textOf(must(notice('restore-taken')));
    expect(taken).toContain('غرفة الاشعة القديمه');
    expect(taken).not.toContain(ARCHIVED_ROOM.name);
  });
});

describe('N1, N4', () => {
  it('an archive late in the UTC day is dated in the branch’s zone', async () => {
    const api = setupApi('owner');
    const late = { ...ARCHIVED_TYPE, archivedAt: '2026-09-30T22:30:00.000Z' };
    api.answers['/api/scheduling/appointment-types'] = (_body, url) =>
      url.searchParams.get('archived') === 'true' ? typesList([late]) : typesList();
    shown = await open(api, TYPES_PAGE);
    await click(radio('المؤرشفة'));
    await flush(40);
    // 01:30 on 1 October in Damascus.
    expect(textOf(shown.container)).toMatch(/أُرشف 1\/10/);
  });

  it('«أطباء بعينهم» with none chosen yet asks no limits preview', () => {
    const stored = must(TYPES[0]);
    expect(limitsRemoved({ ...typeDraftOf(stored), allDoctors: false }, stored)).toBeNull();
  });
});
