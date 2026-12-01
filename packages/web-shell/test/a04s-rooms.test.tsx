// «الغرف والكراسي» (slice A-04-08 part 2; drawing `A04Rooms`; contract rows "List", "Add,
// rename", "Order", "Archive, restore"; criterion 2; gaps 33–35; improvement 35): the list per
// branch with its counts, the order by arrows, the form with its refusals, the archive with its
// preview and the bookings it sends to «مواعيد تحتاج نقلاً», the support session.
import { afterEach, describe, expect, it } from 'vitest';
import { ARCHIVED_ROOM, ROOMS, ROOMS_PAGE, setupApi } from './a04s-setup-support.ts';
import {
  BRANCH,
  BRANCH_NAME,
  callsTo,
  goOffline,
  must,
  OTHER_BRANCH,
  open,
  RECEPTION,
  textOf,
} from './a04s-support.ts';
import { click, field, flush, type Rendered, type as typeInto } from './render.tsx';
import { errorAnswer, json } from './support.ts';

let shown: Rendered | undefined;
afterEach(async () => {
  await shown?.unmount();
  shown = undefined;
});

const button = (root: ParentNode, words: string) =>
  must(
    [...root.querySelectorAll<HTMLButtonElement>('button')].find(
      (b) => b.textContent.trim() === words || b.getAttribute('aria-label') === words,
    ),
    `button ${words}`,
  );
const form = () => must(document.querySelector<HTMLElement>('[data-testid="room-form"]'), 'form');
const notice = (kind: string) => document.querySelector(`[data-notice="${kind}"]`);
const ask = () => must(document.querySelector<HTMLElement>('[role="alertdialog"]'), 'ask');
const second = () => must(ROOMS[1]);

async function chooseOption(label: string, option: string) {
  const trigger = must(
    [...document.querySelectorAll('label')].find((l) => l.textContent.trim() === label),
    label,
  );
  await click(must(document.getElementById(trigger.htmlFor), label));
  await flush(30);
  const found = [...document.querySelectorAll<HTMLElement>('[role="option"]')].find(
    (o) => o.textContent.trim() === option,
  );
  await click(must(found, option));
  await flush(40);
}

describe('the list (A04Rooms: list, otherBranch, archivedShown, none, support)', () => {
  it('by order: kind, the types that need it, today’s bookings; the branches with counts', async () => {
    const api = setupApi('owner');
    shown = await open(api, ROOMS_PAGE);
    const page = textOf(shown.container);
    expect(page).toContain('الغرف والكراسي');
    expect(page).toContain('كرسي أسنان');
    expect(page).toContain('جهاز');
    expect(page).toContain('لا نوع يشترطها');
    expect(page).toContain('إجراء صغير');
    expect(page).toContain('9 مواعيد اليوم');
    expect(page).toContain('المؤرشفة (1)');
    const titles = [...shown.container.querySelectorAll('[aria-label^="تعديل «"]')].map((b) =>
      b.getAttribute('aria-label'),
    );
    expect(titles).toEqual(ROOMS.map((r) => `تعديل «${r.name}»`));
    // The first cannot go up, the last cannot go down (RecordList's `aria-disabled`: it stays
    // focusable).
    const off = (name: string) =>
      button(shown?.container ?? document.body, name).getAttribute('aria-disabled');
    expect(off(`نقل «${must(ROOMS[0]).name}» للأعلى`)).toBe('true');
    expect(off(`نقل «${must(ROOMS[3]).name}» للأسفل`)).toBe('true');
  });

  it('another branch: read with its id; its count in the branch select', async () => {
    const api = setupApi('owner');
    shown = await open(api, ROOMS_PAGE);
    await chooseOption('الفرع', 'فرع الجميلية (1)');
    expect(textOf(shown.container)).toContain('غرفة الجميلية');
    expect(textOf(shown.container)).toContain('4 مواعيد اليوم');
  });

  it('«المؤرشفة»: read with `archived=true`; restore sends the stamp', async () => {
    const api = setupApi('owner');
    shown = await open(api, ROOMS_PAGE);
    await click(
      must(
        [...document.querySelectorAll<HTMLElement>('[role="radio"]')].find((r) =>
          r.textContent.trim().startsWith('المؤرشفة'),
        ),
      ),
    );
    await flush(40);
    expect(textOf(shown.container)).toContain(ARCHIVED_ROOM.name);
    await click(button(shown.container, 'استعادة'));
    await flush(40);
    expect(api.bodies[`/api/scheduling/rooms/${ARCHIVED_ROOM.id}/restore`]).toEqual([
      { expectedUpdatedAt: ARCHIVED_ROOM.updatedAt },
    ]);
  });

  it('none: the empty state says rooms are optional', async () => {
    const api = setupApi('owner');
    api.answers['/api/scheduling/rooms'] = () => json(200, { items: [], countsByBranch: [] });
    shown = await open(api, ROOMS_PAGE);
    expect(textOf(shown.container)).toContain('لا غرف في هذا الفرع');
  });

  it('a support session reads: no add, no tools', async () => {
    shown = await open(setupApi('support'), ROOMS_PAGE);
    expect(textOf(shown.container)).toContain(second().name);
    expect(shown.container.querySelector('[aria-label^="تعديل «"]')).toBeNull();
    expect(shown.container.querySelector('[aria-label^="نقل «"]')).toBeNull();
  });
});

