// Slice A-04-07 part 3: the appointment's detail as the owner approved `A04Detail` on 2026-11-30 —
// name, file number, the line under it, status, «إضافي», source, the time or the queue number with
// its expected time, doctor, type, room, note, «سجل الموعد» newest first; the actions `allowed`
// gives: confirm with its channel (improvement 16), cancel with one of four reasons, «نقل», the
// WhatsApp message (improvement 14, OD-158) and «اتصال» below desktop (improvement 15); cancelled
// with «موعد جديد للمريض», past (cancel only), a moved queue number, stale, the other 409s, read
// only (accountant, support), loading and not found. Each change redraws from its answer.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { must } from './a03-support.ts';
import { buttonIn, radioNamed, textOf } from './a04-book-support.tsx';
import { closePage, DETAIL, detailApi, drawer, openDetail, SHOWN } from './a04-detail-support.tsx';
import {
  ALLOW_NONE,
  BY_MEMBER,
  CLINIC_PHONE,
  DESK,
  detail,
  PATIENT,
  PHONE,
  queueCard,
  SLOT_DOCTOR,
  slotCard,
  TENANT,
} from './a04-support.ts';
import { MY_CLINICS } from './a04s-support.ts';
import { click, flush } from './render.tsx';
import { errorAnswer, json } from './support.ts';

