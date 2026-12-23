// RTL gate (slice A-07-10 checkpoint 3): AttachmentThumb in Arabic RTL and English LTR. A button
// named by its type, date, author and marks; the marks are words; the selected one is told to
// screen readers and by the eye; a link that no longer loads gives the icon, and a new link is
// tried again; axe is clean in both themes.
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { DOCTORS } from '../../test/fixtures.ts';
import {
  expectAxeClean,
  expectFocusRing,
  renderDir,
  tokenColor,
} from '../../test/support/index.ts';
import { AttachmentThumb, type AttachmentThumbProps } from './attachment-thumb.tsx';

const DIRS = ['rtl', 'ltr'] as const;
const PICTURE =
  'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="8" height="6"/%3E';
const NAME = DOCTORS[0]?.name ?? '';
const PHOTO: AttachmentThumbProps = {
  kind: 'image',
  src: PICTURE,
  type: 'صورة سريرية',
  date: '16/12/2026',
  by: NAME,
};

describe.each(DIRS)('AttachmentThumb gate in %s', (dir) => {
  const ar = dir === 'rtl';

  it('is a button named by its type, date and author, and opens by mouse and keyboard', async () => {
    const onOpen = vi.fn();
    const screen = await renderDir(<AttachmentThumb {...PHOTO} onOpen={onOpen} />, { dir });
    const card = screen.getByRole('button');
    await expect.element(card).toHaveAccessibleName(new RegExp(`صورة سريرية.*16/12/2026.*${NAME}`));
    await userEvent.tab();
    expect(document.activeElement).toBe(card.element());
    await expectFocusRing(card.element());
    await userEvent.keyboard('{Enter}');
    await userEvent.click(card);
    expect(onOpen).toHaveBeenCalledTimes(2);
  });

  it('a PDF says so with its pages, at the logical start', async () => {
    const screen = await renderDir(
      <AttachmentThumb kind="pdf" type="نتيجة مخبر" date="16/12/2026" pages={3} />,
      { dir },
    );
    const card = screen.getByRole('button');
    await expect.element(card).toHaveAccessibleName(ar ? /PDF.*عدد الصفحات 3/ : /PDF.*pages: 3/);
    const badge = card.element().querySelector('[data-slot="badge"]');
    if (badge === null) throw new Error('no badge');
    const box = card.element().getBoundingClientRect();
    const at = badge.getBoundingClientRect();
    if (ar) expect(box.right - at.right).toBeLessThan(at.left - box.left);
    else expect(at.left - box.left).toBeLessThan(box.right - at.right);
  });

  it('says in words that it was added after signing, or is hidden', async () => {
    const screen = await renderDir(<AttachmentThumb {...PHOTO} addedAfterSigning hidden />, {
      dir,
    });
    const card = screen.getByRole('button');
    await expect
      .element(card)
      .toHaveAccessibleName(ar ? /أُضيف بعد التوقيع/ : /Added after signing/);
    await expect.element(card).toHaveAccessibleName(ar ? /مخفي/ : /Hidden/);
    expect(getComputedStyle(card.element()).borderStyle).toBe('dashed');
  });

  it('the selected one is current, with the focus colour around it', async () => {
    const screen = await renderDir(<AttachmentThumb {...PHOTO} selected />, { dir });
    const card = screen.getByRole('button').element();
    expect(card).toHaveAttribute('aria-current', 'true');
    expect(getComputedStyle(card).borderTopWidth).toBe('2px');
    expect(getComputedStyle(card).borderTopColor).toBe(
      tokenColor('--shifa-color-border-focus', card),
    );
  });

  it('a link that no longer loads gives the icon; a new one is tried again', async () => {
    function Gallery() {
      const [src, setSrc] = useState('data:image/png;base64,AA==');
      return (
        <>
          <AttachmentThumb {...PHOTO} src={src} />
          <button
            type="button"
            onClick={() => {
              setSrc(PICTURE);
            }}
          >
            new link
          </button>
        </>
      );
    }
    const screen = await renderDir(<Gallery />, { dir });
    const pictures = () => screen.container.querySelectorAll('img').length;
    await expect.poll(pictures).toBe(0);
    expect(screen.container.querySelector('[data-shifa-icon="file-text"]')).not.toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'new link' }));
    await expect.poll(pictures).toBe(1);
  });

  it('loading is busy and named, with nothing to press', async () => {
    const screen = await renderDir(<AttachmentThumb {...PHOTO} loading />, { dir });
    const status = screen.getByRole('status', {
      name: ar ? 'جارٍ تحميل الصورة المصغّرة' : 'Loading the small picture',
    });
    await expect.element(status).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByRole('button').elements()).toHaveLength(0);
  });

  it.each(['light', 'dark'] as const)('has no axe violations in %s', async (theme) => {
    const { container } = await renderDir(
      <div className="grid grid-cols-3 gap-3">
        <AttachmentThumb {...PHOTO} selected />
        <AttachmentThumb {...PHOTO} hidden addedAfterSigning title="الجهة اليمنى" />
        <AttachmentThumb kind="pdf" type="نتيجة مخبر" date="16/12/2026" pages={3} />
        <AttachmentThumb {...PHOTO} loading />
      </div>,
      { dir, theme },
    );
    await expectAxeClean(container);
  });
});
