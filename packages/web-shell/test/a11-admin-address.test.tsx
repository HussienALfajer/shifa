// The clinic's public address on admin web, on the fake API (slice A-11a-03; drawing `A11Address`,
// approved 2026-12-24; spec A-11a criterion 7): changed with a reason after a question, the refusals at
// the field, how long the old one leads to the new one, and what another super admin changed first.
import { ClinicPublicAddress } from '@shifa/contracts';
import { afterEach, describe, expect, it } from 'vitest';
import {
  bodiesOf,
  buttonNamed,
  closePage,
  dialog,
  hasButton,
  noDialog,
  openPage,
} from './a05d-support.ts';
import { ADDRESS_API, adminBench, CLINIC_PAGE, publicAddress } from './a11-admin-support.ts';
import { ago, inDays } from './a11-doctor-support.ts';
import { click, field, flush, type } from './render.tsx';
import { errorAnswer } from './support.ts';

const said = () => document.querySelector('main')?.textContent ?? '';
const NAME = 'الاسم الجديد بالإنكليزية';
const press = async (name: string, root: ParentNode = document) => {
  await click(buttonNamed(root, name));
  await flush(80);
};
const open = async (start: Parameters<typeof adminBench>[0] = {}) => {
  const bench = adminBench(start);
  await openPage(bench.api, CLINIC_PAGE, 'admin');
  return bench;
};
const changeTo = async (name: string, reason = 'طلب المالك اسمًا أوضح') => {
  await press('غيّر العنوان');
  await type(field(document.body, NAME), name);
  await type(field(document.body, 'السبب'), reason);
};
const sent = (bench: { api: Parameters<typeof bodiesOf>[0] }) => bodiesOf(bench.api, ADDRESS_API);

afterEach(closePage);

describe('the address card', () => {
  it('asks, changes with the reason, and says until when the old one leads here', async () => {
    const bench = await open();
    expect(ClinicPublicAddress.safeParse(publicAddress()).error).toBeUndefined();
    expect(said()).toContain('najjar.shifa.example');
    await changeTo('  Najjar-Medical ');
    expect(said()).toContain('najjar-medical.shifa.example');
    await press('متابعة');
    expect(dialog().textContent).toContain('najjar.shifa.example');
    expect(dialog().textContent).toContain('القديم يحوّل الزائر 12 شهرًا.');
    expect(sent(bench)).toEqual([]);
    await press('غيّر العنوان', dialog());
    expect(sent(bench)).toMatchObject([
      { expectVersion: 3, address: 'najjar-medical', reason: 'طلب المالك اسمًا أوضح' },
    ]);
    expect(noDialog()).toBe(true);
    expect(said()).toContain('تغيّر العنوان.');
    expect(said()).toContain('العنوان السابق يحوّل الزائر إلى الجديد حتى');
  });

  it('asks for a name and a reason first', async () => {
    await open();
    await press('غيّر العنوان');
    await press('متابعة');
    expect(noDialog()).toBe(true);
    expect(said()).toContain('اكتب سبب التغيير.');
    expect(field(document.body, NAME).getAttribute('aria-invalid')).toBe('true');
  });

  it.each([
    ['ab', 'من 3 إلى 30'],
    ['admin', 'هذا الاسم محجوز للمنصة.'],
    ['najjar', 'هذا هو العنوان الحالي.'],
  ])('refuses %s at the field', async (name, words) => {
    await open();
    await changeTo(name);
    expect(said()).toContain(words);
    expect(said()).not.toContain('سيكون العنوان:');
    await press('متابعة');
    expect(noDialog()).toBe(true);
  });

  it('a name of another clinic goes back to the field with what was typed', async () => {
    const bench = await open({
      before: (path, body) =>
        path === ADDRESS_API && body !== undefined ? errorAnswer(409, 'address_taken') : null,
    });
    await changeTo('shahba');
    await press('متابعة');
    await press('غيّر العنوان', dialog());
    expect(noDialog()).toBe(true);
    expect(said()).toContain('هذا الاسم لعيادة أخرى.');
    expect(field(document.body, NAME).value).toBe('shahba');
    await press('متابعة');
    expect(noDialog()).toBe(true);
    expect(sent(bench)).toHaveLength(1);
  });

  it('a lost answer keeps the question, and pressing again is the same change', async () => {
    let lost = true;
    const bench = await open({
      before: (path, body) => {
        if (path === ADDRESS_API && body !== undefined && lost) throw new TypeError('network');
        return null;
      },
    });
    await changeTo('najjar-medical');
    await press('متابعة');
    await press('غيّر العنوان', dialog());
    expect(dialog().textContent).toContain('لم يصل الرد.');
    lost = false;
    await press('غيّر العنوان', dialog());
    const ids = sent(bench).map((b) => (b as { commandId: string }).commandId);
    expect(ids).toHaveLength(2);
    expect(new Set(ids).size).toBe(1);
    expect(said()).toContain('تغيّر العنوان.');
  });

  it('shows what another super admin set meanwhile', async () => {
    const bench = adminBench();
    bench.before = (path, body) => {
      if (path !== ADDRESS_API || body === undefined) return null;
      bench.address = publicAddress({ address: 'najjar-aleppo', version: 4 });
      return errorAnswer(409, 'stale');
    };
    await openPage(bench.api, CLINIC_PAGE, 'admin');
    await changeTo('najjar-medical');
    await press('متابعة');
    await press('غيّر العنوان', dialog());
    await flush(100);
    expect(said()).toContain('غيّر مشرف آخر هذا العنوان للتو.');
    expect(said()).toContain('najjar-aleppo.shifa.example');
  });

  it('says when the old address stopped leading here, and a page never published', async () => {
    await open({ address: publicAddress({ redirectsUntil: ago(48) }) });
    expect(said()).toContain('انتهى تحويل العنوان السابق في');
    await closePage();
    await open({
      address: publicAddress({ redirectsUntil: `${inDays(90)}T00:00:00.000Z` }),
    });
    expect(said()).toContain('العنوان السابق يحوّل الزائر إلى الجديد حتى');
    await closePage();
    await open({ address: publicAddress({ address: null, version: 0 }) });
    expect(said()).toContain('لم تنشر العيادة صفحتها بعد.');
    expect(hasButton(document, 'غيّر العنوان')).toBe(false);
  });
});
