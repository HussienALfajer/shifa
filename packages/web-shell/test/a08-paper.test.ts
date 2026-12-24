// Slice A-08-06: the page an issued document is printed from (spec A-08 criteria 21, 23, 44). A page
// that never says it is laid out is not printed, for its paper could be cut; and nothing of the
// patient is left in the application's page afterwards.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LAYOUT_WAIT_MS, laidOut, printDocument } from '../src/print/document-page.ts';
import { documentView, printer } from './a08-documents-support.ts';

let press: ReturnType<typeof printer> | undefined;
afterEach(() => {
  press?.restore();
  press = undefined;
  vi.useRealTimers();
});

const frames = () => document.querySelectorAll('iframe').length;
const paper = documentView();

describe('the printed page', () => {
  it('is printed once laid out, and leaves nothing behind', async () => {
    press = printer();
    await printDocument(paper.page, paper.images);
    expect(press.papers).toHaveLength(1);
    expect(press.papers[0]).toContain(paper.page.number);
    expect(frames()).toBe(0);
  });

  it('that is never laid out is not printed, and leaves nothing behind', async () => {
    vi.useFakeTimers();
    press = printer(false);
    const refused = expect(printDocument(paper.page, paper.images)).rejects.toThrow();
    await vi.advanceTimersByTimeAsync(LAYOUT_WAIT_MS + 100);
    await refused;
    expect(press.papers).toEqual([]);
    expect(frames()).toBe(0);
  });

  it('is waited for while its frame has a document without a root', async () => {
    const page = document.implementation.createHTMLDocument('');
    const root = page.documentElement;
    root.dataset['ready'] = 'true';
    root.remove();
    const frame = { contentWindow: { document: page } } as unknown as HTMLIFrameElement;
    setTimeout(() => {
      page.append(root);
    }, 60);
    await expect(laidOut(frame)).resolves.toBe(page);
  });

  it('is not waited for once the preview it is for is gone', async () => {
    press = printer(false);
    const gone = new AbortController();
    gone.abort();
    await expect(laidOut(document.createElement('iframe'), gone.signal)).rejects.toThrow();
  });
});
