// The page after a change of branch (slice A-13-04; spec A-13 criteria 10 to 13; drawing `A13Branch`).
import { afterEach, describe, expect, it } from 'vitest';
import {
  AZAZ,
  branchApi,
  clearProbe,
  ID,
  inBranch,
  movedElsewhere,
  named,
  OTHER_CLINIC,
  openAt,
  PATIENT,
  pathOf,
  pick,
  probe,
  question,
  SHAHBA,
  shownProbe,
  switcher,
  typedField,
  until,
} from './a13-support.tsx';
import { click, flush, type Rendered, type } from './render.tsx';

let shown: Rendered | undefined;
afterEach(async () => {
  await shown?.unmount();
  shown = undefined;
  clearProbe();
});

const text = () => document.body.textContent;
const switches = (api: ReturnType<typeof branchApi>) => api.bodies['/api/me/switch'] ?? [];
const isIn = (branch: { name: string }) => () =>
  switcher()?.textContent.includes(branch.name) === true;
const drawnFor = (branchId: string) => () => shownProbe()?.dataset['of'] === branchId;

describe('a change of branch from the header', () => {
  it('stays on the page and reads it afresh for the new branch', async () => {
    const api = branchApi();
    shown = await openAt(api, '/queue');
    await until(drawnFor(SHAHBA.id));
    shown.queryClient.setQueryData(['clinic', ID(1), 'patients'], 'of the old branch');
    await click(named('نافذة'));
    expect(document.querySelector('[data-testid="opened"]')).not.toBeNull();
    const history = shown.router.history.length;
    await pick(AZAZ.name);
    await until(drawnFor(AZAZ.id), 'the page of the new branch');
    expect(pathOf(shown)).toBe('/queue');
    expect(document.querySelector('[data-testid="opened"]')).toBeNull();
    expect(shown.queryClient.getQueryData(['clinic', ID(1), 'patients'])).toBeUndefined();
    // Nothing of one branch was ever drawn under the name of the other.
    expect(new Set(probe.drawn)).toEqual(
      new Set([`${SHAHBA.id}:${SHAHBA.id}`, `${AZAZ.id}:${AZAZ.id}`]),
    );
    // «رجوع» does not lead back to the old branch's page.
    expect(shown.router.history.length).toBe(history);
    expect(text()).toContain(`أنت الآن في ${AZAZ.name}`);
    expect(switches(api)).toHaveLength(1);
  });

  it('gives the focus back to the button that was pressed', async () => {
    shown = await openAt(branchApi(), '/queue');
    await pick(AZAZ.name);
    await until(isIn(AZAZ));
    await until(() => document.activeElement === switcher(), 'the focus on the switcher');
  });

  it('drops the parts of the address that name the old branch, and keeps the others', async () => {
    shown = await openAt(branchApi(), `/patients/${PATIENT}?tab=files&visit=${ID(40)}`);
    await until(drawnFor(SHAHBA.id));
    await pick(AZAZ.name);
    await until(drawnFor(AZAZ.id));
    expect(shown.router.state.location.pathname).toBe(`/patients/${PATIENT}`);
    expect(shown.router.state.location.search).toEqual({ tab: 'files' });
  });

  it('keeps the day the page was on, until the page is left', async () => {
    shown = await openAt(branchApi(), '/queue');
    await click(named('غداً'));
    await pick(AZAZ.name);
    await until(drawnFor(AZAZ.id));
    expect(shownProbe()?.dataset['day']).toBe('tomorrow');
    await shown.router.navigate({ to: '/account' });
    await flush(20);
    await shown.router.navigate({ to: '/queue' });
    await until(() => shownProbe() !== null);
    expect(shownProbe()?.dataset['day']).toBe('today');
  });

  it('goes home from a page that is not open in the new branch, and says why until it is closed', async () => {
    const api = branchApi((branchId) =>
      branchId === SHAHBA.id
        ? inBranch(branchId, 'owner', ['billing.view'])
        : inBranch(branchId, 'owner', ['queue.view']),
    );
    shown = await openAt(api, '/billing');
    await until(drawnFor(SHAHBA.id));
    await pick(AZAZ.name);
    await until(() => text().includes('غير مفتوحة لك في فرع اعزاز'), 'the notice');
    expect(pathOf(shown)).toBe('/');
    expect(text()).toContain('صفحة «الحسابات» غير مفتوحة لك في فرع اعزاز');
    // The role held there, not the one of the branch that was left.
    expect(text()).toContain('دورك في هذا الفرع: موظف استقبال. لذلك عدنا بك إلى الرئيسية.');
    await click(named('إغلاق التنبيه'));
    expect(text()).not.toContain('غير مفتوحة لك');
  });

  it('says nothing more once the home page is left', async () => {
    shown = await openAt(branchApi(), `/visits/${ID(40)}`);
    await until(drawnFor(SHAHBA.id));
    await pick(AZAZ.name);
    await until(() => text().includes('بقيت الزيارة في فرع الشهباء'), 'the notice');
    expect(text()).toContain('عد إلى ذلك الفرع للمتابعة.');
    await shown.router.navigate({ to: '/account' });
    await shown.router.navigate({ to: '/' });
    await flush(50);
    expect(text()).not.toContain('بقيت الزيارة');
  });

  it('says nothing of the last clinic after a change of clinic', async () => {
    shown = await openAt(branchApi(), `/visits/${ID(40)}`);
    await until(drawnFor(SHAHBA.id));
    await pick(AZAZ.name);
    await until(() => text().includes('بقيت الزيارة'), 'the notice');
    await pick(OTHER_CLINIC);
    await until(isIn({ name: OTHER_CLINIC }));
    await flush(50);
    expect(text()).not.toContain('بقيت الزيارة');
  });

  it('names the list that holds a saved visit to who writes notes in the new branch', async () => {
    probe.draft = true;
    const keys = ['patients.view', 'clinical.notes.view', 'clinical.notes.write'];
    shown = await openAt(
      branchApi((branchId, tenantId) => ({
        ...inBranch(branchId, 'doctor', keys),
        roles: [{ role: 'doctor', tenantId, branchId: null }],
      })),
      `/visits/${ID(40)}`,
    );
    await until(drawnFor(SHAHBA.id));
    await pick(AZAZ.name);
    await until(() => text().includes('وتجدها في «بانتظار التوقيع»'), 'the notice');
  });

  it('a draft that is saved stays behind, and the home page says where it is', async () => {
    probe.draft = true;
    probe.settle = () => Promise.resolve(true);
    const api = branchApi();
    shown = await openAt(api, `/visits/${ID(40)}/prescriptions/${ID(41)}`);
    await until(drawnFor(SHAHBA.id));
    await type(typedField(), 'دواء');
    await pick(AZAZ.name);
    await until(() => text().includes('بقيت الوصفة في فرع الشهباء'), 'the notice');
    // The visit does not open to who writes no notes here, so the way back is said instead.
    expect(text()).toContain('كل ما كتبته محفوظ. عد إلى ذلك الفرع للمتابعة.');
    expect(question()).toBeNull();
    expect(switches(api)).toHaveLength(1);
  });

  it('a change of clinic goes home, as it always did', async () => {
    shown = await openAt(branchApi(), '/queue');
    await until(drawnFor(SHAHBA.id));
    await pick(OTHER_CLINIC);
    await until(() => shown !== undefined && pathOf(shown) === '/', 'the home page');
    await until(isIn({ name: OTHER_CLINIC }));
    expect(text()).not.toContain('غير مفتوحة لك');
  });
});

