// Audit BIL-3 (spec A-06 criterion 23): an expense or a safe deposit whose answer was lost is sent
// again as the same command, from the open dialog or from one opened again, never as a new one.
import { afterEach, describe, expect, it } from 'vitest';
import { chooseOption } from './a04-book-support.tsx';
import {
  BLIND_MOVES,
  COMMAND,
  DRAWER,
  drawerApi,
  SESSION_ID,
  session,
} from './a06-drawer-support.ts';
import { bodiesOf, buttonNamed, closePage, one, openPage } from './a06-support.ts';
import { click, field, flush, type } from './render.tsx';
import { json } from './support.ts';

afterEach(closePage);

const dialog = () => one('[role="dialog"]');
const lost = () => new Response('', { status: 502 });

describe('a cash write whose answer was lost', () => {
  it('sends the same expense again, also from the dialog opened again', async () => {
    const api = drawerApi();
    let calls = 0;
    api.answers[`/api/billing/sessions/${SESSION_ID}/expenses`] = () => {
      calls += 1;
      return calls < 3 ? lost() : json(201, { session: session(), movement: BLIND_MOVES[1] });
    };
    const root = await openPage(api, DRAWER);
    await click(buttonNamed(root, 'مصروف'));
    await type(field(dialog(), 'المبلغ'), '1500');
    await chooseOption(dialog(), 'الفئة', 'قرطاسية');
    await click(buttonNamed(dialog(), 'حفظ المصروف'));
    await flush(60);
    expect(one('[data-kind="offline"]').textContent).toContain('لن يُسجَّل مرتين');
    expect(field(dialog(), 'المبلغ').disabled).toBe(true);
    await click(buttonNamed(dialog(), 'إعادة المحاولة'));
    await flush(60);
    await click(buttonNamed(dialog(), 'إلغاء'));
    await flush(60);
    await click(buttonNamed(root, 'مصروف'));
    expect(field(dialog(), 'المبلغ').value).toBe('1,500');
    await click(buttonNamed(dialog(), 'إعادة المحاولة'));
    await flush(60);
    expect(root.querySelector('[role="dialog"]')).toBeNull();
    const sent = bodiesOf(api, `/billing/sessions/${SESSION_ID}/expenses`);
    expect(sent).toHaveLength(3);
    expect(sent[1]).toEqual(sent[0]);
    expect(sent[2]).toEqual(sent[0]);
    // Answered: the next expense is another one.
    await click(buttonNamed(root, 'مصروف'));
    expect(field(dialog(), 'المبلغ').value).toBe('');
  });

  it('sends only the unanswered currencies of a safe deposit again, each as it was sent', async () => {
    const api = drawerApi();
    let calls = 0;
    api.answers[`/api/billing/sessions/${SESSION_ID}/safe-deposits`] = () => {
      calls += 1;
      return calls === 2 ? lost() : json(201, session());
    };
    const root = await openPage(api, DRAWER);
    await click(buttonNamed(root, 'إيداع في الخزنة'));
    await type(field(dialog(), 'ليرة سورية جديدة'), '10000');
    await type(field(dialog(), 'دولار أمريكي'), '200');
    await click(buttonNamed(dialog(), 'حفظ الإيداع'));
    await flush(60);
    await click(buttonNamed(dialog(), 'إعادة المحاولة'));
    await flush(60);
    const sent = bodiesOf(api, `/billing/sessions/${SESSION_ID}/safe-deposits`);
    expect(sent).toEqual([
      { ...COMMAND, currency: 'SYP', amount: '1000000' },
      { ...COMMAND, currency: 'USD', amount: '20000' },
      sent[1],
    ]);
    expect(root.querySelector('[role="dialog"]')).toBeNull();
  });
});
