// Clinic web's home until its screen is drawn (walk of 2026-12-26): it says where to begin, true
// for every role, and shows neither an account id nor how the product is being built.
import { afterEach, describe, expect, it } from 'vitest';
import { flush, type Rendered, renderShell } from './render.tsx';
import { fakeApi, json, SESSION } from './support.ts';

let shown: Rendered | undefined;
afterEach(async () => {
  await shown?.unmount();
  shown = undefined;
});

describe('Clinic web: the home page', () => {
  it('leads to the menu and shows no account id', async () => {
    const fake = fakeApi(SESSION);
    fake.answers['/api/me/clinics'] = () => json(200, { clinics: [], invitations: [] });
    shown = await renderShell('clinic', fake, '/');
    await flush(40);
    expect(shown.container.querySelector('h1')?.textContent).toBe('الرئيسية');
    expect(shown.container.querySelector('[data-testid="signed-in"]')).not.toBeNull();
    const text = shown.container.textContent;
    expect(text).not.toContain(SESSION.userId);
    expect(text).not.toContain('شريحة');
    expect(text).toContain('يبدأ العمل من القائمة');
  });
});
