// Spec B-02c criterion 6 (the audit of B-02): a patient's PDF that the browser shows in a tab of its own
// runs none of our code, so whichever tab opened it closes it when the device goes to a patient.
import { QueryClient } from '@tanstack/react-query';
import { afterEach, expect, it, vi } from 'vitest';
import { closeHere } from '../src/clinical/consents/lock.ts';
import { openOutside } from '../src/clinical/files/outside.ts';

afterEach(() => {
  vi.restoreAllMocks();
});

it('closes the files that this tab opened in tabs of their own, once each', async () => {
  const opened: { opener: unknown; close: ReturnType<typeof vi.fn> }[] = [];
  vi.spyOn(window, 'open').mockImplementation(() => {
    const tab = { opener: window as unknown, close: vi.fn() };
    opened.push(tab);
    return tab as unknown as Window;
  });
  openOutside('blob:one');
  openOutside('blob:two');
  // A link in the file cannot turn this page.
  expect(opened.map((tab) => tab.opener)).toEqual([null, null]);
  await closeHere(new QueryClient());
  await closeHere(new QueryClient());
  for (const { close } of opened) expect(close).toHaveBeenCalledTimes(1);
});

it('a browser that opened none is asked for nothing', async () => {
  vi.spyOn(window, 'open').mockReturnValue(null);
  openOutside('blob:one');
  await expect(closeHere(new QueryClient())).resolves.toBeUndefined();
});
