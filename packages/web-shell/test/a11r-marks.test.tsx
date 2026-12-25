// Slice A-11a-05: the marks of online bookings, as the owner approved `A11Marks` (spec A-11a criteria
// 11, 12, 34, 36, 40, 60): the day list, the detail, the chart and the bell.
import type { Schemas } from '@shifa/api-client-ts';
import { afterEach, describe, expect, it } from 'vitest';
import { chart, ID as PID } from './a03-support.ts';
import { calendarApi, DAY } from './a04-calendar-support.ts';
import {
  chartApi,
  closePage as closeDetail,
  detailApi,
  openPage as openAt,
  openDetail,
} from './a04-detail-support.tsx';
import { AID, SLOT_DOCTOR, slotCard } from './a04-support.ts';
import { calendarDay, slotDoctor } from './a04-views.ts';
import {
  bodiesOf,
  buttonNamed,
  closePage,
  dialog,
  hasButton,
  one,
  openPage,
  routerOf,
} from './a05d-support.ts';
import { notice, receptionApi } from './a09-reception-support.ts';
import { ahead, ID } from './a09-support.ts';
import { charts, onlineDetail, similarPath } from './a11r-support.ts';
import { click, flush } from './render.tsx';
import { json } from './support.ts';

afterEach(async () => {
  await closePage();
  await closeDetail();
});

const waiting = { decideBy: ahead(35), moveOf: null };
const online = slotCard(1, '10:15', { source: 'web', approval: waiting });
const rowNamed = (title: string) => {
  const row = [...document.querySelectorAll<HTMLElement>('[data-slot="record-row"]')].find((r) =>
    r.textContent.includes(title),
  );
  if (!row) throw new Error(`no row ${title}`);
  return row;
};
const hold = (until = ahead(4)): Schemas['OnlineHold'] => ({
  doctorId: SLOT_DOCTOR.memberId,
  startsAt: slotCard(2, '11:30').start,
  endsAt: slotCard(2, '11:30').end,
  until,
});

async function openDay(day: Partial<Schemas['CalendarDay']>, keys: string[] = ['queue.manage']) {
  const bench = calendarApi('reception', calendarDay(day));
  bench.api.session?.permissions.push(...keys);
  await openAt(bench.api, '/appointments');
  return bench;
}

describe('the day list', () => {
  it('marks an online booking, and offers no «حضر» while it waits', async () => {
    const plain = slotCard(3, '12:00', { patient: { ...online.patient, displayName: 'سواه' } });
    await openDay({
      doctors: [slotDoctor({ appointments: [{ ...online, similar: true }, plain] })],
    });
    const row = rowNamed(online.patient.displayName);
    expect(row.textContent).toContain('ويب');
    expect(row.textContent).toContain('ملف مشابه');
    expect(row.textContent).toContain('ينتظر موافقتك');
    expect(hasButton(row, 'حضر')).toBe(false);
    expect(hasButton(rowNamed('سواه'), 'حضر')).toBe(true);
  });

  it('shows a time being booked online, and books over it', async () => {
    await openDay({ holds: [hold()] });
    const row = rowNamed('يُحجز الآن من الإنترنت');
    expect(row.textContent).toContain('11:30');
    expect(row.textContent).toContain('حتى ');
    await click(buttonNamed(row, 'احجزه لمريض'));
    await flush(80);
    expect(document.body.textContent).toContain('موعد جديد');
  });

  it('drops a held time that reception booked over', async () => {
    await openDay({
      doctors: [slotDoctor({ appointments: [slotCard(3, '11:30')] })],
      holds: [hold()],
    });
    expect(document.body.textContent).not.toContain('يُحجز الآن من الإنترنت');
  });

  it('drops a held time once it ended', async () => {
    const bench = await openDay({ holds: [hold(ahead(-1))] });
    expect(bench.api.calls).toContain(`GET ${DAY}`);
    expect(document.body.textContent).not.toContain('يُحجز الآن من الإنترنت');
  });
});

describe('the appointment', () => {
  const decider = (shown = onlineDetail()) => {
    const bench = detailApi('reception', shown);
    bench.api.session?.permissions.push('booking.requests.decide', 'queue.manage');
    return bench;
  };

  it('says where it came from, the price they saw, and where it is answered', async () => {
    const drawer = await openDetail(decider());
    const said = drawer.textContent;
    expect(said).toContain('ينتظر هذا الحجز موافقتك.');
    expect(said).toContain('ويب');
    expect(said).toContain('حجز المريض لنفسه، ورقمه مثبت بواتساب');
    expect(said).toContain('150,000');
    expect(said).toContain('كما رآه المريض عند الحجز');
    expect(said).toContain('في العيادة ملف يشبهه: 10187.');
    expect(said).toContain('غيابان دون إلغاء');
    expect(hasButton(drawer, 'حضر')).toBe(false);
    expect(one('a[href="/appointments/requests"]', drawer).textContent).toBe('افتح طلبات الحجز');
  });

  it('joins from here, and reads the appointment again', async () => {
    const bench = decider();
    const { id } = onlineDetail().patient;
    bench.api.answers[similarPath(id)] = () => json(200, charts());
    bench.api.answers[`/api/booking/online-patients/${id}/join`] = () => {
      bench.detail.answer = () => json(200, onlineDetail({ similar: null }));
      return json(200, { patientId: AID(700), appointments: [online] });
    };
    const drawer = await openDetail(bench);
    await click(buttonNamed(drawer, 'قارن الملفين'));
    await flush(80);
    await click(buttonNamed(document, 'ضُمّ إلى ملف 10187'));
    await flush(120);
    expect(document.body.textContent).toContain('ضُمّ الموعد إلى ملف 10187.');
    expect(document.body.textContent).not.toContain('في العيادة ملف يشبهه');
  });

  it('tells a member who does not answer requests that reception does', async () => {
    const drawer = await openDetail(detailApi('doctor', onlineDetail({ similar: null })));
    expect(drawer.textContent).toContain('ينتظر هذا الحجز موافقة الاستقبال.');
    expect(drawer.querySelector('a[href="/appointments/requests"]')).toBeNull();
  });

  it('names the reason of a refusal and a family booking', async () => {
    const shown = onlineDetail({
      approval: null,
      similar: null,
      status: 'cancelled',
      declineReason: 'call_us',
      online: {
        bookedFor: 'family',
        bookerName: 'سمر',
        phoneVerified: false,
        shownFee: { kind: 'at_clinic' },
      },
    });
    const drawer = await openDetail(decider(shown));
    expect(drawer.textContent).toContain('حجزه له سمر');
    expect(drawer.textContent).toContain('السعر في العيادة');
    expect(drawer.textContent).toContain('نحتاج أن نكلمك أولًا، اتصل بنا');
  });
});

