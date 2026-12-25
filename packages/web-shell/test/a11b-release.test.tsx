// «ما يراه المريض» of a signed visit (slice A-11b-06; `A11bRelease`; spec A-11b criteria 21 to 24, 53
// to 56, 70): the summary prepared, previewed, sent, edited and withdrawn by its doctor only; the
// papers and files shown or hidden; the note's own text in none of it.
import { afterEach, describe, expect, it } from 'vitest';
import { AID } from './a04-support.ts';
import { SAMER } from './a05-board-support.ts';
import {
  buttonNamed,
  closePage,
  dialog,
  hasButton,
  noDialog,
  one,
  openPage,
} from './a05d-support.ts';
import {
  type A07Role,
  a07Api,
  a07Session,
  COMPLAINT,
  callsTo,
  signedVisit,
  VISIT_API,
  VISIT_PAGE,
} from './a07-visit-support.ts';
import { attachment, issued, release, sentSummary, visitRelease } from './a11b-clinic-support.ts';
import { click, flush, type } from './render.tsx';
import { errorAnswer, json } from './support.ts';

const RELEASE_API = `${VISIT_API}/release`;
const SUMMARY_API = `${RELEASE_API}/summary`;
const DRAFT = { found: 'التهاب حلق خفيف.', todo: 'راحة وسوائل دافئة.', followUp: 'بعد 10 أيام' };

const summary = () => one('[data-testid="release-summary"]');
const documents = () => one('[data-testid="release-documents"]');
const files = () => one('[data-testid="release-attachments"]');
const area = (index: number) =>
  summary().querySelectorAll<HTMLTextAreaElement>('textarea')[index] as unknown as HTMLInputElement;
const labelled = (root: HTMLElement, words: string) => {
  const found = root.querySelector<HTMLButtonElement>(`button[aria-label^="${words}"]`);
  if (!found) throw new Error(`no button ${words}`);
  return found;
};

async function openRelease(answer = visitRelease(), role: A07Role = 'doctor', own = true) {
  const api = a07Api(role, signedVisit({ own }));
  const base = a07Session(role);
  if (role === 'doctor') {
    api.session = { ...base, permissions: [...base.permissions, 'clinical.release'] };
  }
  api.answers[RELEASE_API] = () => json(200, answer);
  await openPage(api, VISIT_PAGE);
  await flush(40);
  return api;
}

afterEach(closePage);

