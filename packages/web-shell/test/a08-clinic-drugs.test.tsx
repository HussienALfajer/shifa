// Slice A-08-07: «أدوية العيادة» (`A08ClinicDrugs`; spec A-08 criteria 4, 54): the list and its archive,
// searched in a body, added, changed, archived and brought back by who the server allows; one that
// is there, in the archive or in Shifa's list said as it is written.
import { afterEach, describe, expect, it } from 'vitest';
import { drugWords } from '../src/clinical/prescription/model.ts';
import {
  bodiesOf,
  buttonNamed,
  closePage,
  dialog,
  hasButton,
  noDialog,
  one,
  openPage,
  toasts,
} from './a05d-support.ts';
import { until } from './a06o-support.ts';
import { a07Session } from './a07-visit-support.ts';
import { CLINIC_API, clinicDrugsApi, DOLO, FIND_API, MIX, OLD } from './a08-templates-support.ts';
import { click, field, flush, type } from './render.tsx';
import { errorAnswer, type FakeApi, json } from './support.ts';

afterEach(closePage);

const page = () => one('[data-testid="clinic-drugs"]');
const rows = () =>
  [...document.querySelectorAll('[data-testid="template-row"]')].map((r) => r.textContent);
const press = async (name: string, root: ParentNode = document) => {
  await click(buttonNamed(root, name));
  await flush(80);
};
const open = async (api: FakeApi = clinicDrugsApi(), path = '/account/clinic-drugs') => {
  await openPage(api, path);
  await until(() => rows().length > 0, 'the drugs');
  return api;
};
const searches = (api: FakeApi) => bodiesOf(api, '/clinical/clinic-drugs/search');
const NAME = 'الاسم كما يُطبع';
const DOLOCET = drugWords(DOLO.drug);
const OLDAMOL = drugWords(OLD.drug);

describe('the list', () => {
  it('shows each with its group, who added it and what is allowed on it', async () => {
    await open();
    expect(rows()).toHaveLength(2);
    expect(rows()[0]).toContain('Dolocet 500 mg');
    expect(rows()[0]).toContain('Dolo');
    expect(rows()[0]).toContain('استُعمل 4 مرات');
    expect(rows()[1]).toContain('دون مجموعة: لا تُفحص تلقائيًا');
    expect(hasButton(page(), `عدّل «${DOLOCET}»`)).toBe(true);
    // A colleague's: nothing of it is this doctor's to change.
    expect(hasButton(page(), `أرشف ${drugWords(MIX.drug)}`)).toBe(false);
  });

  it('searches in a body, never in the address, and shows the archive', async () => {
    const api = await open();
    await type(field(page(), 'ابحث'), 'dolo');
    await flush(350);
    expect(rows()).toHaveLength(1);
    expect(searches(api).at(-1)).toEqual({ query: 'dolo', state: 'active', cursor: null });
    expect(api.requested.some((r) => r.includes('dolo'))).toBe(false);
    await type(field(page(), 'ابحث'), '');
    await press('المؤرشفة 1');
    await until(() => rows().length === 1 && (rows()[0]?.includes('Oldamol') ?? false), 'archive');
  });

  it('reads on from where it stopped', async () => {
    const api = clinicDrugsApi();
    api.answers[FIND_API] = (body) =>
      (body as { cursor: string | null }).cursor === null
        ? json(200, { items: [DOLO], counts: { active: 2, archived: 0 }, next: DOLO.drug.id })
        : json(200, { items: [MIX], counts: { active: 2, archived: 0 }, next: null });
    await open(api);
    await press('اعرض المزيد');
    expect(rows()).toHaveLength(2);
    expect(hasButton(page(), 'اعرض المزيد')).toBe(false);
  });

  it('is the owner’s from the settings, read only for support, nobody else’s', async () => {
    const owner = clinicDrugsApi();
    owner.session = {
      ...a07Session('assistant'),
      permissions: ['clinical.setup.manage'],
    };
    await open(owner, '/settings/clinic-drugs');
    expect(hasButton(page(), 'أضف دواء')).toBe(true);
    await closePage();

    const support = clinicDrugsApi();
    const session = a07Session('support');
    support.session = {
      ...session,
      permissions: [...session.permissions, 'clinical.setup.manage'],
    };
    await open(support, '/settings/clinic-drugs');
    expect(hasButton(page(), 'أضف دواء')).toBe(false);
    expect(buttonNamed(page(), `أرشف ${DOLOCET}`).disabled).toBe(true);
    await closePage();

    const other = clinicDrugsApi();
    other.session = a07Session('assistant');
    await openPage(other, '/account/clinic-drugs');
    expect(document.body.textContent).toContain('للأطباء والمالك');
    expect(searches(other)).toEqual([]);
  });
});

