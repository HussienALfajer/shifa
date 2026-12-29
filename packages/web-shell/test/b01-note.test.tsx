// Slice B-01-07, the teeth in the note (spec B-01b criteria 5, 16, 17; design/screens/dental-chart/note):
// lines that the dentist sees and adds beside what they typed, only what is new after that, what in the
// note no longer holds, and signing that offers what is missing.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { must } from './a03-support.ts';
import { buttonNamed, closePage, dialog, hasButton, one, openPage } from './a05d-support.ts';
import {
  callsTo,
  noteField,
  signedVisit,
  VISIT_API,
  VISIT_ID,
  VISIT_PAGE,
  visit,
} from './a07-visit-support.ts';
import { FakeMouth, pressIn, pressTooth, recorded, take, teethApi } from './b01-teeth-support.ts';
import { click, flush, type } from './render.tsx';
import { errorAnswer, json } from './support.ts';

afterEach(async () => {
  await closePage();
  vi.unstubAllGlobals();
});

const LINE = 'السن 26: نخر (الإطباقي).';
const NOTE_API = `${VISIT_API}/note`;
interface Saved {
  sections: { linkId: string; text: string; baseVersion: number; dentalRecords?: unknown[] }[];
}

/** Today's visit found decay on 26; its server saves the note and signs what it was shown. */
async function open(
  server = recorded().add('caries', 26, { surfaces: ['O'] }, { visitId: VISIT_ID }),
) {
  const api = teethApi(server);
  let held = visit({ teeth: 'record', alerts: [] });
  api.answers[VISIT_API] = () => json(200, held);
  api.answers[NOTE_API] = (body) => {
    const { sections } = body as Saved;
    const saved = sections.map((s) => ({
      linkId: s.linkId,
      text: s.text,
      version: s.baseVersion + 1,
      copiedFrom: null,
    }));
    server.version += 1;
    held = {
      ...held,
      version: held.version + 1,
      sections: held.sections.map((s) => ({ ...s, ...saved.find((n) => n.linkId === s.linkId) })),
      dentalInNote: sections.flatMap((s) =>
        (s.dentalRecords ?? []).map((r) => ({
          ...(r as { recordId: string; version: number }),
          linkId: s.linkId,
        })),
      ),
    };
    return json(200, { sections: saved, version: held.version, updatedAt: held.updatedAt });
  };
  api.answers[`${VISIT_API}/sign`] = () => json(200, { ...signedVisit(), teeth: 'record' });
  await openPage(api, VISIT_PAGE);
  await flush(120);
  return { api, server };
}
const bar = () => one('[data-testid="visit-bar"]');
const toNote = () =>
  click(
    must(
      [...document.querySelectorAll<HTMLElement>('[role="tab"]')].find(
        (t) => t.textContent === 'الملاحظة',
      ),
      'the note',
    ),
  );
const saves = (api: Awaited<ReturnType<typeof open>>['api']) =>
  (api.bodies[NOTE_API] ?? []) as Saved[];

describe('the lines of the teeth', () => {
  it('are seen first, go after what was typed, and are named to the server', async () => {
    const { api, server } = await open();
    await toNote();
    await type(noteField('الفحص') as unknown as HTMLInputElement, 'فم نظيف.');
    await pressIn(one('[data-testid="visit-note"]'), 'أضف سجلات الأسنان (1)');
    expect(one('[data-testid="note-lines"]').textContent).toBe(LINE);
    expect(noteField('الفحص').value).toBe('فم نظيف.');
    await pressIn(dialog(), 'أضف إلى الملاحظة');
    expect(noteField('الفحص').value).toBe(`فم نظيف.\n${LINE}`);
    expect(hasButton(one('[data-testid="visit-note"]'), 'لا جديد على الأسنان يُضاف')).toBe(true);
    await click(buttonNamed(bar(), 'توقيع'));
    await flush(60);
    const sent = saves(api)
      .at(-1)
      ?.sections.find((s) => s.linkId === 'examination');
    expect(sent?.dentalRecords).toEqual([{ recordId: server.idOf('caries', 26), version: 1 }]);
  });

  it('offer only what is new after that', async () => {
    await open();
    await pressIn(bar(), 'أضف إلى الملاحظة (1)');
    await pressIn(dialog(), 'أضف إلى الملاحظة');
    expect(bar().textContent).not.toContain('أضف إلى الملاحظة');
    await pressTooth(36);
    await take('تاج');
    await flush(60);
    await pressIn(bar(), 'أضف إلى الملاحظة (1)');
    expect(one('[data-testid="note-lines"]').textContent).toContain('السن 36: ');
    expect(one('[data-testid="note-lines"]').textContent).not.toContain('السن 26');
  });

  it('point at words that no longer hold, and change none of them', async () => {
    await open(recorded());
    await pressTooth(26);
    await take('معالجة لبّية');
    await flush(60);
    await pressIn(bar(), 'أضف إلى الملاحظة (1)');
    await pressIn(dialog(), 'أضف إلى الملاحظة');
    await pressIn(one('[data-testid="teeth"]'), 'تراجع');
    await flush(60);
    await toNote();
    expect(one('[data-testid="note-stale"]').textContent).toContain('السن 26');
    expect(noteField('الفحص').value).toContain('السن 26: ');
  });

  it('are offered again when their words were deleted', async () => {
    await open();
    await pressIn(bar(), 'أضف إلى الملاحظة (1)');
    await pressIn(dialog(), 'أضف إلى الملاحظة');
    await toNote();
    await type(noteField('الفحص') as unknown as HTMLInputElement, 'فم نظيف.');
    expect(hasButton(one('[data-testid="visit-note"]'), 'أضف سجلات الأسنان (1)')).toBe(true);
  });
});

