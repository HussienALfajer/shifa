// «أنواع المواعيد» (slice A-04-08 part 2; drawing `A04Types`; contract rows "Cards", "Starter
// sets", "Add, edit", "Limits removed", "Archive, restore"; criteria 3, 21; gaps 29–32;
// improvements 31–34): the cards as calendar blocks, the starter sets, the form with its
// refusals, the archive and restore, the support session.
import { afterEach, describe, expect, it } from 'vitest';
import { ARCHIVED_TYPE, setupApi, TYPES, TYPES_PAGE, typesList } from './a04s-setup-support.ts';
import {
  BASEL,
  BRANCH_NAME,
  callsTo,
  goOffline,
  must,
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
const radio = (words: string) =>
  must(
    [...document.querySelectorAll<HTMLElement>('[role="radio"]')].find((b) =>
      b.textContent.trim().startsWith(words),
    ),
    `radio ${words}`,
  );
const card = (name: string) =>
  must(document.querySelector<HTMLElement>(`[role="listitem"][aria-label="${name}"]`), name);
const form = () => must(document.querySelector<HTMLElement>('[data-testid="type-form"]'), 'form');
const notice = (kind: string) => document.querySelector(`[data-notice="${kind}"]`);
const small = () => must(TYPES[1]);
const ecg = () => must(TYPES[2]);

describe('the cards (A04Types: list, archivedShown, none, support)', () => {
  it('each type as its calendar block, with its doctors, rooms and use; the tabs of the setup', async () => {
    shown = await open(setupApi('owner'), TYPES_PAGE);
    const page = textOf(shown.container);
    expect(page).toContain('أنواع المواعيد');
    expect(page).toContain('الغرف والكراسي');
    expect(page).toContain('الفعّالة (3)');
    expect(page).toContain('المؤرشفة (1)');
    const first = textOf(card('استشارة جديدة'));
    expect(first).toContain('10:00–10:20');
    expect(first).toContain('فاصل 5 د');
    expect(first).toContain('كل الأطباء');
    expect(first).toContain('بلا غرفة');
    expect(first).toContain('214 مرة');
    const limited = textOf(card(small().name));
    expect(limited).toContain(BASEL.name);
    expect(limited).toContain(`غرفة 2 · ${BRANCH_NAME}`);
    expect(limited).toContain('غرفة الجميلية · فرع الجميلية');
    expect(limited).toContain('61 مرة');
  });

  it('«المؤرشفة»: read again with `archived=true`; restore sends the stamp', async () => {
    const api = setupApi('owner');
    shown = await open(api, TYPES_PAGE);
    await click(radio('المؤرشفة'));
    await flush(40);
    expect(callsTo(api, 'GET', '/scheduling/appointment-types')).toBe(2);
    expect(textOf(card(ARCHIVED_TYPE.name))).toContain('مؤرشف');
    await click(button(card(ARCHIVED_TYPE.name), 'استعادة'));
    await flush(40);
    expect(api.bodies[`/api/scheduling/appointment-types/${ARCHIVED_TYPE.id}/restore`]).toEqual([
      { expectedUpdatedAt: ARCHIVED_TYPE.updatedAt },
    ]);
  });

  it('none: the starter sets; one adds its types, `types_exist` reads the list again', async () => {
    const api = setupApi('owner');
    api.answers['/api/scheduling/appointment-types'] = () =>
      typesList([], { active: 0, archived: 0 });
    api.answers['/api/scheduling/appointment-types/starter'] = () =>
      errorAnswer(409, 'types_exist');
    shown = await open(api, TYPES_PAGE);
    expect(textOf(shown.container)).toContain('لا أنواع مواعيد بعد');
    await click(button(shown.container, 'أسنان'));
    await flush(40);
    expect(api.bodies['/api/scheduling/appointment-types/starter']).toEqual([{ set: 'dental' }]);
    expect(notice('types-exist')).not.toBeNull();
    expect(callsTo(api, 'GET', '/scheduling/appointment-types')).toBe(2);
  });

  it('a support session reads: no add, no tools', async () => {
    shown = await open(setupApi('support'), TYPES_PAGE);
    expect(textOf(shown.container)).toContain('استشارة جديدة');
    expect(shown.container.querySelector('[aria-label^="تعديل «"]')).toBeNull();
    expect(
      [...shown.container.querySelectorAll('button')].some(
        (b) => b.textContent.trim() === 'نوع جديد',
      ),
    ).toBe(false);
  });

  it('a member without `scheduling.setup.manage` is sent to the hours; no types tab', async () => {
    shown = await open(setupApi('receptionist'), TYPES_PAGE);
    expect(shown.router.state.location.pathname).toBe('/settings/scheduling/hours');
    expect(textOf(shown.container)).not.toContain('أنواع المواعيد');
  });
});

describe('the form (A04Types: add, edit, limit, nameTaken)', () => {
  it('add: the body the form sends; «كل الأطباء» is null', async () => {
    const api = setupApi('owner');
    shown = await open(api, TYPES_PAGE);
    await click(button(shown.container, 'نوع جديد'));
    await flush(40);
    await typeInto(field(form(), 'الاسم'), 'قلع سن');
    await click(button(form(), 'إضافة النوع'));
    await flush(40);
    const body = must(api.bodies['/api/scheduling/appointment-types']?.[0]) as Record<
      string,
      unknown
    >;
    expect(body).toMatchObject({ name: 'قلع سن', doctorIds: null, roomIds: [] });
    expect(notice('type-saved')).not.toBeNull();
  });

  it('name_taken: the existing name under the name field, the form stays', async () => {
    const api = setupApi('owner');
    api.answers['/api/scheduling/appointment-types'] = (body) =>
      body === undefined
        ? typesList()
        : errorAnswer(409, 'name_taken', { existingName: 'استشارة جديدة' });
    shown = await open(api, TYPES_PAGE);
    await click(button(shown.container, 'نوع جديد'));
    await flush(40);
    await typeInto(field(form(), 'الاسم'), 'استشاره جديده');
    await click(button(form(), 'إضافة النوع'));
    await flush(40);
    expect(textOf(form())).toContain('يوجد نوع بهذا الاسم: «استشارة جديدة»');
  });

  it('edit: a longer duration says the booked ones keep theirs; only the change is sent', async () => {
    const api = setupApi('owner');
    const path = `/api/scheduling/appointment-types/${small().id}`;
    api.answers[path] = (body) => json(200, { ...small(), ...(body as object) });
    shown = await open(api, TYPES_PAGE);
    await click(button(card(small().name), `تعديل «${small().name}»`));
    await flush(40);
    await click(button(form(), 'زيادة المدة'));
    await flush(20);
    expect(textOf(form())).toContain('37');
    expect(textOf(form())).toContain('تبقى بمدتها');
    await click(button(form(), 'حفظ'));
    await flush(40);
    expect(api.bodies[path]).toEqual([
      { durationMinutes: 50, expectedUpdatedAt: small().updatedAt },
    ]);
  });

  it('limits removed: the preview names the room whose bookings no longer fit', async () => {
    const api = setupApi('owner');
    const preview = `/api/scheduling/appointment-types/${small().id}/preview`;
    api.answers[preview] = () =>
      json(200, {
        affectedCount: 2,
        byDoctor: [],
        byRoom: [{ roomId: must(small().roomIds[0]), name: 'غرفة 2', count: 2 }],
      });
    shown = await open(api, TYPES_PAGE);
    await click(button(card(small().name), `تعديل «${small().name}»`));
    await flush(40);
    await click(button(form(), `إزالة غرفة 2 · ${BRANCH_NAME}`));
    await flush(60);
    expect(callsTo(api, 'POST', `/scheduling/appointment-types/${small().id}/preview`)).toBe(1);
    const warn = textOf(must(notice('limits')));
    expect(warn).toContain('غرفة 2');
    expect(warn).toContain('مواعيد تحتاج نقلاً');
  });

  it('stale on a save: who changed it and when; offline: nothing is sent', async () => {
    const api = setupApi('owner');
    const path = `/api/scheduling/appointment-types/${small().id}`;
    api.answers[path] = () =>
      errorAnswer(409, 'stale', {
        stale: { updatedAt: '2026-12-01T08:15:00.000Z', updatedByName: RECEPTION },
      });
    shown = await open(api, TYPES_PAGE);
    await click(button(card(small().name), `تعديل «${small().name}»`));
    await flush(40);
    await click(button(form(), 'زيادة المدة'));
    await click(button(form(), 'حفظ'));
    await flush(40);
    expect(textOf(must(notice('stale')))).toContain(RECEPTION);
    const back = await goOffline();
    try {
      await click(button(form(), 'حفظ'));
      await flush(40);
      expect(notice('offline')).not.toBeNull();
      expect(callsTo(api, 'PATCH', `/scheduling/appointment-types/${small().id}`)).toBe(1);
    } finally {
      await back();
    }
  });
});

describe('archive (A04Types: archiveAsk, archived)', () => {
  it('asks first with the bookings that keep the type, then sends the stamp', async () => {
    const api = setupApi('owner');
    const path = `/api/scheduling/appointment-types/${ecg().id}/archive`;
    api.answers[path] = () =>
      json(200, { ...ecg(), futureCount: 4, archivedAt: '2026-12-01T09:00:00.000Z' });
    shown = await open(api, TYPES_PAGE);
    await click(button(card(ecg().name), `أرشفة «${ecg().name}»`));
    await flush(20);
    expect(textOf(document.body)).toContain(`أرشفة «${ecg().name}»؟`);
    await click(button(must(document.querySelector('[role="alertdialog"]')), 'أرشفة'));
    await flush(40);
    expect(api.bodies[path]).toEqual([{ expectedUpdatedAt: ecg().updatedAt }]);
    expect(textOf(must(notice('type-archived')))).toContain(`أُرشف «${ecg().name}»`);
  });

  it('already_archived: says it changed and reads the list again', async () => {
    const api = setupApi('owner');
    api.answers[`/api/scheduling/appointment-types/${ecg().id}/archive`] = () =>
      errorAnswer(409, 'already_archived');
    shown = await open(api, TYPES_PAGE);
    await click(button(card(ecg().name), `أرشفة «${ecg().name}»`));
    await flush(20);
    await click(button(must(document.querySelector('[role="alertdialog"]')), 'أرشفة'));
    await flush(40);
    expect(notice('changed')).not.toBeNull();
    expect(callsTo(api, 'GET', '/scheduling/appointment-types')).toBe(2);
  });
});
