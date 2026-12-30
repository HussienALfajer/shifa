// The audit of B-02 (OD-180; spec B-02b criterion 9): money of a plan, a review or a stop is written from
// a registered device. A kept one is bound to a new session silently; with none, the refusal says to open
// «الدور اليوم», and the board asks there whatever page was opened before it.
import { act } from 'react';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { keepDevice } from '../src/offline/device.ts';
import { ROOMS } from './a04-support.ts';
import { buttonNamed, dialog, noDialog, TODAY } from './a05-board-bench.tsx';
import { today } from './a05-board-support.ts';
import { DEVICE } from './a05o-support.ts';
import { closePage, routerOf, TENANT } from './a06-support.ts';
import { DONE, openReviews, REVIEWS_API, reviewsApi, rowsShown } from './b02-reviews-support.ts';
import { click, flush } from './render.tsx';
import { errorAnswer, json } from './support.ts';

const DEVICES = '/api/devices';
const ADD = 'أضف 108 دولار إلى الحساب، تاج زيركون، 46';

beforeEach(() => {
  localStorage.clear();
});
afterEach(async () => {
  await closePage();
  localStorage.clear();
});

/** The list on a session with no device bound to it until POST /devices. */
function unbound() {
  const api = reviewsApi();
  const path = `${REVIEWS_API}/${DONE.id}/end`;
  const answer = api.answers[path];
  const sent: { commandId: string }[] = [];
  let isBound = false;
  api.answers[DEVICES] = (body) => {
    isBound = true;
    return json(201, { deviceId: DEVICE, label: (body as { label: string }).label });
  };
  api.answers[path] = (body, url) => {
    sent.push(body as { commandId: string });
    return isBound && answer ? answer(body, url) : errorAnswer(403, 'device_required');
  };
  // The board behind it: an empty day.
  api.answers[TODAY] = () => json(200, { ...today(), doctors: [] });
  api.answers['/api/scheduling/rooms'] = () => json(200, ROOMS);
  return { api, sent };
}
const go = async (to: string) => {
  await act(() => routerOf().navigate({ to }));
  await flush(150);
};
const press = async (name: string) => {
  await click(buttonNamed(document, name));
  await flush(100);
};

it('the device kept here is bound, and the press is sent once more by itself', async () => {
  const { api, sent } = unbound();
  const owner = { tenantId: TENANT, userId: api.session?.userId ?? '' };
  keepDevice(owner, { deviceId: DEVICE, label: 'استقبال-1' });
  await openReviews(api);
  await press(ADD);
  expect(sent).toHaveLength(2);
  expect(rowsShown()).toHaveLength(3);
});

it('with none kept it says where to register one, and the board asks', async () => {
  const { api, sent } = unbound();
  await openReviews(api);
  await press(ADD);
  expect(sent).toHaveLength(1);
  expect(rowsShown()).toHaveLength(4);
  expect(document.body.textContent).toContain('افتح «الدور اليوم» على هذا الجهاز وسجّله');
  // The billing home looks for a kept device too, and asks nothing.
  await go('/billing');
  expect(noDialog()).toBe(true);
  await go('/queue');
  expect(dialog().textContent).toContain('تسجيل هذا الجهاز');
});

it('«لاحقًا» is for the session, until a write of money needs the device', async () => {
  const { api } = unbound();
  await openReviews(api);
  await go('/queue');
  await click(buttonNamed(dialog(), 'لاحقًا'));
  await flush(100);
  await go('/billing/reviews');
  await go('/queue');
  expect(noDialog()).toBe(true);
  await go('/billing/reviews');
  await press(ADD);
  await go('/queue');
  expect(dialog().textContent).toContain('تسجيل هذا الجهاز');
});