describe('the summary', () => {
  it('sends nothing before the doctor reads it as the patient will', async () => {
    const api = await openRelease();
    expect(summary().textContent).toContain('لا يُرسل شيء قبل أن تراجعه');
    api.answers[`${RELEASE_API}/draft`] = () => json(200, DRAFT);
    api.answers[SUMMARY_API] = () =>
      json(
        200,
        release({
          state: 'shown',
          how: 'by_doctor',
          at: new Date().toISOString(),
          byName: SAMER.name,
          version: 1,
          allowed: ['edit', 'hide'],
        }),
      );
    await click(buttonNamed(summary(), 'جهّز الملخص للمريض'));
    await flush(30);
    expect(callsTo(api, `PUT ${SUMMARY_API}`)).toBe(0);
    await type(area(1), 'راحة ثلاثة أيام.');
    const preview = one('[data-testid="summary-preview"]');
    expect(preview.textContent).toContain('راحة ثلاثة أيام.');
    expect(preview.textContent).toContain(DRAFT.found);
    expect(preview.textContent).not.toContain(COMPLAINT);
    await click(buttonNamed(summary(), 'أرسله إلى المريضة'));
    await flush(30);
    expect(api.bodies[SUMMARY_API]?.[0]).toMatchObject({
      ...DRAFT,
      todo: 'راحة ثلاثة أيام.',
      expectVersion: 0,
    });
    expect(summary().textContent).toContain('أُرسل الملخص إلى المريضة');
    expect(summary().textContent).toContain('ظاهر للمريض');
  });

  it('says what to shorten, and sends nothing longer than the limit', async () => {
    const api = await openRelease();
    api.answers[`${RELEASE_API}/draft`] = () => json(200, { ...DRAFT, todo: 'ش'.repeat(1030) });
    await click(buttonNamed(summary(), 'جهّز الملخص للمريض'));
    await flush(30);
    expect(summary().textContent).toContain('اختصر');
    expect(buttonNamed(summary(), 'أرسله إلى المريضة').disabled).toBe(true);
    await type(area(1), 'راحة.');
    expect(buttonNamed(summary(), 'أرسله إلى المريضة').disabled).toBe(false);
    await type(area(0), ' ');
    await type(area(1), ' ');
    const last = summary().querySelector<HTMLInputElement>('input');
    if (last) await type(last, '');
    await click(buttonNamed(summary(), 'أرسله إلى المريضة'));
    expect(summary().textContent).toContain('اكتب شيئًا');
    expect(callsTo(api, `PUT ${SUMMARY_API}`)).toBe(0);
  });

  it('keeps it until the patient links an account', async () => {
    const api = await openRelease(visitRelease({ account: 'none' }));
    api.answers[`${RELEASE_API}/draft`] = () => json(200, DRAFT);
    api.answers[SUMMARY_API] = () =>
      json(
        200,
        release({
          state: 'waiting_account',
          how: 'by_doctor',
          at: new Date().toISOString(),
          version: 1,
          allowed: ['edit', 'hide'],
        }),
      );
    await click(buttonNamed(summary(), 'جهّز الملخص للمريض'));
    await flush(30);
    expect(summary().textContent).toContain('لم تربط المريضة حسابًا بعد');
    await click(buttonNamed(summary(), 'احفظه لها'));
    await flush(30);
    expect(summary().textContent).toContain('حُفظ الملخص');
    expect(summary().textContent).toContain('بانتظار حساب المريض');
  });

  it('keeps what was typed when no answer came, and sends the same command again', async () => {
    const api = await openRelease();
    api.answers[`${RELEASE_API}/draft`] = () => json(200, DRAFT);
    api.answers[SUMMARY_API] = () => errorAnswer(502, 'internal');
    await click(buttonNamed(summary(), 'جهّز الملخص للمريض'));
    await flush(30);
    await click(buttonNamed(summary(), 'أرسله إلى المريضة'));
    await flush(30);
    expect(summary().textContent).toContain('لم يصل الرد');
    expect(area(0).value).toBe(DRAFT.found);
    await click(buttonNamed(summary(), 'أرسله إلى المريضة'));
    await flush(30);
    const ids = (api.bodies[SUMMARY_API] ?? []).map((b) => (b as { commandId: string }).commandId);
    expect(new Set(ids).size).toBe(1);
    expect(ids).toHaveLength(2);
  });

  it('says that an edit was not opened yet, and when the first was', async () => {
    await openRelease(
      visitRelease({
        summary: sentSummary({ version: 2, earlierOpenedAt: '2026-12-16T10:05:00.000Z' }),
      }),
    );
    const text = summary().textContent;
    expect(text).toContain('لم تُفتح النسخة الجديدة بعد');
    expect(text).toContain('فُتحت النسخة الأولى');
    expect(text).toContain('عُدّل يوم');
  });

  it('reminds of an addendum written after it was sent', async () => {
    await openRelease(
      visitRelease({ summary: sentSummary(), addendumAfter: '2026-12-18T09:00:00.000Z' }),
    );
    expect(summary().textContent).toContain('أُضيف ملحق إلى هذه الزيارة بعد إرسال الملخص');
  });

  it('withdraws it after saying that it was opened', async () => {
    const api = await openRelease(
      visitRelease({ summary: sentSummary({ openedAt: '2026-12-16T10:05:00.000Z' }) }),
    );
    api.answers[`${SUMMARY_API}/withdraw`] = () =>
      json(
        200,
        release({
          state: 'withdrawn',
          how: 'by_doctor',
          at: new Date().toISOString(),
          openedAt: '2026-12-16T10:05:00.000Z',
          version: 2,
          allowed: ['show'],
        }),
      );
    await click(buttonNamed(summary(), 'اسحبه'));
    expect(dialog().textContent).toContain('فقد تكون قرأته أو صوّرته');
    await click(buttonNamed(dialog(), 'اسحبه'));
    await flush(40);
    expect(noDialog()).toBe(true);
    expect(summary().textContent).toContain('سُحب الملخص');
    expect(document.querySelector('[data-testid="summary-preview"]')).toBeNull();
    expect(hasButton(summary(), 'أرسله من جديد')).toBe(true);
  });

  it('is read by another doctor, and changed only by its own', async () => {
    await openRelease(visitRelease({ summary: sentSummary({ allowed: [] }) }), 'doctor', false);
    expect(summary().textContent).toContain('الطبيب الذي وقّع الزيارة');
    expect(summary().querySelectorAll('button')).toHaveLength(0);
    await closePage();
    await openRelease(visitRelease(), 'doctor', false);
    expect(summary().textContent).toContain('لم يُرسل ملخص هذه الزيارة');
    expect(summary().querySelectorAll('button')).toHaveLength(0);
  });

  it('is only read by support', async () => {
    await openRelease(visitRelease({ summary: sentSummary({ allowed: [] }) }), 'support', false);
    expect(summary().querySelectorAll('button')).toHaveLength(0);
  });
});

