// Slice A-06-10 checkpoint 3: A-04's type form shows the type's default service (analysis 2 item
// 3; SCH-05): read only, by name, with the link to «الأسعار والخدمات», for a member who sets up
// billing; nothing, and no billing read, for one who does not.
import { afterEach, describe, expect, it } from 'vitest';
import { setupApi, TYPES, TYPES_PAGE } from './a04s-setup-support.ts';
import { must, open } from './a04s-support.ts';
import { click, flush, type Rendered } from './render.tsx';
import { json } from './support.ts';

let shown: Rendered | undefined;
afterEach(async () => {
  await shown?.unmount();
  shown = undefined;
});

const SERVICE_ID = '6c1d2e3f-4a5b-4c6d-8e7f-9a0b1c2d3e11';
const first = must(TYPES[0]);
const linked = TYPES.map((t, i) => (i === 0 ? { ...t, defaultServiceId: SERVICE_ID } : t));
const form = () => must(document.querySelector<HTMLElement>('[data-testid="type-form"]'), 'form');
const edit = (name: string) =>
  must(
    document.querySelector<HTMLButtonElement>(`button[aria-label="تعديل «${name}»"]`),
    `edit ${name}`,
  );

function api(withBilling: boolean) {
  const a = setupApi('owner');
  if (withBilling && a.session) {
    a.session = {
      ...a.session,
      permissions: [...a.session.permissions, 'billing.view', 'billing.setup.manage'],
    };
  }
  const list = a.answers['/api/scheduling/appointment-types'];
  a.answers['/api/scheduling/appointment-types'] = (body, url) =>
    body === undefined && url.searchParams.get('archived') !== 'true'
      ? json(200, { items: linked, counts: { active: linked.length, archived: 1 } })
      : must(list)(body, url);
  a.answers[`/api/billing/services/${SERVICE_ID}`] = () =>
    json(200, {
      id: SERVICE_ID,
      name: 'كشف عام',
      code: 'D10',
      currency: 'SYP',
      price: { currency: 'SYP', minor: '150000' },
      branchPrices: [],
      appointmentTypeIds: [first.id],
      active: true,
      usedCount: 0,
      updatedAt: '2026-11-28T08:00:00.000Z',
      updatedByName: null,
      version: 1,
      history: [],
      draftsAffected: 0,
    });
  return a;
}

describe('the type form’s default service', () => {
  it('names the service, read only, with the link to «الأسعار والخدمات»', async () => {
    const a = api(true);
    shown = await open(a, TYPES_PAGE);
    await click(edit(first.name));
    await flush(60);
    const text = form().textContent;
    expect(text).toContain('الخدمة التي يبدأ بها');
    expect(text).toContain('كشف عام');
    const link = must(
      form().querySelector<HTMLAnchorElement>('a[href="/billing/services"]'),
      'link',
    );
    expect(link.textContent).toContain('تُربط من «الأسعار والخدمات»');
  });

  it('says a type without a service has none', async () => {
    shown = await open(api(true), TYPES_PAGE);
    await click(edit(must(TYPES[2]).name));
    await flush(60);
    expect(form().textContent).toContain('لا خدمة مرتبطة');
  });

  it('shows nothing, and reads nothing of billing, without the billing setup', async () => {
    const a = api(false);
    shown = await open(a, TYPES_PAGE);
    await click(edit(first.name));
    await flush(60);
    expect(form().textContent).not.toContain('الخدمة التي يبدأ بها');
    expect(a.requested.some((r) => r.startsWith('/api/billing/'))).toBe(false);
  });
});
