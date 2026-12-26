// The first drawer of a cashier (walk of 2026-12-26): the dialog spoke of the figures of «إغلاقك
// السابق» to somebody who never closed one. The rest of «صندوقي»: a06-drawer.test.tsx.
import { afterEach, expect, it } from 'vitest';
import { DRAWER, drawerApi, mine } from './a06-drawer-support.ts';
import { buttonNamed, closePage, one, openPage } from './a06-support.ts';
import { click } from './render.tsx';

afterEach(closePage);

it('names no previous close to a cashier who never closed one', async () => {
  const root = await openPage(
    drawerApi(mine({ session: null, movements: [], lastClose: null })),
    DRAWER,
  );
  await click(buttonNamed(root, 'فتح صندوقي'));
  const dialog = one('[role="dialog"]').textContent;
  expect(dialog).toContain('عُدّ الدرج وأدخل ما فيه');
  expect(dialog).toContain('أول صندوق لك');
  expect(dialog).not.toContain('إغلاقك السابق');
  // The fields show 0, not nothing, and 0 is taken.
  expect(dialog).toContain('اترك صفرًا لعملة لا نقد منها');
  expect(dialog).not.toContain('الحقل الفارغ');
  expect(buttonNamed(one('[role="dialog"]'), 'فتح الصندوق').disabled).toBe(false);
});
