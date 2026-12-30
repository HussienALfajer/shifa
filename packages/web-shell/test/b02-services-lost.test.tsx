// Slice B-02-03, what its review found: a treatment of the clinic's own whose service reached the clinic
// while its answer was lost is not left there without its dental details.
import { afterEach, expect, it } from 'vitest';
import { chooseOption } from './a04-book-support.tsx';
import { closePage, dialog, noDialog, openPage } from './a05d-support.ts';
import { SERVICES, service } from './a06-setup-support.ts';
import { bodiesOf, buttonNamed, must } from './a06-support.ts';
import { dentalApi, SEARCH } from './b02-services-support.ts';
import { click, field, flush, type } from './render.tsx';
import { errorAnswer, json } from './support.ts';

afterEach(closePage);
const pathOf = (id: string) => `/billing/services/${id}`;
const press = async (root: ParentNode, name: string) => {
  await click(buttonNamed(root, name));
  await flush(60);
};

it('one sent whose answer was lost is found again by its name and price, and gets its details', async () => {
  const api = dentalApi();
  const made = service(9, {
    ...{ name: 'ترميم حافة', version: 1, currency: 'USD', dental: null },
    price: { currency: 'USD', minor: '4000' },
  });
  let sent = 0;
  api.answers['/api/billing/services'] = () => {
    sent += 1;
    return sent === 1
      ? Promise.reject(new TypeError('lost'))
      : errorAnswer(409, 'name_taken', { name: made.name });
  };
  const search = must(api.answers[`/api${SEARCH}`], 'the list');
  api.answers[`/api${SEARCH}`] = (body, url) =>
    (body as { text?: string }).text === made.name
      ? json(200, { items: [made], nextCursor: null })
      : search(body, url);
  api.answers[`/api${pathOf(made.id)}`] = () => json(200, { ...made, moved: [] });
  const root = await openPage(api, SERVICES);
  await press(root, 'خدمة جديدة');
  await type(field(dialog(), 'اسم العلاج'), 'ترميم حافة');
  await type(field(dialog(), 'السعر'), '40');
  await chooseOption(dialog(), 'العلامة على المخطط', 'حشوة · كومبوزيت');
  await press(dialog(), 'احفظ');
  expect(dialog().textContent).toContain('لم يصل الحفظ');
  // Corrected meanwhile: it is still the one that was sent.
  await type(field(dialog(), 'السعر'), '45');
  await press(dialog(), 'احفظ');
  expect(bodiesOf(api, pathOf(made.id))).toMatchObject([
    { expectVersion: 1, price: '4500', dental: { plain: 'ترميم حافة' } },
  ]);
  expect(noDialog()).toBe(true);
});
