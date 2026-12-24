// Spec A-11a criterion 1, gap 20 (slice A-11a-02): a paper's type and pages by its content, a page as
// an image made here, and what is no paper: a broken, empty or too long PDF, another file, a name.
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { paperOf, paperPage } from '../../src/modules/verification/paper-image.ts';
import { png, turnedJpeg } from '../files/support.ts';
import { bomb, sheets } from './support.ts';

describe('what a paper is', () => {
  it('counts a PDF’s pages, and an image is one', async () => {
    expect(await paperOf(sheets(3))).toEqual({ mime: 'application/pdf', pages: 3 });
    expect(await paperOf(await png())).toEqual({ mime: 'image/png', pages: 1 });
  });

  it.each([
    ['a PDF of 21 pages', () => sheets(21)],
    ['a PDF without a page', () => sheets(0)],
    ['a PDF cut short', () => Buffer.from('%PDF-1.4\nnothing follows')],
    ['words', () => Buffer.from('not a picture')],
    ['an SVG', () => Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>')],
  ])('refuses %s', async (_, make) => {
    expect(await paperOf(make())).toBeNull();
  });
});

describe('a small file that unpacks to more than its share', () => {
  it('is refused, while one that stays small opens', async () => {
    expect(await paperOf(bomb(1))).toEqual({ mime: 'application/pdf', pages: 1 });
    expect(await paperOf(bomb(400))).toBeNull();
  });
});

describe('a page as the platform sees it', () => {
  it('draws the page asked for, and nothing past the last', async () => {
    const [one, two] = [
      await paperPage(sheets(2), 'application/pdf', 1),
      await paperPage(sheets(2), 'application/pdf', 2),
    ];
    const seen = async (page: Buffer | null) => {
      const { data, info } = await sharp(page ?? Buffer.alloc(0))
        .raw()
        .toBuffer({ resolveWithObject: true });
      const at = (info.height - 20) * info.width * info.channels + 20 * info.channels;
      return { size: [info.width, info.height], foot: [...data.subarray(at, at + 3)] };
    };
    const first = await seen(one);
    expect(first.size).toEqual([600, 900]);
    expect(first.foot[0]).toBeGreaterThan(200);
    expect(first.foot[1]).toBeLessThan(60);
    expect((await seen(two)).foot.every((c) => c > 250)).toBe(true);
    expect(await paperPage(sheets(2), 'application/pdf', 3)).toBeNull();
  });

  it('turns a photo the right way up and drops what the camera wrote', async () => {
    const page = await paperPage(await turnedJpeg(), 'image/jpeg', 1);
    const { width, height, format, exif } = await sharp(page ?? Buffer.alloc(0)).metadata();
    expect([width, height, format, exif]).toEqual([40, 90, 'jpeg', undefined]);
  });
});
