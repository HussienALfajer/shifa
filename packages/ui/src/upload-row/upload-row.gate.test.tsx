// RTL gate (slice A-07-10 checkpoint 3): UploadRow in Arabic RTL and English LTR. Each state has its
// words and only the actions it allows; the bar has a value and a name; the state is announced once
// and not at each percent; the end of a long name stays in sight; axe is clean in both themes.
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { expectAxeClean, renderDir } from '../../test/support/index.ts';
import { UploadRow, type UploadRowProps, type UploadState } from './upload-row.tsx';

const DIRS = ['rtl', 'ltr'] as const;
const FILE = 'IMG_20261216_104512_0412.jpg';
const PICTURE =
  'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="8" height="8"/%3E';

const STATES: [UploadState, string, string, boolean][] = [
  ['ready', 'جاهز', 'Ready', false],
  ['uploading', 'يُرفع… 45%', 'Uploading… 45%', true],
  [
    'paused',
    'انقطع الاتصال · يُستأنف وحده من 45%',
    'Connection lost · goes on by itself from 45%',
    true,
  ],
  ['queued', 'في الطابور على هذا الجهاز', 'Queued on this device', true],
  ['failed', 'ردّ الخادم بخطأ', 'The server answered with an error', true],
  ['done', 'رُفع', 'Uploaded', false],
  ['rejected_size', 'أكبر من الحد المسموح', 'Larger than the limit', false],
  ['rejected_type', 'صيغة غير مدعومة', 'Unsupported format', false],
];

