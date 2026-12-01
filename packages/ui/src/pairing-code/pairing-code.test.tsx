// PairingCode «رمز الربط» (A-05-01, sheet A05SheetTv, approved by the owner 2026-12-01,
// improvement 19): the six digits a new waiting-room screen shows, large and left to right in
// both directions, read digit by digit; a QR that opens «إضافة شاشة» with the code filled; the
// time left. Always dark.
import { describe, expect, it } from 'vitest';
import { expectAxeClean, renderDir } from '../../test/support/index.ts';
import { PairingCode } from './pairing-code.tsx';

/** The one element `selector` finds in `scope`; a missing one fails the test. */
function one(selector: string, scope: ParentNode = document): HTMLElement {
  const el = scope.querySelector<HTMLElement>(selector);
  if (el === null) throw new Error(`no ${selector}`);
  return el;
}

const DIRS = ['rtl', 'ltr'] as const;
const ADD = 'https://app.shifa.example/settings/screens/add?code=482913';
const root = () => one('[data-slot="pairing-code"]');

describe.each(DIRS)('PairingCode in %s', (dir) => {
  const rtl = dir === 'rtl';

  it('shows six digits left to right, named digit by digit', async () => {
    const screen = await renderDir(<PairingCode code="482913" url={ADD} secondsLeft={581} />, {
      dir,
    });
    const digits = screen.getByRole('img', {
      name: rtl ? 'رمز الربط 4 8 2 9 1 3' : 'Pairing code 4 8 2 9 1 3',
    });
    await expect.element(digits).toBeVisible();
    const cells = [...digits.element().children];
    expect(cells.map((c) => c.textContent)).toEqual(['4', '8', '2', '9', '1', '3']);
    expect(cells[0]?.getBoundingClientRect().left).toBeLessThan(
      cells[5]?.getBoundingClientRect().left ?? 0,
    );
    await screen.unmount();
  });

  it('draws the QR of the add page and says how long the code lasts', async () => {
    const screen = await renderDir(
      <PairingCode
        code="482913"
        url={ADD}
        secondsLeft={581}
        hint="اضغط OK على جهاز التحكم لرمز جديد"
      />,
      { dir },
    );
    await expect
      .element(
        screen.getByRole('img', {
          name: rtl
            ? 'رمز QR يفتح صفحة إضافة الشاشة والرمز مكتوب'
            : 'QR code that opens the add-screen page with the code filled in',
        }),
      )
      .toBeVisible();
    expect(root().textContent).toContain(rtl ? 'صالح 9:41 دقيقة' : 'Valid for 9:41');
    expect(root().textContent).toContain('اضغط OK على جهاز التحكم لرمز جديد');
    expect(root().closest('[data-theme="dark"]')).not.toBeNull();
    await screen.unmount();
  });

  it('when the time is up it says so', async () => {
    const screen = await renderDir(<PairingCode code="482913" secondsLeft={0} />, { dir });
    expect(root().textContent).toContain(rtl ? 'انتهت صلاحية الرمز' : 'The code has expired');
    expect(root().dataset['state']).toBe('expired');
    await screen.unmount();
  });

  it('accepts Arabic-Indic digits and shows Western ones', async () => {
    const screen = await renderDir(<PairingCode code="٤٨٢٩١٣" secondsLeft={60} />, { dir });
    const cells = [...one('[data-slot="pairing-digits"]', root()).children];
    expect(cells.map((c) => c.textContent).join('')).toBe('482913');
    await screen.unmount();
  });

  it('is axe-clean', async () => {
    const screen = await renderDir(<PairingCode code="482913" url={ADD} secondsLeft={581} />, {
      dir,
    });
    await expectAxeClean(document.body);
    await screen.unmount();
  });
});
