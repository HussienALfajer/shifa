// The bench of «الدور اليوم» (slice A-05-11): the board on its route `/queue` with the fake API
// answering the A-05 routes from a05-board-support.ts, and the steps a person takes on it (a row's
// or a card's menu, a dialog's button, a key). Synthetic data only.
import { onlineManager } from '@tanstack/react-query';
import { act } from 'react';
import { must } from './a03-support.ts';
import { AID, ROOMS, TENANT } from './a04-support.ts';
import { type A05Role, a05Session, type Today, today } from './a05-board-support.ts';
import { click, flush, type Rendered, renderShell } from './render.tsx';
import { type FakeApi, fakeApi, json, SESSION } from './support.ts';

export const PAGE = '/queue';
export const TODAY = '/api/queue/today';

export interface BoardBench {
  api: FakeApi;
  /** What GET /queue/today answers now (tests change it between reads). */
  day: { answer: () => Response | Promise<Response> };
}

/** The reception device kept on the bench's browser (A-05-13, OD-180: writes need one). */
export const BENCH_DEVICE = { deviceId: AID(200), label: 'استقبال-1' };

export function boardApi(
  role: A05Role = 'reception',
  shown: Today = today(),
  options: { device?: { deviceId: string; label: string } | null } = {},
): BoardBench {
  const api = fakeApi(a05Session(role));
  // The device kept on this browser (null: a first run), bound to the session at the board's open.
  const device = options.device === undefined ? BENCH_DEVICE : options.device;
  const key = `shifa:device:${TENANT}:${SESSION.userId}`;
  if (device) localStorage.setItem(key, JSON.stringify(device));
  else localStorage.removeItem(key);
  api.answers['/api/devices'] = (body) => {
    const sent = body as { deviceId?: string; label: string };
    return json(201, { deviceId: sent.deviceId ?? BENCH_DEVICE.deviceId, label: sent.label });
  };
  const bench: BoardBench = { api, day: { answer: () => json(200, shown) } };
  api.answers[TODAY] = () => bench.day.answer();
  api.answers['/api/scheduling/rooms'] = () => json(200, ROOMS);
  // No Centrifugo behind the fake: the board polls (A-05-05).
  api.answers['/api/realtime/token'] = () =>
    json(503, { error: { code: 'unavailable', message: 'Error' } });
  return bench;
}

let current: Rendered | undefined;

export async function openBoard(bench: BoardBench): Promise<HTMLElement> {
  onlineManager.setOnline(true);
  current = await renderShell('clinic', bench.api, PAGE);
  await flush(150);
  return document.body;
}

export async function closeBoard(): Promise<void> {
  await current?.unmount();
  current = undefined;
}

export const routerOf = () => must(current, 'board').router;

/** GET /queue/today asked again, as after a signal. */
export const readAgain = () =>
  must(current, 'board').queryClient.invalidateQueries({ queryKey: ['clinic', TENANT, 'queue'] });

/** The card of a doctor (its region is named «دور <doctor>»). */
export function cardOf(doctor: string): HTMLElement {
  return must(
    document.querySelector<HTMLElement>(`[data-slot="queue-card"][aria-label="دور ${doctor}"]`),
    `card of ${doctor}`,
  );
}

export function buttonNamed(root: ParentNode, name: string): HTMLButtonElement {
  const found = [...root.querySelectorAll<HTMLButtonElement>('button')].find(
    (b) => b.getAttribute('aria-label') === name || b.textContent.trim() === name,
  );
  return must(found, `button ${name}`);
}

export const hasButton = (root: ParentNode, name: string) =>
  [...root.querySelectorAll<HTMLButtonElement>('button')].some(
    (b) => b.getAttribute('aria-label') === name || b.textContent.trim() === name,
  );

function menuItem(word: string): HTMLElement | undefined {
  return [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find((m) =>
    m.textContent.includes(word),
  );
}

/** Opens the menu named `trigger` and chooses the item holding `item`. */
export async function choose(root: ParentNode, trigger: string, item: string): Promise<void> {
  await click(buttonNamed(root, trigger));
  await flush(40);
  await click(must(menuItem(item), `menu item ${item}`));
  await flush(60);
}

/** Opens the card menu, then its «الغرفة اليوم» submenu, and chooses `room`. */
export async function chooseRoom(doctor: string, room: string): Promise<void> {
  await click(buttonNamed(cardOf(doctor), `إجراءات دور ${doctor}`));
  await flush(40);
  const sub = must(menuItem('الغرفة اليوم'), 'submenu');
  await click(sub);
  await flush(40);
  for (const key of ['ArrowLeft', 'ArrowRight']) {
    if (menuItem(room)) break;
    await act(async () => {
      sub.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
      await Promise.resolve();
    });
    await flush(40);
  }
  await click(must(menuItem(room), `room ${room}`));
  await flush(60);
}

/** The radio whose label holds `word`. */
export function radioWith(root: ParentNode, word: string): HTMLElement {
  const found = [...root.querySelectorAll<HTMLElement>('[role="radio"]')].find((r) =>
    (r.closest('label')?.textContent ?? r.textContent).includes(word),
  );
  return must(found, `radio ${word}`);
}

export const inputIn = (root: ParentNode, selector: string) =>
  must(root.querySelector<HTMLInputElement>(selector), selector);

export const elementIn = (root: ParentNode, selector: string) =>
  must(root.querySelector<HTMLElement>(selector), selector);

/** The open dialog (a Dialog or an AlertDialog). */
export function dialog(): HTMLElement {
  return must(
    document.querySelector<HTMLElement>('[role="dialog"], [role="alertdialog"]'),
    'dialog',
  );
}

export const noDialog = () =>
  document.querySelector('[role="dialog"], [role="alertdialog"]') === null;

export async function pressKey(key: string): Promise<void> {
  await act(async () => {
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
    await Promise.resolve();
  });
  await flush(60);
}

/** The toast region (named «الإشعارات»). */
export const toastRegion = () =>
  must(document.querySelector<HTMLElement>(':not(button)[aria-label="الإشعارات"]'), 'toast region');

/** The text of the toasts on screen. */
export const toasts = () => toastRegion().textContent;

export const bodiesOf = (api: FakeApi, path: string) => api.bodies[`/api${path}`] ?? [];