describe('the order (gap 34)', () => {
  it('an arrow sends every active room in the new order', async () => {
    const api = setupApi('owner');
    api.answers['/api/scheduling/rooms/order'] = () =>
      json(200, { items: ROOMS, countsByBranch: [] });
    shown = await open(api, ROOMS_PAGE);
    await click(button(shown.container, `نقل «${second().name}» للأعلى`));
    await flush(40);
    const ids = ROOMS.map((r) => r.id);
    expect(api.bodies['/api/scheduling/rooms/order']).toEqual([
      { branchId: BRANCH, ids: [ids[1], ids[0], ids[2], ids[3]] },
    ]);
  });

  it('order_changed: says the rooms changed and reads them again', async () => {
    const api = setupApi('owner');
    api.answers['/api/scheduling/rooms/order'] = () => errorAnswer(409, 'order_changed');
    shown = await open(api, ROOMS_PAGE);
    await click(button(shown.container, `نقل «${second().name}» للأسفل`));
    await flush(40);
    expect(notice('order-changed')).not.toBeNull();
    expect(callsTo(api, 'GET', '/scheduling/rooms')).toBeGreaterThanOrEqual(2);
  });
});

describe('the form (A04Rooms: add, nameTaken, rename)', () => {
  it('add: the branch, the name and the kind', async () => {
    const api = setupApi('owner');
    shown = await open(api, ROOMS_PAGE);
    await click(button(shown.container, 'إضافة'));
    await flush(40);
    await typeInto(field(form(), 'الاسم'), 'كرسي 3');
    await click(
      must([...form().querySelectorAll('label')].find((l) => l.textContent.includes('كرسي أسنان'))),
    );
    await click(button(form(), 'إضافة'));
    await flush(40);
    expect(api.bodies['/api/scheduling/rooms']).toEqual([
      { branchId: BRANCH, name: 'كرسي 3', kind: 'chair' },
    ]);
    expect(notice('room-saved')).not.toBeNull();
  });

  it('name_taken: the existing name in this branch under the name field', async () => {
    const api = setupApi('owner');
    const list = must(api.answers['/api/scheduling/rooms']);
    api.answers['/api/scheduling/rooms'] = (body, url) =>
      body === undefined
        ? list(body, url)
        : errorAnswer(409, 'name_taken', { existingName: 'كرسي 1' });
    shown = await open(api, ROOMS_PAGE);
    await click(button(shown.container, 'إضافة'));
    await flush(40);
    await typeInto(field(form(), 'الاسم'), 'كرسى 1');
    await click(button(form(), 'إضافة'));
    await flush(40);
    expect(textOf(form())).toContain(`يوجد في ${BRANCH_NAME} «كرسي 1»`);
  });

  it('rename: the bookings stay in the room; only the name and the stamp are sent', async () => {
    const api = setupApi('owner');
    const path = `/api/scheduling/rooms/${second().id}`;
    api.answers[path] = (body) => json(200, { ...second(), ...(body as object) });
    shown = await open(api, ROOMS_PAGE);
    await click(button(shown.container, `تعديل «${second().name}»`));
    await flush(40);
    await typeInto(field(form(), 'الاسم'), 'غرفة الضماد');
    expect(textOf(form())).toContain('18');
    expect(textOf(form())).toContain('تبقى في الغرفة نفسها');
    await click(button(form(), 'حفظ'));
    await flush(40);
    expect(api.bodies[path]).toEqual([
      { name: 'غرفة الضماد', expectedUpdatedAt: second().updatedAt },
    ]);
  });

  it('stale and offline on a rename are said on the form', async () => {
    const api = setupApi('owner');
    const path = `/api/scheduling/rooms/${second().id}`;
    api.answers[path] = () =>
      errorAnswer(409, 'stale', {
        stale: { updatedAt: '2026-12-01T08:15:00.000Z', updatedByName: RECEPTION },
      });
    shown = await open(api, ROOMS_PAGE);
    await click(button(shown.container, `تعديل «${second().name}»`));
    await flush(40);
    await typeInto(field(form(), 'الاسم'), 'غرفة الضماد');
    await click(button(form(), 'حفظ'));
    await flush(40);
    expect(textOf(must(notice('stale')))).toContain(RECEPTION);
    const back = await goOffline();
    try {
      await click(button(form(), 'حفظ'));
      await flush(40);
      expect(notice('offline')).not.toBeNull();
      expect(callsTo(api, 'PATCH', `/scheduling/rooms/${second().id}`)).toBe(1);
    } finally {
      await back();
    }
  });
});