afterEach(async () => {
  await closePage();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const CONFIRM = `${DETAIL}/confirm`;
const CANCEL = `${DETAIL}/cancel`;
const reads = (bench: ReturnType<typeof detailApi>) =>
  bench.api.calls.filter((c) => c === `GET ${DETAIL}`).length;

describe('the detail (booked, confirmed, over, queue)', () => {
  it('shows the appointment, its history and the actions allowed', async () => {
    const root = await openDetail(detailApi());
    const text = textOf(root);
    for (const part of [
      'تفاصيل الموعد',
      PATIENT.displayName,
      'ملف 1042',
      'محجوز',
      'هاتف',
      '10:15–10:45',
      SLOT_DOCTOR.name,
      'استشارة جديدة',
      'غرفة 2',
      'تحضر صورة الأشعة',
      'سجل الموعد',
      `حُجز · ${DESK}`,
    ]) {
      expect(text).toContain(part);
    }
    for (const b of ['تأكيد', 'إرسال عبر واتساب', 'نقل', 'إلغاء الموعد']) buttonIn(root, b);
    expect(text).not.toContain('اتصال');
  });

  it('says the length it was booked for, not the one of its type (B-02-05)', async () => {
    const card = slotCard(1, '10:15');
    const end = new Date(Date.parse(card.start) + 75 * 60_000).toISOString();
    const text = textOf(await openDetail(detailApi('reception', detail({ ...card, end }))));
    expect(text).toContain('استشارة جديدة · 75 د');
    expect(text).toContain('10:15–11:30');
  });

  it('marks an overbooked one and a queue number with its expected time', async () => {
    const over = detail(slotCard(1, '10:15', { overbooked: true }));
    over.history[0] = { ...must(over.history[0], 'created line'), action: 'overbooked' };
    const root = await openDetail(detailApi('reception', over));
    expect(textOf(root)).toContain('إضافي');
    expect(textOf(root)).toContain('حُجز إضافيًا');
    await closePage();
    const queue = await openDetail(detailApi('reception', detail(queueCard(1))));
    expect(textOf(queue)).toContain('الرقم 13');
    expect(textOf(queue)).toContain('متوقَّع نحو 18:36');
  });

  it('a moved queue booking names both numbers in its history', async () => {
    const moved = detail(
      queueCard(1, { queue: { ...must(queueCard(1).queue, 'queue'), number: 5 } }),
    );
    moved.history.unshift({
      at: '2026-12-02T08:05:00.000Z',
      actorName: DESK,
      action: 'rescheduled',
      from: queueCard(1).start,
      fromQueueNumber: 13,
      queueNumber: 5,
      reason: null,
      channel: null,
      ...BY_MEMBER,
    });
    const root = await openDetail(detailApi('reception', moved));
    expect(textOf(root)).toContain('نُقل من الرقم 13 إلى الرقم 5');
  });
});

describe('confirm (improvement 16)', () => {
  it('sends the channel with the updatedAt it read and redraws from the answer', async () => {
    const bench = detailApi();
    const confirmed = detail(SHOWN, {
      status: 'confirmed',
      updatedAt: '2026-12-01T09:00:00.000Z',
      allowed: { ...ALLOW_NONE, reschedule: true, cancel: true },
    });
    confirmed.history.unshift({
      ...must(confirmed.history[0], 'created line'),
      action: 'confirmed',
      channel: 'whatsapp',
    });
    bench.api.answers[CONFIRM] = () => json(200, confirmed);
    const root = await openDetail(bench);
    await click(radioNamed(root, 'واتساب'));
    await click(buttonIn(root, 'تأكيد'));
    await flush(60);
    expect(bench.api.bodies[CONFIRM]?.[0]).toEqual({
      channel: 'whatsapp',
      expectedUpdatedAt: SHOWN.updatedAt,
    });
    expect(textOf(drawer())).toContain('مؤكد');
    expect(textOf(drawer())).toContain(`أُكِّد · واتساب · ${DESK}`);
    expect(
      [...drawer().querySelectorAll('button')].some((b) => b.textContent.trim() === 'تأكيد'),
    ).toBe(false);
    expect(reads(bench)).toBe(1);
  });

  it('stale names who changed it and «تحميل الأحدث» reads it again', async () => {
    const bench = detailApi();
    bench.api.answers[CONFIRM] = () =>
      errorAnswer(409, 'stale', { stale: { updatedAt: SHOWN.updatedAt, updatedByName: DESK } });
    const root = await openDetail(bench);
    await click(buttonIn(root, 'تأكيد'));
    await flush(60);
    expect(textOf(drawer())).toContain(`عدّل ${DESK} هذا الموعد للتو`);
    await click(buttonIn(drawer(), 'تحميل الأحدث'));
    await flush(60);
    expect(reads(bench)).toBe(2);
  });

  it('cancelled, past or already confirmed meanwhile: read again', async () => {
    for (const code of ['appointment_cancelled', 'appointment_past', 'conflict']) {
      const bench = detailApi();
      bench.api.answers[CONFIRM] = () => errorAnswer(409, code);
      const root = await openDetail(bench);
      await click(buttonIn(root, 'تأكيد'));
      await flush(60);
      expect(reads(bench), code).toBe(2);
      await closePage();
    }
  });
});

describe('cancel', () => {
  it('asks one of four reasons, then shows it cancelled with «موعد جديد للمريض»', async () => {
    const bench = detailApi();
    bench.api.answers[CANCEL] = () =>
      json(
        200,
        detail(SHOWN, {
          status: 'cancelled',
          cancelReason: 'clinic',
          cancelledByName: DESK,
          cancelledAt: '2026-12-01T13:20:00.000Z',
          allowed: ALLOW_NONE,
        }),
      );
    const root = await openDetail(bench);
    await click(buttonIn(root, 'إلغاء الموعد'));
    for (const reason of ['طلب المريض', 'العيادة', 'إجازة الطبيب', 'أخرى'])
      radioNamed(drawer(), reason);
    await click(radioNamed(drawer(), 'العيادة'));
    const confirmButtons = [...drawer().querySelectorAll('button')].filter(
      (b) => b.textContent.trim() === 'إلغاء الموعد',
    );
    await click(must(confirmButtons.at(-1), 'the cancel question’s button'));
    await flush(60);
    expect(bench.api.bodies[CANCEL]?.[0]).toEqual({
      reason: 'clinic',
      expectedUpdatedAt: SHOWN.updatedAt,
    });
    expect(textOf(drawer())).toContain('أُلغي هذا الموعد');
    expect(textOf(drawer())).toContain('السبب: العيادة');
    buttonIn(drawer(), 'موعد جديد للمريض');
  });

  it('a past appointment offers cancel only', async () => {
    const past = detail(SHOWN, { allowed: { ...ALLOW_NONE, cancel: true } });
    const root = await openDetail(detailApi('reception', past));
    expect(textOf(root)).toContain('مضى وقت هذا الموعد');
    buttonIn(root, 'إلغاء الموعد');
    expect(textOf(root)).not.toContain('نقل');
  });
});

describe('WhatsApp and the call (improvements 14, 15; OD-158)', () => {
  it('shows the message, then opens WhatsApp with the patient’s phone, no opener', async () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    const bench = detailApi();
    const [mine] = MY_CLINICS.clinics;
    bench.api.answers['/api/me/clinics'] = () =>
      json(200, { clinics: [{ ...mine, tenantId: TENANT }], invitations: [] });
    const root = await openDetail(bench);
    await click(buttonIn(root, 'إرسال عبر واتساب'));
    const text = textOf(drawer());
    expect(text).toContain('رسالة التذكير والتأكيد');
    expect(text).toContain(PATIENT.displayName);
    expect(text).toContain(CLINIC_PHONE);
    // The number is unknown to the reader: the clinic says who writes.
    expect(text).toContain(`معكم ${must(mine).name}.`);
    await click(buttonIn(drawer(), 'فتح واتساب'));
    const [url, target, features] = open.mock.calls[0] ?? [];
    expect(String(url)).toContain(PHONE.replace('+', ''));
    expect(target).toBe('_blank');
    expect(features).toBe('noopener,noreferrer');
  });

  it('calls from a tablet or phone; a reader without the phone gets neither', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: true,
      media: query,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
    const root = await openDetail(detailApi());
    const call = root.querySelector<HTMLAnchorElement>('a[href^="tel:"]');
    expect(call?.getAttribute('href')).toBe(`tel:${PHONE}`);
    await closePage();
    const reader = detail(SHOWN, { allowed: ALLOW_NONE });
    reader.patient = { ...reader.patient, contactPhone: null };
    const ro = await openDetail(detailApi('accountant', reader));
    expect(ro.querySelector('a[href^="tel:"]')).toBeNull();
    expect(textOf(ro)).not.toContain('إرسال عبر واتساب');
    expect(textOf(ro)).toContain('للقراءة فقط');
  });
});

describe('other states', () => {
  it('read only in a support session: no actions', async () => {
    const root = await openDetail(detailApi('support', detail(SHOWN, { allowed: ALLOW_NONE })));
    expect(textOf(root)).toContain('للقراءة فقط');
    expect(textOf(root)).not.toContain('تأكيد');
  });

  it('loading, then not found', async () => {
    const bench = detailApi();
    bench.detail.answer = () => new Promise<Response>(() => undefined);
    const root = await openDetail(bench);
    expect(textOf(root)).toContain('جارٍ فتح الموعد');
    await closePage();
    const gone = detailApi();
    gone.detail.answer = () => errorAnswer(404, 'not_found');
    const missing = await openDetail(gone);
    expect(textOf(missing)).toContain('لا يوجد هذا الموعد');
  });

  it('«نقل» opens the booking Drawer on the same appointment', async () => {
    const root = await openDetail(detailApi());
    await click(buttonIn(root, 'نقل'));
    await flush(120);
    const book = document.querySelector<HTMLElement>('[data-testid="book-form"]');
    expect(book?.textContent).toContain('نقل الموعد');
  });
});
