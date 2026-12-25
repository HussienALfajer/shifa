// Opens a page of admin web for the tests of «حزم الصوت» (slice A-10-05).
import { must } from './a03-support.ts';
import { openAdmin } from './admin-support.ts';
import { flush, type Rendered } from './render.tsx';
import type { FakeApi } from './support.ts';

export { buttonNamed, hasButton, one, toasts } from './a05d-support.ts';

let current: Rendered | undefined;

export async function openAdminPage(api: FakeApi, path: string): Promise<void> {
  current = await openAdmin(api, path);
  await flush(100);
}

export async function closePage(): Promise<void> {
  await current?.unmount();
  current = undefined;
}

export const page = () => must(current, 'page').container;
