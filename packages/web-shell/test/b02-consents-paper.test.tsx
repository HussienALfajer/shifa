// Slice B-02-10, a consent signed on paper (spec B-02c criterion 9; design/screens/dental-plans/consent-photo):
// its photo goes on the patient's chart, and what comes between never makes a second one.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buttonNamed, closePage, dialog } from './a05d-support.ts';
import { choose, until } from './a07-files-page.tsx';
import { fileServer, pdfOf } from './a07-files-support.ts';
import { consent, FakeConsents } from './b02-consents-server.ts';
import { asks, cardWords, inAsk, inCard, online, openConsents } from './b02-consents-support.ts';
import { boxIn } from './b02-plans-support.ts';
import { click } from './render.tsx';
import { errorAnswer } from './support.ts';

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  online(true);
});
afterEach(async () => {
  await closePage();
  vi.unstubAllGlobals();
});

const isReady = () => !buttonNamed(dialog(), 'احفظ الموافقة').disabled;

async function photographed(server: FakeConsents) {
  const files = fileServer();
  await openConsents(server, { files });
  await inCard('أكملها: قلع، 18');
  await inAsk('أرفق الورقة الموقّعة');
  await click(boxIn(dialog(), 'رأيت الورقة موقّعة: قلع، 18', 'checkbox'));
  expect(isReady()).toBe(false);
  await choose(dialog(), [pdfOf('paper.pdf', 1, 2000)]);
  await until(isReady, 'the photo arrives');
  return files;
}

describe('the paper that was signed by hand', () => {
  it('is a photo on the chart of this patient, and the consent names it', async () => {
    const server = new FakeConsents({ consents: [consent()] });
    const files = await photographed(server);
    const [upload] = [...files.uploads.values()];
    // Not the paper of an expense, which a dentist may not send.
    expect(upload?.body).toMatchObject({ purpose: 'attachment' });
    expect(upload?.body.patientId).toBeTruthy();
    await inAsk('احفظ الموافقة');
    expect(files.attached).toHaveLength(1);
    expect(files.attached[0]?.patientId).toBe(upload?.body.patientId);
    expect(server.consents.map((c) => c.state)).toEqual(['on_paper']);
    expect(cardWords()).toContain('حُفظت الموافقة الموقّعة على الورق');
  });

  it('a refusal after the photo was attached: it is not attached again', async () => {
    const server = new FakeConsents({ consents: [consent()] });
    const files = await photographed(server);
    const real = server.answer.bind(server);
    let isShut = true;
    server.answer = (request) => {
      if (!isShut || !request.url.endsWith('/paper')) return real(request);
      isShut = false;
      return Promise.resolve(errorAnswer(429, 'too_many_requests'));
    };
    await inAsk('احفظ الموافقة');
    expect(asks()).toContain('محاولات كثيرة');
    await inAsk('احفظ الموافقة');
    expect(files.attached).toHaveLength(1);
    expect(server.consents.map((c) => c.state)).toEqual(['on_paper']);
  });
});