describe('changing it', () => {
  it('archives after asking, and brings back', async () => {
    const api = await open();
    api.answers[`${CLINIC_API}/${DOLO.drug.id}`] = () => json(200, DOLO);
    await press(`أرشف ${DOLOCET}`);
    expect(dialog().textContent).toContain('الوصفات القديمة لا تتغيّر');
    await press('أرشفه', dialog());
    expect(bodiesOf(api, `/clinical/clinic-drugs/${DOLO.drug.id}`)).toEqual([
      { expectVersion: 1, state: 'archived' },
    ]);
    expect(toasts()).toContain(`أُرشف ${DOLOCET}`);
    await press('المؤرشفة 1');
    await until(() => hasButton(page(), `أعد ${OLDAMOL} من الأرشيف`), 'the archive');
    api.answers[`${CLINIC_API}/${OLD.drug.id}`] = () => errorAnswer(409, 'duplicate_drug');
    await press(`أعد ${OLDAMOL} من الأرشيف`);
    expect(toasts()).toContain('عاد مثله إلى أدوية العيادة');
  });

  it('changes one over the version read', async () => {
    const api = await open();
    api.answers[`${CLINIC_API}/${DOLO.drug.id}`] = () => json(200, DOLO);
    await press(`عدّل «${DOLOCET}»`);
    expect(field(dialog(), NAME).value).toBe('Dolocet');
    await type(field(dialog(), 'العيار (اختياري)'), '650 mg');
    await press('احفظ', dialog());
    expect(bodiesOf(api, `/clinical/clinic-drugs/${DOLO.drug.id}`)).toEqual([
      {
        expectVersion: 1,
        name: 'Dolocet',
        strength: '650 mg',
        form: 'tablet',
        tradeName: 'Dolo',
        group: 'paracetamol',
      },
    ]);
    expect(noDialog()).toBe(true);
  });

  it('adds one, after a name; one that is there is said under it', async () => {
    const api = await open();
    await press('أضف دواء');
    await press('احفظ', dialog());
    expect(dialog().textContent).toContain('اكتب اسمًا قبل الحفظ.');
    await type(field(dialog(), NAME), 'Dolocet');
    api.answers[CLINIC_API] = () =>
      errorAnswer(409, 'duplicate_drug', { drug: { id: DOLO.drug.id, state: 'active' } });
    await press('احفظ', dialog());
    expect(dialog().textContent).toContain('موجود في أدوية العيادة بالعيار');
    api.answers[CLINIC_API] = () => json(200, DOLO);
    await type(field(dialog(), NAME), 'Dolocet Forte');
    await press('احفظ', dialog());
    expect(noDialog()).toBe(true);
    expect(toasts()).toContain(`حُفظ ${DOLOCET}`);
  });

  it('brings back the one in the archive rather than adding it twice', async () => {
    const api = await open();
    await press('أضف دواء');
    await type(field(dialog(), NAME), 'Oldamol');
    api.answers[CLINIC_API] = () =>
      errorAnswer(409, 'duplicate_drug', { drug: { id: OLD.drug.id, state: 'archived' } });
    await press('احفظ', dialog());
    expect(dialog().textContent).toContain('هذا الدواء في الأرشيف');
    api.answers[`${CLINIC_API}/${OLD.drug.id}`] = () => json(200, OLD);
    await press('أعده من الأرشيف', dialog());
    expect(bodiesOf(api, `/clinical/clinic-drugs/${OLD.drug.id}`)).toEqual([
      { expectVersion: 7, state: 'active' },
    ]);
    expect(noDialog()).toBe(true);
  });

  it('says that Shifa’s list has it, while its name is typed', async () => {
    await open();
    await press('أضف دواء');
    await type(field(dialog(), NAME), 'paracetamol');
    await flush(400);
    expect(one('[data-testid="drug-similar"]').textContent).toContain('Paracetamol 500 mg');
    await type(field(dialog(), NAME), 'paracetamolum');
    await flush(400);
    expect(document.querySelector('[data-testid="drug-similar"]')).toBeNull();
  });
});