describe('the chart', () => {
  const page = `/patients/${PID(43)}`;
  const api = (extra: Parameters<typeof chart>[0], keys = ['booking.requests.decide']) => {
    const fake = chartApi();
    fake.session?.permissions.push(...keys);
    fake.answers[`/api/patients/${PID(43)}`] = () => json(200, chart(extra));
    return fake;
  };

  it('says it came from the internet and which chart it is like', async () => {
    await openAt(
      api({ origin: 'online', similar: { patientId: AID(700), fileNumber: 10187, noShows: 0 } }),
      page,
    );
    const said = document.body.textContent;
    expect(said).toContain('من الإنترنت');
    expect(said).toContain('هذا الملف يشبه ملف 10187.');
    expect(hasButton(document, 'قارن الملفين')).toBe(true);
  });

  it('stops booking online after one question, and allows it again at once', async () => {
    const fake = api({ noShowCount: 4 });
    const put = `/api/patients/${PID(43)}/online-booking`;
    fake.answers[put] = (body) => {
      const { blocked } = body as { blocked: boolean };
      return json(
        200,
        chart({
          noShowCount: 4,
          onlineBlocked: blocked ? { at: ahead(0), byName: 'هالة' } : null,
        }),
      );
    };
    await openAt(fake, page);
    expect(document.body.textContent).toContain('4 مرات غياب دون إلغاء');
    const toggle = () => {
      const found = [...document.querySelectorAll<HTMLElement>('[role="switch"]')].find((s) =>
        (s.parentElement?.textContent ?? '').includes('مسموح بالحجز عبر الإنترنت'),
      );
      if (!found) throw new Error('no switch');
      return found;
    };
    await click(toggle());
    await flush(60);
    expect(bodiesOf(fake, `/patients/${PID(43)}/online-booking`)).toHaveLength(0);
    await click(buttonNamed(dialog(), 'أوقفه له'));
    await flush(80);
    expect(document.body.textContent).toContain('لا يحجز عبر الإنترنت');
    expect(document.body.textContent).toContain('أوقفه هالة');
    await click(toggle());
    await flush(80);
    expect(document.body.textContent).not.toContain('لا يحجز عبر الإنترنت');
    expect(bodiesOf(fake, `/patients/${PID(43)}/online-booking`)).toEqual([
      expect.objectContaining({ blocked: true }),
      expect.objectContaining({ blocked: false }),
    ]);
  });

  it('has no such card for a member who does not answer requests', async () => {
    await openAt(api({}, []), page);
    expect(document.body.textContent).not.toContain('مسموح بالحجز عبر الإنترنت');
  });
});

describe('the bell', () => {
  it('leads each online notice where it is dealt with', async () => {
    const api = receptionApi('reception', ['appointments.view', 'booking.requests.decide']);
    const alone = notice(80, { kind: 'online_booking' });
    const items = [
      alone,
      notice(81, { kind: 'online_booking', count: 3, subject: null }),
      notice(82, { kind: 'booking_request' }),
      notice(83, { kind: 'online_move' }),
      notice(84, { kind: 'online_cancel' }),
      notice(85, { kind: 'verification_decided', subject: null, branchId: null }),
      notice(86, { kind: 'licence_ending', subject: null, branchId: null }),
    ];
    api.answers['/api/me/notices'] = () => json(200, { items, nextCursor: null });
    api.answers['/api/me/notices/count'] = () => json(200, { unread: 7 });
    api.answers['/api/me/notices/read'] = () => json(200, { unread: 0 });
    await openPage(api, '/account');
    await click(one('[data-slot="notice-bell"] button'));
    await flush(80);
    const panel = one('[data-testid="notices"]');
    const name = alone.subject?.patientName ?? '';
    for (const words of [
      `حجز جديد من الإنترنت: ${name}`,
      '3 حجوزات جديدة من الإنترنت',
      `طلب حجز ينتظر الموافقة: ${name}`,
      `المريض نقل موعده: ${name}`,
      `المريض ألغى موعده: ${name}`,
      'صدر القرار في طلب توثيقك',
      'اقترب انتهاء ترخيصك',
    ]) {
      expect(panel.textContent).toContain(words);
    }
    const links = [...panel.querySelectorAll('a')].map((a) => a.getAttribute('href'));
    expect(links).toEqual([
      '/appointments',
      '/appointments',
      '/appointments/requests',
      '/appointments',
      '/appointments',
      '/account/verification',
      '/account/verification',
    ]);
    await click(one('a[href="/appointments/requests"]', panel));
    await flush(80);
    expect(routerOf().state.location.pathname).toBe('/appointments/requests');
    expect(bodiesOf(api, '/me/notices/read')).toEqual([{ ids: [ID(82)] }]);
  });
});
