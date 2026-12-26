// Slice A-05-14: arrival in A-04's list and detail as the owner approved `A05Arrival` on
// 2026-12-01 (spec A-05 criteria 2, 3, 7, 13, 39; contract section arrival): the list gains the
// arrival column («حضر» for those not arrived, the status with the ticket number, arrival time
// and expected time, the reprint), the detail «حضر», «لم يحضر» asked once and its undo, the
// reprint, the no-show count, a late arrival explained, a booking of another day closed with the
// reason and the two ways out, a done visit reopened, and the history with time, actor and device.
import type { Schemas } from '@shifa/api-client-ts';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { must } from './a03-support.ts';
import { calendarApi, DAY } from './a04-calendar-support.ts';
import {
  closePage,
  detailApi,
  drawer,
  openDetail,
  openPage,
  SHOWN,
} from './a04-detail-support.tsx';
import {
  ALLOW_NONE,
  BY_MEMBER,
  DESK,
  detail,
  OTHER_PATIENT,
  PATIENT,
  queueCard,
  SLOT_DOCTOR,
  STAMP,
  slotCard,
} from './a04-support.ts';
import { calendarDay, queueDoctor, slotDoctor } from './a04-views.ts';
import { at, ticket } from './a05-board-support.ts';
import { click, flush } from './render.tsx';
import { errorAnswer, type FakeApi, json } from './support.ts';

type Detail = Schemas['AppointmentDetail'];

const QUEUE_KEYS = ['queue.view', 'queue.manage', 'queue.call'];
const grant = (api: FakeApi, keys = QUEUE_KEYS) => {
  if (api.session)
    api.session = { ...api.session, permissions: [...api.session.permissions, ...keys] };
};