describe('what is typed and not saved', () => {
  const typeAndPick = async (api: ReturnType<typeof branchApi>, to = AZAZ.name) => {
    shown = await openAt(api, '/queue');
    await until(drawnFor(SHAHBA.id));
    await type(typedField(), 'كلام لم يُحفظ');
    await pick(to);
    await until(() => question() !== null, 'the question');
    return shown;
  };

  it('is asked about before the switch is sent, and staying is the first answer', async () => {
    const api = branchApi();
    await typeAndPick(api);
    expect(question()?.textContent).toContain('الانتقال إلى فرع اعزاز دون حفظ؟');
    expect(question()?.textContent).toContain('لم يُحفظ، ويضيع إن انتقلت الآن.');
    await until(
      () => document.activeElement?.textContent === 'ابقَ في فرع الشهباء',
      'the focus on staying',
    );
    await click(named('ابقَ في فرع الشهباء'));
    await until(() => question() === null);
    expect(switches(api)).toEqual([]);
    expect(typedField().value).toBe('كلام لم يُحفظ');
    expect(isIn(SHAHBA)()).toBe(true);
  });

  it('is lost only by the person’s own choice', async () => {
    const api = branchApi();
    const r = await typeAndPick(api);
    await click(named('انتقل دون حفظ'));
    await until(drawnFor(AZAZ.id), 'the page of the new branch');
    expect(switches(api)).toEqual([{ tenantId: ID(1), branchId: AZAZ.id }]);
    expect(pathOf(r)).toBe('/queue');
    expect(typedField().value).toBe('');
    expect(question()).toBeNull();
  });

  it('is asked about on a change of clinic too', async () => {
    const api = branchApi();
    const r = await typeAndPick(api, OTHER_CLINIC);
    expect(question()?.textContent).toContain(`الانتقال إلى ${OTHER_CLINIC} دون حفظ؟`);
    await click(named('انتقل دون حفظ'));
    await until(() => pathOf(r) === '/');
  });

  it('is left to the device when a visit moves to another clinic', async () => {
    probe.onDevice = true;
    const api = branchApi();
    shown = await openAt(api, '/queue');
    await until(drawnFor(SHAHBA.id));
    await type(typedField(), 'كلام');
    await pick(OTHER_CLINIC);
    await until(() => switches(api).length === 1);
    expect(question()).toBeNull();
  });

  it('is shown again when the server refuses the switch', async () => {
    const api = branchApi();
    await typeAndPick(api);
    api.answers['/api/me/switch'] = () => new Response('{}', { status: 503 });
    await click(named('انتقل دون حفظ'));
    await until(() => document.querySelector('[role="menu"] [aria-hidden="true"]') !== null);
    expect(typedField().value).toBe('كلام لم يُحفظ');
    expect(isIn(SHAHBA)()).toBe(true);
  });
});

describe('a second tab', () => {
  const there = () => branchApi().session;

  it('draws the same page for the new branch and says it', async () => {
    const api = branchApi();
    shown = await openAt(api, '/queue');
    await until(drawnFor(SHAHBA.id));
    const now = there();
    if (now) await movedElsewhere(api, { ...now, branchId: AZAZ.id });
    await until(drawnFor(AZAZ.id));
    expect(pathOf(shown)).toBe('/queue');
    await until(() => text().includes(`أنت الآن في ${AZAZ.name}`), 'where it is');
  });

  it('goes home when something was typed in it, so nothing is saved in the wrong branch', async () => {
    const api = branchApi();
    shown = await openAt(api, '/queue');
    await until(drawnFor(SHAHBA.id));
    await type(typedField(), 'كلام');
    const now = there();
    if (now) await movedElsewhere(api, { ...now, branchId: AZAZ.id });
    await until(isIn(AZAZ));
    await until(() => shown !== undefined && pathOf(shown) === '/', 'the home page');
    expect(shownProbe()).toBeNull();
  });
});
