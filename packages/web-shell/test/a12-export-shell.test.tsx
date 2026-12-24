// Around «تصدير بيانات العيادة» (slice A-12-06; spec A-12 criteria 35, 41, 42; OD-274): the strip to
// the other owners, and the shell of a suspended clinic, whose owner opens that page alone.
import { onlineManager } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { must } from './a03-support.ts';
import { bodiesOf, buttonNamed, closePage, hasButton, openPage, routerOf } from './a05d-support.ts';
import {
  EXPORT_API,
  EXPORT_PAGE,
  exportApi,
  exporter,
  exportPage,
  JOB_ID,
  notices,
  OTHER_OWNER,
  suspendedClinic,
  suspendedOwner,
} from './a12-export-support.ts';
import { memberAs } from './a12-reporting-api.ts';
import { ID, NOW } from './a12-reporting-support.ts';
import { click, flush } from './render.tsx';
import { json } from './support.ts';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: Date.parse(NOW) });
});
afterEach(async () => {
  await closePage();
  localStorage.clear();
  onlineManager.setOnline(true);
  vi.useRealTimers();
});

const text = () => document.body.textContent;
const path = () => routerOf().state.location.pathname;

describe('the other owners', () => {
  it('read a strip on every page until each puts it away', async () => {
    const api = exportApi();
    api.answers[`${EXPORT_API}/notices`] = () => json(200, notices);
    api.answers[`${EXPORT_API}/${JOB_ID}/notice/dismiss`] = () =>
      new Response(null, { status: 204 });
    await openPage(api, '/reports');
    expect(text()).toContain(`بدأ تصدير بيانات العيادة كلها من حساب ${OTHER_OWNER.name}`);
    await click(buttonNamed(document, 'أخفِ الإشعار'));
    await flush(50);
    expect(text()).not.toContain('تصدير بيانات العيادة كلها');
    expect(api.calls).toContain(`POST ${EXPORT_API}/${JOB_ID}/notice/dismiss`);
  });

  it('nobody else asks for one', async () => {
    const api = exportApi(exportPage(), memberAs('accountant'));
    await openPage(api, '/reports');
    expect(api.calls).not.toContain(`GET ${EXPORT_API}/notices`);
  });
});

describe('a suspended clinic', () => {
  it('opens this page alone to its owner, without a navigation', async () => {
    for (const to of ['/', '/patients', '/reports', '/settings', '/billing', '/sign-in']) {
      const api = exportApi(exportPage(), suspendedOwner());
      await openPage(api, to);
      expect(path()).toBe(EXPORT_PAGE);
      expect(document.querySelector('nav')).toBeNull();
      expect(text()).toContain('العيادة موقوفة');
      expect(hasButton(document, 'ابدأ التصدير')).toBe(true);
      // Nothing of the clinic but its export and the person's own.
      const others = api.calls.filter(
        (c) => !/\/api\/(?:auth\/session|me(?:\/clinics|\/device-key)?|clinic\/exports)$/.test(c),
      );
      expect(others).toEqual([]);
      await closePage();
    }
  });

  it('never sends its owner to a page that is shut', async () => {
    const page = exportPage();
    const api = exportApi(
      { ...page, contents: { ...page.contents, clinical: false } },
      suspendedOwner(),
    );
    await openPage(api, EXPORT_PAGE);
    expect(text()).toContain('تواصل مع شفاء لتضمّها');
    expect(text()).not.toContain('ثم فعّل «رؤية الملاحظات السريرية»');
  });

  it('opens nothing to another member of it', async () => {
    const api = exportApi(exportPage(), suspendedOwner(false));
    await openPage(api, EXPORT_PAGE);
    expect(path()).toBe('/choose');
    expect(api.calls.filter((c) => c.includes(EXPORT_API))).toEqual([]);
  });

  it('is chosen beside an open one, for its export', async () => {
    const suspended = { ...suspendedClinic(), tenantId: ID(700), name: 'مجمع الياسمين' };
    const api = exportApi(exportPage(), {
      ...exporter(),
      tenantId: null,
      permissions: [],
      roles: [],
    });
    api.answers['/api/me/clinics'] = () =>
      json(200, {
        clinics: [
          { ...suspendedClinic(), status: 'active', selectable: true, exportOnly: undefined },
          suspended,
        ],
        invitations: [],
      });
    api.answers['/api/me/switch'] = () => {
      api.session = suspendedOwner();
      return json(200, { tenantId: null, branchId: null });
    };
    await openPage(api, '/choose');
    const card = must([...document.querySelectorAll('[data-testid="clinic-card"]')][1], 'card');
    expect(card.textContent).toContain('موقوفة. يمكنك تصدير بياناتها');
    await click(card);
    await flush(150);
    expect(bodiesOf(api, '/me/switch')).toEqual([{ tenantId: ID(700) }]);
    expect(path()).toBe(EXPORT_PAGE);
    // And the way back to the open one.
    expect(document.querySelector('a[href="/choose"]')?.textContent).toBe('عيادات أخرى');
  });
});