let printed = 0;
beforeEach(() => {
  printed = 0;
  vi.stubGlobal(
    'print',
    vi.fn(() => {
      printed += 1;
    }),
  );
});
afterEach(async () => {
  await closePage();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const queueOf = (
  n: number,
  arrivedAt: string | null,
  expectedAt: string,
  ahead: number | null,
) => ({
  number: n,
  expectedAt,
  shiftStart: at('09:00'),
  shiftEnd: at('13:00'),
  arrivedAt,
  ahead,
});

const WAITING = slotCard(4, '10:00', {
  status: 'waiting',
  queue: queueOf(14, at('10:26'), at('11:15'), 3),
});
const IN_ROOM = slotCard(5, '10:15', {
  status: 'in_room',
  patient: OTHER_PATIENT,
  queue: queueOf(12, at('10:05'), at('10:31'), null),
});
const NO_SHOW = slotCard(6, '09:30', { status: 'no_show' });
const BOOKED = slotCard(7, '11:15');
const WALK_IN = slotCard(8, '10:41', {
  status: 'waiting',
  source: 'walk_in',
  queue: queueOf(17, at('10:41'), at('11:45'), 4),
});
const Q_WAITING = queueCard(9, {
  status: 'waiting',
  queue: { ...must(queueCard(9).queue, 'queue'), arrivedAt: at('10:20') },
});

function arrivalDay(): Schemas['CalendarDay'] {
  return calendarDay({
    doctors: [
      slotDoctor({ appointments: [NO_SHOW, WAITING, IN_ROOM, WALK_IN, BOOKED] }),
      queueDoctor({
        queues: [
          {
            start: '17:00',
            end: '21:00',
            capacity: 30,
            taken: 12,
            numbers: [
              {
                number: 13,
                appointmentId: Q_WAITING.id,
                patientName: Q_WAITING.patient.displayName,
                overbooked: false,
                expectedAt: Q_WAITING.queue?.expectedAt ?? Q_WAITING.start,
                status: 'waiting',
                source: 'phone',
                approval: null,
                arrivedAt: at('10:20'),
              },
            ],
          },
        ],
      }),
    ],
  });
}

const rowOf = (id: string) =>
  must(
    document.querySelector<HTMLElement>(`[data-slot="record-row"][data-id="${id}"]`),
    `row ${id}`,
  );

function buttonIn(root: ParentNode, name: string): HTMLButtonElement {
  return must(
    [...root.querySelectorAll<HTMLButtonElement>('button')].find(
      (b) => b.getAttribute('aria-label') === name || b.textContent.trim() === name,
    ),
    `button ${name}`,
  );
}
const hasButtonIn = (root: ParentNode, name: string) =>
  [...root.querySelectorAll<HTMLButtonElement>('button')].some(
    (b) => b.getAttribute('aria-label') === name || b.textContent.trim() === name,
  );

async function openList() {
  const bench = calendarApi('reception', arrivalDay());
  grant(bench.api);
  const root = await openPage(bench.api, '/appointments');
  return { bench, root };
}

describe('the list’s arrival column', () => {
  it('draws the status with the ticket number, the arrival and the expected time', async () => {
    await openList();
    const waiting = rowOf(WAITING.id).textContent;
    expect(waiting).toContain('في الانتظار · 14');
    expect(waiting).toContain('حضر 10:26 · ~11:15');
    expect(rowOf(IN_ROOM.id).textContent).toContain('في الغرفة · 12');
    expect(rowOf(NO_SHOW.id).textContent).toContain('لم يحضر');
    expect(rowOf(WALK_IN.id).textContent).toContain('بدون موعد');
    expect(rowOf(BOOKED.id).textContent).toContain('لم يحضر بعد');
    // A queue shift's number with its status and arrival.
    const queued = rowOf(Q_WAITING.id).textContent;
    expect(queued).toContain('في الانتظار');
    expect(queued).toContain('حضر 10:20');
  });

  it('marks arrival from the row and offers the ticket', async () => {
    const { bench } = await openList();
    bench.api.answers[`/api/appointments/${BOOKED.id}/arrive`] = () =>
      json(200, { entry: {}, card: {}, ticket: ticket(18) });
    await click(buttonIn(rowOf(BOOKED.id), 'حضر'));
    await flush(120);
    expect(bench.api.calls).toContain(`POST /api/appointments/${BOOKED.id}/arrive`);
    const body = bench.api.bodies[`/api/appointments/${BOOKED.id}/arrive`]?.[0];
    expect(body).toHaveProperty('commandId');
    const dialog = must(document.querySelector<HTMLElement>('[role="dialog"]'), 'ticket dialog');
    expect(dialog.textContent).toContain('الرقم 18');
    await click(buttonIn(dialog, 'طباعة'));
    expect(printed).toBe(1);
    // The day is read again so the row shows its new state.
    expect(bench.api.requested.filter((r) => r.startsWith(DAY)).length).toBeGreaterThan(1);
  });

  it('binds the device kept here and sends again when refused for want of one (A-05-13)', async () => {
    const { bench } = await openList();
    const session = must(bench.api.session, 'session');
    const device = { deviceId: '5c2e8a10-7d1b-4e7a-9a40-1b2c3d4e5200', label: 'استقبال-1' };
    localStorage.setItem(
      `shifa:device:${session.tenantId ?? ''}:${session.userId}`,
      JSON.stringify(device),
    );
    let tries = 0;
    bench.api.answers[`/api/appointments/${BOOKED.id}/arrive`] = () => {
      tries += 1;
      return tries === 1
        ? errorAnswer(403, 'device_required')
        : json(200, { entry: {}, card: {}, ticket: ticket(18) });
    };
    bench.api.answers['/api/devices'] = (body) => json(201, body);
    await click(buttonIn(rowOf(BOOKED.id), 'حضر'));
    await flush(150);
    localStorage.clear();
    expect(bench.api.bodies['/api/devices']).toEqual([device]);
    expect(tries).toBe(2);
    const sent = bench.api.bodies[`/api/appointments/${BOOKED.id}/arrive`] as {
      commandId: string;
    }[];
    expect(sent[1]?.commandId).not.toBe(sent[0]?.commandId);
    expect(document.querySelector('[role="dialog"]')?.textContent).toContain('الرقم 18');
  });

  it('says why an arrival is refused', async () => {
    const { bench } = await openList();
    bench.api.answers[`/api/appointments/${BOOKED.id}/arrive`] = () =>
      errorAnswer(409, 'outside_arrival_window');
    await click(buttonIn(rowOf(BOOKED.id), 'حضر'));
    await flush(120);
    expect(document.body.textContent).toContain('خارج وقت الفترة');
  });

  it('reprints a waiting patient’s ticket and still opens the detail', async () => {
    const { bench } = await openList();
    bench.api.answers[`/api/queue/entries/${WAITING.id}/ticket`] = () =>
      json(200, ticket(14, { copy: true }));
    await click(buttonIn(rowOf(WAITING.id), `إعادة طباعة تذكرة ${WAITING.patient.displayName}`));
    await flush(80);
    expect(printed).toBe(1);
    await click(buttonIn(rowOf(WAITING.id), `تفاصيل موعد ${WAITING.patient.displayName}`));
    await flush(120);
    expect(bench.api.calls).toContain(`GET /api/appointments/${WAITING.id}`);
  });

  it('offers no «حضر» to a member without queue.manage, nor on another day', async () => {
    const bench = calendarApi('accountant', arrivalDay());
    await openPage(bench.api, '/appointments');
    expect(hasButtonIn(rowOf(BOOKED.id), 'حضر')).toBe(false);
    await closePage();
    const other = calendarApi('reception', { ...arrivalDay(), today: false });
    grant(other.api);
    await openPage(other.api, '/appointments');
    expect(hasButtonIn(rowOf(BOOKED.id), 'حضر')).toBe(false);
  });
});

const ARRIVE_ALL = { ...ALLOW_NONE, arrive: true, noShow: true };

function detailBench(d: Detail, keys = QUEUE_KEYS) {
  const bench = detailApi('reception', d);
  grant(bench.api, keys);
  return bench;
}

const history = (
  action: Schemas['AppointmentHistoryEntry']['action'],
  extra: Partial<Schemas['AppointmentHistoryEntry']> = {},
): Schemas['AppointmentHistoryEntry'] => ({
  at: STAMP,
  actorName: DESK,
  action,
  from: null,
  fromQueueNumber: null,
  queueNumber: null,
  reason: null,
  channel: null,
  ...BY_MEMBER,
  ...extra,
});

describe('the detail', () => {
  it('a booked appointment of today: «حضر» with the ticket, and «لم يحضر» asked once', async () => {
    const d = detail(SHOWN, {
      allowed: { ...ARRIVE_ALL, confirm: true, cancel: true, reschedule: true },
      patient: { ...detail(SHOWN).patient, noShowCount: 2 },
    });
    const bench = detailBench(d);
    bench.api.answers[`/api/appointments/${SHOWN.id}/arrive`] = () =>
      json(200, { entry: {}, card: {}, ticket: ticket(15) });
    bench.api.answers[`/api/appointments/${SHOWN.id}/no-show`] = () =>
      json(200, { entry: {}, card: {} });
    const root = await openDetail(bench);
    expect(root.textContent).toContain('لم يحضر مرتين');
    await click(buttonIn(root, 'لم يحضر'));
    await flush(40);
    expect(document.body.textContent).toContain(`تسجيل ${PATIENT.displayName} «لم يحضر»؟`);
    expect(bench.api.calls).not.toContain(`POST /api/appointments/${SHOWN.id}/no-show`);
    await click(buttonIn(drawer(), 'تأكيد: لم يحضر'));
    await flush(120);
    expect(bench.api.calls).toContain(`POST /api/appointments/${SHOWN.id}/no-show`);
    // Every change reads the detail again.
    const reads = bench.api.calls.filter((c) => c === `GET /api/appointments/${SHOWN.id}`).length;
    expect(reads).toBeGreaterThan(1);

    await click(buttonIn(drawer(), 'حضر'));
    await flush(120);
    expect(bench.api.calls).toContain(`POST /api/appointments/${SHOWN.id}/arrive`);
    expect(document.body.textContent).toContain('الرقم 15');
  });

  it('says why «لم يحضر» is refused once the doctor wrote', async () => {
    const bench = detailBench(detail(SHOWN, { allowed: { ...ARRIVE_ALL } }));
    bench.api.answers[`/api/appointments/${SHOWN.id}/no-show`] = () =>
      errorAnswer(409, 'visit_written');
    await click(buttonIn(await openDetail(bench), 'لم يحضر'));
    await flush(40);
    await click(buttonIn(drawer(), 'تأكيد: لم يحضر'));
    await flush(120);
    const said = document.body.textContent;
    expect(said).toContain(`كتب الطبيب في زيارة ${PATIENT.displayName}`);
    expect(said).toContain(`حين تفرغ الغرفة: «نادِ ${PATIENT.displayName} الآن»`);
  });

  it('a waiting patient: the number, the place and expected time, the reprint and the history', async () => {
    const card = slotCard(1, '10:00', {
      status: 'waiting',
      queue: queueOf(14, at('10:26'), at('11:15'), 3),
    });
    const d = detail(card, {
      allowed: { ...ALLOW_NONE },
      history: [
        history('arrived', {
          at: at('10:26'),
          ticketNumber: 14,
          deviceLabel: 'استقبال-1',
        }),
        history('called', {
          at: at('10:31'),
          actorName: SLOT_DOCTOR.name,
          ticketNumber: 14,
          deviceLabel: 'لوحي العيادة 3',
          deviceTime: at('10:20'),
        }),
        history('no_show', { at: at('14:00'), actorName: null, actorKind: 'system' }),
      ],
    });
    const bench = detailBench(d);
    bench.api.answers[`/api/queue/entries/${card.id}/ticket`] = () =>
      json(200, ticket(14, { copy: true }));
    const root = await openDetail(bench, card.id);
    const text = root.textContent;
    expect(text).toContain('في الانتظار · الرقم 14');
    expect(text).toContain('قبله 3 · متوقَّع نحو 11:15');
    expect(text).toContain(`حضر · ${DESK} · الرقم 14`);
    expect(text).toContain('استقبال-1');
    expect(text).toContain(`دخل الغرفة · ${SLOT_DOCTOR.name} · الرقم 14`);
    expect(text).toContain('لوحي العيادة 3');
    expect(text).toContain('وقت الجهاز 10:20');
    expect(text).toContain('لم يحضر · تلقائيًا بعد انتهاء الفترة');
    expect(text).toContain('النظام');
    await click(buttonIn(root, 'إعادة طباعة التذكرة'));
    await flush(80);
    expect(printed).toBe(1);
    expect(hasButtonIn(root, 'حضر')).toBe(false);
  });

  it('a waiting patient who left: «لم يحضر», asked once', async () => {
    const card = slotCard(1, '10:00', {
      status: 'waiting',
      queue: queueOf(14, at('10:26'), at('11:15'), 3),
    });
    const bench = detailBench(detail(card, { allowed: { ...ALLOW_NONE, noShow: true } }));
    bench.api.answers[`/api/appointments/${card.id}/no-show`] = () =>
      json(200, { entry: {}, card: {} });
    const root = await openDetail(bench, card.id);
    await click(buttonIn(root, 'لم يحضر'));
    await flush(40);
    expect(drawer().textContent).toContain('سُجّل الحضور، ثم كانت المغادرة قبل الدور.');
    await click(buttonIn(drawer(), 'تأكيد: لم يحضر'));
    await flush(120);
    expect(bench.api.calls).toContain(`POST /api/appointments/${card.id}/no-show`);
  });

  it('explains an arrival more than 10 minutes late', async () => {
    const card = slotCard(1, '10:00', {
      status: 'waiting',
      queue: queueOf(14, at('10:26'), at('11:15'), 3),
    });
    const root = await openDetail(
      detailBench(detail(card, { allowed: { ...ALLOW_NONE }, lateArrival: { minutes: 26 } })),
      card.id,
    );
    expect(root.textContent).toContain('حضر بعد موعده بـ 26 دقيقة');
    expect(root.textContent).toContain('موعده 10:00 وحضر 10:26');
  });

  it('a no-show today: «حضر الآن» undoes it', async () => {
    const card = slotCard(1, '10:15', { status: 'no_show' });
    const bench = detailBench(
      detail(card, {
        allowed: { ...ALLOW_NONE, arrive: true },
        patient: { ...detail(card).patient, noShowCount: 3 },
      }),
    );
    bench.api.answers[`/api/appointments/${card.id}/arrive`] = () =>
      json(200, { entry: {}, card: {}, ticket: ticket(16) });
    const root = await openDetail(bench, card.id);
    expect(root.textContent).toContain('لم يحضر 3 مرات');
    await click(buttonIn(root, 'حضر الآن (تراجع عن «لم يحضر»)'));
    await flush(120);
    expect(bench.api.calls).toContain(`POST /api/appointments/${card.id}/arrive`);
  });

  it('a booking of another day: «حضر» and «لم يحضر» closed with the reason and the ways out', async () => {
    const d = detail(SHOWN, {
      allowed: { ...ALLOW_NONE, reschedule: true, cancel: true },
      dayRefusal: 'not_today',
    });
    const root = await openDetail(detailBench(d));
    expect(root.textContent).toContain('«حضر» يُسجَّل في يوم الموعد فقط');
    expect(root.textContent).toContain('مراجع بدون موعد');
    expect(buttonIn(root, 'حضر').disabled).toBe(true);
    expect(buttonIn(root, 'لم يحضر').disabled).toBe(true);
  });

  it('a done visit today: «تراجع: أعِده إلى الغرفة»', async () => {
    const card = slotCard(1, '09:15', {
      status: 'done',
      queue: queueOf(3, at('09:08'), at('09:15'), null),
    });
    const bench = detailBench(detail(card, { allowed: { ...ALLOW_NONE } }));
    bench.api.answers[`/api/queue/entries/${card.id}/reopen`] = () => json(200, { card: {} });
    const root = await openDetail(bench, card.id);
    await click(buttonIn(root, 'تراجع: أعِده إلى الغرفة'));
    await flush(120);
    expect(bench.api.calls).toContain(`POST /api/queue/entries/${card.id}/reopen`);
  });

  it('shows no queue actions without queue.manage', async () => {
    const d = detail(SHOWN, { allowed: { ...ARRIVE_ALL } });
    const root = await openDetail(detailBench(d, []));
    expect(hasButtonIn(root, 'حضر')).toBe(false);
    expect(hasButtonIn(root, 'لم يحضر')).toBe(false);
  });
});
