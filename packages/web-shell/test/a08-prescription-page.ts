// The parts of «الوصفة» as the page tests find them (slice A-08-06).
import { must } from './a03-support.ts';
import { buttonNamed, inputOf, one, openPage } from './a05d-support.ts';
import { until } from './a06o-support.ts';
import { prescription, RX_PAGE, type RxServer, rxServer } from './a08-prescription-support.ts';
import { flush, type } from './render.tsx';

export const ADVICE = 'النصائح (اختياري، حتى 500 حرف)';

export const page = () => one('[data-testid="prescription"]');
export const part = (id: string) => one(`[data-testid="rx-${id}"]`);
export const lineAt = (n: number) => one(`[data-line="${String(n)}"]`);
export const lineCount = () => document.querySelectorAll('[data-line]').length;
export const saveState = () => one('[data-testid="save-state"]');
export const savedNow = () =>
  until(() => saveState().dataset['state'] === 'saved', 'the draft to be saved');
export const editor = () => one('[data-testid="line-editor"]');
export const editing = () => document.querySelector('[data-testid="line-editor"]') !== null;
export const willPrint = () => one('[data-testid="will-print"]').textContent;
export const bar = () => part('bar').textContent;
export const inEditor = (name: string) => buttonNamed(editor(), name);

export const open = async (server: RxServer = rxServer()) => {
  await openPage(server.api, RX_PAGE);
  await until(() => document.querySelector('[data-testid="rx-drugs"]') !== null, 'the page');
  return server;
};
export const empty = () => rxServer(prescription([]));

export const search = async (words: string) => {
  await type(inputOf('[data-testid="drug-search"] input'), words);
  await flush(400);
};
export const option = (words: string) =>
  must(
    [...document.querySelectorAll<HTMLElement>('[role="option"]')].find((o) =>
      o.textContent.includes(words),
    ),
    `option ${words}`,
  );