describe('signing with records that are not in the note', () => {
  it('adds them and signs in one press', async () => {
    const { api } = await open();
    await click(buttonNamed(bar(), 'توقيع'));
    await flush(60);
    expect(dialog().textContent).toContain('سجلات لم تُضف إلى الملاحظة: 1');
    await click(buttonNamed(dialog(), 'أضفها ووقّع'));
    await flush(120);
    expect(saves(api).at(-1)?.sections[0]?.text).toContain(LINE);
    expect(callsTo(api, `POST ${VISIT_API}/sign`)).toBe(1);
    expect(api.bodies[`${VISIT_API}/sign`]?.[0]).toMatchObject({
      expectVersion: visit().version + 1,
    });
  });

  it('says why it did not sign, and pressed again adds nothing twice', async () => {
    const { api } = await open();
    const answer = must(api.answers[NOTE_API], 'the answer');
    api.answers[NOTE_API] = () => errorAnswer(503, 'internal');
    await click(buttonNamed(bar(), 'توقيع'));
    await flush(60);
    await click(buttonNamed(dialog(), 'أضفها ووقّع'));
    await flush(60);
    expect(callsTo(api, `POST ${VISIT_API}/sign`)).toBe(0);
    expect(dialog().textContent).toContain('لم يصل الرد من الخادم');
    api.answers[NOTE_API] = answer;
    await click(buttonNamed(dialog(), 'أضفها ووقّع'));
    await flush(120);
    expect(saves(api).at(-1)?.sections[0]?.text.split(LINE)).toHaveLength(2);
    expect(callsTo(api, `POST ${VISIT_API}/sign`)).toBe(1);
  });

  it('asks again when the visit changed while they were saved', async () => {
    const { api } = await open();
    await click(buttonNamed(bar(), 'توقيع'));
    await flush(60);
    const read = must(api.answers[VISIT_API], 'the answer');
    api.answers[VISIT_API] = async (...asked) => {
      const now = (await (await read(...asked)).json()) as ReturnType<typeof visit>;
      return json(200, { ...now, version: now.version + 1 });
    };
    await click(buttonNamed(dialog(), 'أضفها ووقّع'));
    await flush(120);
    expect(callsTo(api, `POST ${VISIT_API}/sign`)).toBe(0);
    expect(dialog().textContent).toContain('راجع ما يظهر الآن ثم وقّع');
  });

  it('signs without them when the dentist says so', async () => {
    const { api } = await open();
    await click(buttonNamed(bar(), 'توقيع'));
    await flush(60);
    await click(buttonNamed(dialog(), 'وقّع من دون إضافتها'));
    await flush(60);
    expect(saves(api)).toEqual([]);
    expect(callsTo(api, `POST ${VISIT_API}/sign`)).toBe(1);
  });

  it('asks as before when nothing of the teeth is missing', async () => {
    await open(new FakeMouth(34));
    await type(noteField('الشكوى الرئيسية') as unknown as HTMLInputElement, 'ألم');
    await click(buttonNamed(bar(), 'توقيع'));
    await flush(60);
    expect(hasButton(dialog(), 'وقّع الزيارة')).toBe(true);
  });
});