describe('the papers and files', () => {
  const paper = issued({
    release: release({
      state: 'shown',
      how: 'by_itself',
      at: '2026-12-16T09:00:00.000Z',
      openedAt: '2026-12-16T10:05:00.000Z',
      version: 1,
      allowed: ['hide'],
    }),
  });

  it('says how each came to be seen, and hides one after saying it was opened', async () => {
    const api = await openRelease(visitRelease({ documents: [paper] }));
    expect(documents().textContent).toContain('ظهرت بنفسها حين صدرت');
    expect(documents().textContent).toContain('فُتح');
    const path = `/api/clinical/documents/${paper.id}/release`;
    api.answers[path] = () =>
      json(
        200,
        release({
          state: 'withdrawn',
          how: 'by_doctor',
          at: new Date().toISOString(),
          byName: 'د. سامر حداد',
          version: 2,
        }),
      );
    await click(labelled(documents(), 'إخفاء'));
    expect(dialog().textContent).toContain('فقد تكون قُرئت أو صُوّرت');
    expect(dialog().textContent).toContain('ألغها بدل إخفائها');
    await click(buttonNamed(dialog(), 'أخفها'));
    await flush(40);
    expect(api.bodies[path]?.[0]).toMatchObject({ shown: false, expectVersion: 1 });
    expect(documents().textContent).toContain('مخفي');
    expect(documents().textContent).toContain('أخفاها');
    // One audited read for the opening: a press puts its own answer in.
    expect(callsTo(api, `GET ${RELEASE_API}`)).toBe(1);
  });

  it('says of a paper shown again that it was opened before', async () => {
    const shown = release({
      state: 'shown',
      how: 'by_doctor',
      at: '2026-12-16T09:20:00.000Z',
      earlierOpenedAt: '2026-12-16T10:05:00.000Z',
      version: 3,
      allowed: ['hide'],
    });
    const api = await openRelease(visitRelease({ documents: [issued({ release: shown })] }));
    // Opened meanwhile, which only the answer knows.
    api.answers[`/api/clinical/documents/${issued().id}/release`] = () =>
      json(200, {
        ...shown,
        state: 'withdrawn',
        earlierOpenedAt: '2026-12-16T11:40:00.000Z',
        version: 4,
        allowed: ['show'],
      });
    await click(labelled(documents(), 'إخفاء'));
    expect(dialog().textContent).toContain('13:05');
    expect(dialog().textContent).not.toContain('لم تُفتح بعد');
    await click(buttonNamed(dialog(), 'أخفها'));
    await flush(40);
    expect(documents().textContent).toContain('14:40');
  });

  it('shows a file by one press', async () => {
    const file = attachment();
    const api = await openRelease(visitRelease({ attachments: [file] }));
    const path = `/api/clinical/attachments/${file.id}/release`;
    api.answers[path] = () =>
      json(
        200,
        release({
          state: 'shown',
          how: 'by_doctor',
          at: new Date().toISOString(),
          version: 1,
          allowed: ['hide'],
        }),
      );
    await click(labelled(files(), 'إظهار'));
    await flush(40);
    expect(api.bodies[path]?.[0]).toMatchObject({ shown: true, expectVersion: 0 });
    expect(files().textContent).toContain('ظاهر للمريض');
  });

  it('says why a hidden file cannot be shown, and reads again', async () => {
    const file = attachment();
    const api = await openRelease(visitRelease({ attachments: [file] }));
    api.answers[`/api/clinical/attachments/${file.id}/release`] = () =>
      errorAnswer(409, 'file_hidden');
    await click(labelled(files(), 'إظهار'));
    await flush(40);
    expect(files().textContent).toContain('مخفي في الملف نفسه');
    expect(callsTo(api, `GET ${RELEASE_API}`)).toBe(2);
  });

  it('keeps a cancelled paper marked, and lists the older ones apart', async () => {
    const cancelled = issued({
      state: 'cancelled',
      cancelled: { at: '2026-12-16T11:00:00.000Z', reasonKey: 'wrong_content', note: null },
      replacedBy: { id: AID(951), number: '2026-000431' },
      release: release({
        state: 'shown',
        how: 'by_itself',
        at: '2026-12-16T09:00:00.000Z',
        version: 1,
        allowed: [],
      }),
    });
    const older = issued({ id: AID(952), kind: 'medical_report', number: '2026-000031' });
    await openRelease(visitRelease({ documents: [cancelled], older: [older] }));
    expect(documents().textContent).toContain('ملغاة');
    expect(documents().textContent).toContain('2026-000431');
    expect(one('[data-testid="release-older"]').textContent).toContain('2026-000031');
  });

  it('says a failed read and reads again', async () => {
    const api = await openRelease();
    await closePage();
    api.answers[RELEASE_API] = () => errorAnswer(500, 'internal');
    await openPage(api, VISIT_PAGE);
    await flush(40);
    const page = one('[data-testid="visit"]');
    expect(page.textContent).toContain('تعذّر تحميل ما يراه المريض');
    api.answers[RELEASE_API] = () => json(200, visitRelease());
    await click(buttonNamed(page, 'أعد المحاولة'));
    await flush(40);
    expect(summary()).toBeTruthy();
  });
});
