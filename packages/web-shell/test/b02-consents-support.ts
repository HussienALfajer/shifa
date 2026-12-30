// What the tests of the consents do on the screen (slice B-02-10): the visit with its plans, its teeth and
// the consents, the end of a long text reached, and the box signed.
import type { Schemas } from '@shifa/api-client-ts';
import { vi } from 'vitest';
import { must } from './a03-support.ts';
import { dialog, one, openPage } from './a05d-support.ts';
import type { FileServer } from './a07-files-support.ts';
import { VISIT_PAGE, type Visit, visit as visitOf } from './a07-visit-support.ts';
import { pressIn } from './b01-teeth-support.ts';
import { type FakeConsents, withConsents } from './b02-consents-server.ts';
import type { FakePlans } from './b02-plans-server.ts';
import { goTo, plansApi, plansOn, seen } from './b02-plans-support.ts';
import { flush } from './render.tsx';
import type { FakeApi } from './support.ts';

/** The visit of the dentist at «الخطط». */
export async function openConsents(
  server: FakeConsents,
  {
    plans = plansOn(),
    visit = {},
    files = null,
  }: { plans?: FakePlans; visit?: Partial<Visit>; files?: FileServer | null } = {},
): Promise<FakeApi> {
  const patient = { ...visitOf().patient, sex: 'male' as const, ...visit.patient };
  const under = plansApi(plans, { ...visit, patient });
  const { fetch } = under;
  if (files !== null)
    under.fetch = async (request) => (await files.answer(request)) ?? fetch(request);
  const api = withConsents(under, server);
  await openPage(api, VISIT_PAGE);
  await goTo('الخطط');
  return api;
}
export const online = (on: boolean) => {
  Object.defineProperty(navigator, 'onLine', { configurable: true, value: on });
  window.dispatchEvent(new Event(on ? 'online' : 'offline'));
};
export const card = () => one('[data-testid="consents"]');
export const cardWords = () => seen(card().textContent);
export const consentRows = () =>
  [...card().querySelectorAll<HTMLElement>('[data-testid="consent-row"]')].map((r) =>
    seen(r.textContent),
  );
export const inCard = async (name: string) => {
  await pressIn(card(), name);
  await flush(60);
};
export const asks = () => seen(dialog().textContent);
export const inAsk = async (name: string) => {
  await pressIn(dialog(), name);
  await flush(80);
};
/** The page the patient holds; nothing of the clinic is beside it. */
export const patientPage = () => seen(one('main').textContent);

/** The end of the text comes into sight when the test says. */
export function scrolling() {
  const watchers = new Set<(all: { isIntersecting: boolean }[]) => void>();
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      readonly #see: (all: { isIntersecting: boolean }[]) => void;
      constructor(see: (all: { isIntersecting: boolean }[]) => void) {
        this.#see = see;
      }
      observe() {
        watchers.add(this.#see);
      }
      unobserve() {
        watchers.delete(this.#see);
      }
      disconnect() {
        watchers.delete(this.#see);
      }
    },
  );
  vi.stubGlobal('scrollTo', () => undefined);
  return {
    toEnd: async () => {
      for (const see of [...watchers]) see([{ isIntersecting: true }]);
      await flush(20);
    },
  };
}
/** The box of a signature, signed as with a finger; `short`: a dot. */
export async function draw(root: ParentNode, short = false): Promise<void> {
  const pad = must(root.querySelector<SVGElement>('svg[role="img"]'), 'a pad');
  const box = { left: 0, top: 0, width: 600, height: 180, right: 600, bottom: 180, x: 0, y: 0 };
  pad.getBoundingClientRect = () => ({ ...box, toJSON: () => box });
  const move = (kind: string, x: number, y: number) =>
    pad.dispatchEvent(
      new PointerEvent(kind, {
        ...{ clientX: x, clientY: y, pointerId: 1, button: 0, buttons: 1, isPrimary: true },
        bubbles: true,
      }),
    );
  move('pointerdown', 100, 90);
  for (let i = 1; i <= (short ? 2 : 20); i += 1)
    move('pointermove', 100 + i * 10, 90 + (i % 4) * 9);
  move('pointerup', short ? 120 : 300, 90);
  await flush(20);
}
export type Kin = Schemas['SignerRelation'];
