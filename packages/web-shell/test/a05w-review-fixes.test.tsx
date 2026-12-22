// Slice A-05-14 review: one print sheet prints at a time (B1), no reopen of a visit done on another
// day (B2), a double «حضر» in the list is one arrival (N3), and the device's own clock in the
// history with its date when the day differs (N4).
import type { Schemas } from '@shifa/api-client-ts';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { must } from './a03-support.ts';
import { calendarApi } from './a04-calendar-support.ts';
import { closePage, detailApi, openDetail, openPage } from './a04-detail-support.tsx';
import { ALLOW_NONE, BY_MEMBER, DESK, detail, slotCard } from './a04-support.ts';
import { calendarDay, slotDoctor } from './a04-views.ts';
import { buttonNamed, closeBoard, openBoard } from './a05-board-bench.tsx';
import { at, ticket } from './a05-board-support.ts';
import { until } from './a05o-bench.tsx';
import { walkInApi } from './a05w-support.ts';
import { click, field, flush, type } from './render.tsx';
import { errorAnswer, json } from './support.ts';

const QUEUE_KEYS = ['queue.view', 'queue.manage', 'queue.call'];

beforeEach(() => {
  vi.stubGlobal('print', vi.fn());
});
afterEach(async () => {
  await closePage();
  vi.unstubAllGlobals();
});

const button = (root: ParentNode, name: string) =>
  [...root.querySelectorAll<HTMLButtonElement>('button')].find(
    (b) => b.getAttribute('aria-label') === name || b.textContent.trim() === name,
  );

function benchFor(d: Schemas['AppointmentDetail']) {
  const bench = detailApi('reception', d);
  const session = bench.api.session;
  if (session)
    bench.api.session = { ...session, permissions: [...session.permissions, ...QUEUE_KEYS] };
  return bench;
}

describe('the detail', () => {
  it('offers no reopen for a visit done on another day', async () => {
    const card = slotCard(1, '09:15', { status: 'done' });
    const root = await openDetail(
      benchFor(detail(card, { allowed: { ...ALLOW_NONE }, dayRefusal: 'not_today' })),
      card.id,
    );
    expect(button(root, 'تراجع: أعِده إلى الغرفة')).toBeUndefined();
  });

  it('shows the device’s clock with its date when it is another day', async () => {
    const card = slotCard(1, '10:00', { status: 'waiting' });
    const history: Schemas['AppointmentHistoryEntry'] = {
      at: at('10:26'),
      actorName: DESK,
      action: 'arrived',
      from: null,
      fromQueueNumber: null,
      queueNumber: null,
      reason: null,
      channel: null,
      ...BY_MEMBER,
      deviceLabel: 'استقبال-1',
      deviceTime: '2026-12-02T07:20:00.000Z',
      ticketNumber: 14,
    };
    const root = await openDetail(
      benchFor(detail(card, { allowed: { ...ALLOW_NONE }, history: [history] })),
      card.id,
    );
    expect(root.textContent).toContain('وقت الجهاز 02/12/2026 10:20');
  });
});

describe('the walk-in', () => {
  it('says the earlier press may have been saved on 409 command_id_taken', async () => {
    const bench = walkInApi();
    bench.add.answer = () => errorAnswer(409, 'command_id_taken');
    const root = await openBoard(bench);
    await click(buttonNamed(root, 'مراجع بدون موعد'));
    await flush(120);
    const drawer = must(
      document.querySelector<HTMLElement>('[data-testid="queue-walk-in"]'),
      'drawer',
    );
    await type(field(drawer, 'ابحث عن المريض'), '8512');
    await flush(400);
    const results = must(drawer.querySelector('[aria-label="نتائج البحث"]'), 'results');
    await click(buttonNamed(results, 'اختيار'));
    await flush(60);
    await click(buttonNamed(drawer, 'إضافة دون طباعة'));
    await flush(120);
    expect(drawer.textContent).toContain('ربما حُفظت الإضافة السابقة');
    await closeBoard();
  });
});

describe('the list', () => {
  it('sends one arrival for a double «حضر», and keeps one print sheet printing', async () => {
    const booked = slotCard(7, '11:15');
    const bench = calendarApi(
      'reception',
      calendarDay({ doctors: [slotDoctor({ appointments: [booked] })] }),
    );
    const session = bench.api.session;
    if (session)
      bench.api.session = { ...session, permissions: [...session.permissions, ...QUEUE_KEYS] };
    bench.api.answers[`/api/appointments/${booked.id}/arrive`] = async () => {
      await new Promise((r) => setTimeout(r, 50));
      return json(200, { entry: {}, card: {}, ticket: ticket(18) });
    };
    await openPage(bench.api, '/appointments');
    const row = must(
      document.querySelector<HTMLElement>(`[data-slot="record-row"][data-id="${booked.id}"]`),
      'row',
    );
    const arrive = must(button(row, 'حضر'), 'حضر');
    arrive.click();
    arrive.click();
    await until(() => document.querySelector('[role="dialog"]') !== null, 'the ticket');
    expect(bench.api.calls.filter((c) => c.endsWith('/arrive'))).toHaveLength(1);
    const dialog = must(document.querySelector<HTMLElement>('[role="dialog"]'), 'ticket');
    await click(must(button(dialog, 'طباعة'), 'طباعة'));
    const roots = [...document.querySelectorAll<HTMLElement>('[data-print-root]')];
    expect(roots.length).toBeGreaterThan(0);
    // The body names the sheet printing now; every other sheet hides itself on paper.
    expect(roots.map((r) => r.getAttribute('data-print-root'))).toContain(
      document.body.getAttribute('data-printing'),
    );
  });
});