describe('archive (A04Rooms: archiveAsk, archived)', () => {
  it('the preview’s bookings and types in the question; the bookings moved after it', async () => {
    const api = setupApi('owner');
    const id = second().id;
    api.answers[`/api/scheduling/rooms/${id}/archive-preview`] = () =>
      json(200, { futureCount: 5, typeNames: ['إجراء صغير'] });
    api.answers[`/api/scheduling/rooms/${id}/archive`] = () =>
      json(200, { ...second(), archivedAt: '2026-12-01T09:00:00.000Z', movedToNeedsMoving: 5 });
    shown = await open(api, ROOMS_PAGE);
    await click(button(shown.container, `أرشفة «${second().name}»`));
    await flush(40);
    expect(textOf(ask())).toContain(`أرشفة «${second().name}»؟`);
    expect(textOf(ask())).toContain('5');
    expect(textOf(ask())).toContain('إجراء صغير');
    await click(button(ask(), 'أرشفة'));
    await flush(40);
    expect(api.bodies[`/api/scheduling/rooms/${id}/archive`]).toEqual([
      { expectedUpdatedAt: second().updatedAt },
    ]);
    const done = textOf(must(notice('room-archived')));
    expect(done).toContain(`أُرشفت «${second().name}»`);
    expect(done).toContain('مواعيد تحتاج نقلاً');
  });

  it('already_archived: says it changed and reads the list again', async () => {
    const api = setupApi('owner');
    const id = second().id;
    api.answers[`/api/scheduling/rooms/${id}/archive-preview`] = () =>
      json(200, { futureCount: 0, typeNames: [] });
    api.answers[`/api/scheduling/rooms/${id}/archive`] = () => errorAnswer(409, 'already_archived');
    shown = await open(api, ROOMS_PAGE);
    await click(button(shown.container, `أرشفة «${second().name}»`));
    await flush(40);
    await click(button(ask(), 'أرشفة'));
    await flush(40);
    expect(notice('changed')).not.toBeNull();
    expect(callsTo(api, 'GET', '/scheduling/rooms')).toBeGreaterThanOrEqual(2);
  });
});

describe('the branch of the session', () => {
  it('a member working in the other branch sees its rooms first', async () => {
    const api = setupApi('owner');
    if (api.session) api.session = { ...api.session, branchId: OTHER_BRANCH };
    shown = await open(api, ROOMS_PAGE);
    expect(textOf(shown.container)).toContain('غرفة الجميلية');
  });
});