describe.each(DIRS)('UploadRow gate in %s', (dir) => {
  const ar = dir === 'rtl';

  it.each(STATES)('%s: its words, its bar and its actions', async (state, arabic, english, bar) => {
    const onRetry = vi.fn();
    const onRemove = vi.fn();
    const onRotate = vi.fn();
    const props: UploadRowProps = { fileName: FILE, state, progress: 45, thumbnail: PICTURE };
    const screen = await renderDir(
      <UploadRow {...props} onRetry={onRetry} onRemove={onRemove} onRotate={onRotate} />,
      { dir },
    );
    expect(screen.container.textContent).toContain(ar ? arabic : english);
    expect(screen.getByRole('progressbar').elements()).toHaveLength(bar ? 1 : 0);
    const count = (name: RegExp) => screen.getByRole('button', { name }).elements().length;
    expect(count(/أعد المحاولة|Try again/)).toBe(state === 'failed' ? 1 : 0);
    expect(count(/تدوير|Turn/)).toBe(state === 'ready' ? 1 : 0);
    expect(count(/أوقف الرفع|Stop/)).toBe(state === 'uploading' ? 1 : 0);
    if (state === 'failed') {
      await userEvent.click(screen.getByRole('button', { name: /أعد المحاولة|Try again/ }));
      expect(onRetry).toHaveBeenCalledTimes(1);
    }
    if (state === 'ready') {
      await userEvent.click(screen.getByRole('button', { name: /تدوير|Turn/ }));
      expect(onRotate).toHaveBeenCalledTimes(1);
    }
    await userEvent.click(screen.getByRole('button').last());
    expect(onRemove).toHaveBeenCalledTimes(1);
  });

  it('names every action and the bar with the file', async () => {
    const screen = await renderDir(
      <UploadRow fileName={FILE} state="uploading" progress={45} onRemove={vi.fn()} />,
      { dir },
    );
    await expect.element(screen.getByRole('group', { name: FILE })).toBeInTheDocument();
    const bar = screen.getByRole('progressbar');
    await expect.element(bar).toHaveAttribute('aria-valuenow', '45');
    await expect.element(bar).toHaveAccessibleName(ar ? `رفع ${FILE}` : `Upload ${FILE}`);
    await expect
      .element(screen.getByRole('button'))
      .toHaveAccessibleName(ar ? `أوقف الرفع: ${FILE}` : `Stop the upload: ${FILE}`);
  });

  it('announces a state once, not each percent', async () => {
    function Moving() {
      const [progress, setProgress] = useState(10);
      return (
        <>
          <UploadRow
            fileName={FILE}
            state={progress < 90 ? 'uploading' : 'done'}
            progress={progress}
          />
          <button
            type="button"
            onClick={() => {
              setProgress(progress + 40);
            }}
          >
            go
          </button>
        </>
      );
    }
    const screen = await renderDir(<Moving />, { dir });
    const said = () => screen.getByRole('status').element().textContent;
    const first = said();
    expect(first).not.toMatch(/\d%/);
    await userEvent.click(screen.getByRole('button', { name: 'go' }));
    await expect.element(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '50');
    expect(said()).toBe(first);
    await userEvent.click(screen.getByRole('button', { name: 'go' }));
    await expect.poll(said).toBe(`${FILE}: ${ar ? 'رُفع' : 'Uploaded'}`);
  });

  it('fills the bar from the logical start', async () => {
    const screen = await renderDir(<UploadRow fileName={FILE} state="uploading" progress={25} />, {
      dir,
    });
    const track = screen.container.querySelector('[data-slot="progress-track"]');
    const fill = screen.container.querySelector('[data-slot="progress-indicator"]');
    if (track === null || fill === null) throw new Error('no bar');
    const outer = track.getBoundingClientRect();
    // The width moves into place; measured once it is still.
    await expect
      .poll(() => Math.round((fill.getBoundingClientRect().width / outer.width) * 100))
      .toBe(25);
    const inner = fill.getBoundingClientRect();
    if (ar) expect(Math.abs(inner.right - outer.right)).toBeLessThan(1);
    else expect(Math.abs(inner.left - outer.left)).toBeLessThan(1);
  });

  it('keeps the end of a long name in sight, left to right', async () => {
    const screen = await renderDir(
      <div style={{ width: 240 }}>
        <UploadRow fileName={FILE} state="ready" onRemove={vi.fn()} />
      </div>,
      { dir },
    );
    const end = screen.getByText('_0412.jpg', { exact: true }).element();
    const row = screen.getByRole('group').element().getBoundingClientRect();
    const box = end.getBoundingClientRect();
    expect(box.width).toBeGreaterThan(0);
    expect(box.left).toBeGreaterThanOrEqual(row.left);
    expect(box.right).toBeLessThanOrEqual(row.right);
    expect(getComputedStyle(end).direction).toBe('ltr');
  });

  it('an Arabic name reads right to left with its extension whole', async () => {
    const screen = await renderDir(
      <div style={{ width: 240 }}>
        <UploadRow fileName="نتيجة تحليل الدم الشامل لهذا الشهر.pdf" state="ready" />
      </div>,
      { dir },
    );
    const end = screen.getByText('.pdf', { exact: true }).element().getBoundingClientRect();
    const start = screen
      .getByText('نتيجة تحليل الدم الشامل لهذا الشهر', { exact: true })
      .element()
      .getBoundingClientRect();
    const row = screen.getByRole('group').element().getBoundingClientRect();
    expect(end.right).toBeLessThanOrEqual(start.left + 1);
    expect(end.left).toBeGreaterThanOrEqual(row.left);
    expect(start.right).toBeLessThanOrEqual(row.right);
  });

  it('on a phone the retry goes under the message', async () => {
    const screen = await renderDir(
      <div style={{ width: 358 }}>
        <UploadRow fileName="lab.pdf" state="failed" progress={30} onRetry={vi.fn()} />
      </div>,
      { dir },
    );
    const bar = screen.getByRole('progressbar').element().getBoundingClientRect();
    const retry = screen.getByRole('button').element().getBoundingClientRect();
    expect(retry.top).toBeGreaterThan(bar.bottom);
    expect(bar.width).toBeGreaterThan(200);
  });

  it('says what a photo became and how many pages a PDF has', async () => {
    const photo = await renderDir(
      <UploadRow fileName={FILE} state="ready" size="6.1 MB" resized="1.2 MB" />,
      { dir },
    );
    expect(photo.container.textContent).toContain(ar ? 'صُغّرت إلى' : 'made smaller');
    await photo.unmount();
    const pdf = await renderDir(
      <UploadRow
        fileName="lab.pdf"
        state="rejected_size"
        pages={3}
        size="24 MB"
        message="أكبر من 20 MB"
      />,
      { dir },
    );
    expect(pdf.container.textContent).toContain(ar ? 'PDF · 3 صفحات · 24 MB' : 'PDF · 3 pages');
    expect(pdf.container.textContent).toContain('أكبر من 20 MB');
  });

  it.each(['light', 'dark'] as const)('has no axe violations in %s', async (theme) => {
    const { container } = await renderDir(
      <>
        {STATES.map(([state], index) => (
          <UploadRow
            key={state}
            fileName={`photo-${String(index)}.jpg`}
            state={state}
            progress={45}
            size="1.2 MB"
            onRetry={vi.fn()}
            onRemove={vi.fn()}
          />
        ))}
      </>,
      { dir, theme },
    );
    await expectAxeClean(container);
  });
});
