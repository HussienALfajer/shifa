// The pictures printed on documents (spec A-08 criteria 28, 30, 53; slice A-08-02): stored as the
// server drew them, and a signature freed of its paper.
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { cleaned, printImage, signingImage } from '../../src/modules/files/print-image.ts';
import { blank, photographed, pixels, signed } from './images.ts';

const stored = async (bytes: Buffer) => {
  const image = await printImage(bytes);
  if (!image) throw new Error('not decoded');
  return image;
};

describe('what is stored', () => {
  it('is a PNG of its own without the camera’s words', async () => {
    const sent = await photographed();
    expect(sent.includes('TEST-CAMERA')).toBe(true);
    const { bytes, width, height } = await stored(sent);
    const meta = await sharp(bytes).metadata();
    expect([meta.format, width, height]).toEqual(['png', 800, 400]);
    expect(meta.exif).toBeUndefined();
    expect(bytes.includes('TEST-CAMERA')).toBe(false);
  });

  it('is turned as the camera says and no larger than a page needs', async () => {
    const big = await sharp({
      create: { width: 3000, height: 1000, channels: 3, background: '#3a6' },
    })
      .jpeg()
      .withMetadata({ orientation: 6 })
      .toBuffer();
    const { width, height } = await stored(big);
    expect([width, height]).toEqual([400, 1200]);
  });

  it('is nothing when the picture is broken', async () => {
    const whole = await signed().png().toBuffer();
    expect(await printImage(whole.subarray(0, 60))).toBeNull();
  });
});

describe('a cleaned signature', () => {
  it('has no paper and is cropped to its ink', async () => {
    const { bytes, contrast } = await cleaned((await stored(await photographed())).bytes);
    const seen = await pixels(bytes);
    expect(contrast).toBe('ok');
    expect(seen.width).toBeLessThan(580);
    expect(seen.width).toBeGreaterThan(480);
    expect(seen.height).toBeLessThan(300);
    expect(seen.at(0, 0)[3]).toBe(0);
    expect(seen.clear).toBeGreaterThan(0.8);
    expect(seen.solid).toBeGreaterThan(0.02);
  });

  it('is found under a shadow, whose side leaves nothing', async () => {
    const { bytes, contrast } = await cleaned(
      (await stored(await photographed({ from: 245, to: 120 }))).bytes,
    );
    const seen = await pixels(bytes);
    expect(contrast).toBe('ok');
    expect(seen.width).toBeLessThan(580);
    expect(seen.clear).toBeGreaterThan(0.8);
  });

  it('keeps a stamp’s filled middle whole', async () => {
    const stamp = await sharp({
      create: { width: 900, height: 700, channels: 3, background: '#e8e4da' },
    })
      .composite([
        {
          input: { create: { width: 200, height: 200, channels: 3, background: '#7a1f3d' } },
          left: 350,
          top: 250,
        },
      ])
      .png()
      .toBuffer();
    const { bytes } = await cleaned((await stored(stamp)).bytes);
    const seen = await pixels(bytes);
    expect(seen.at(Math.round(seen.width / 2), Math.round(seen.height / 2))[3]).toBe(255);
    expect(seen.solid).toBeGreaterThan(0.6);
    expect(seen.width).toBeLessThan(240);
  });

  it('keeps the ink’s own colour', async () => {
    const { bytes } = await cleaned((await stored(await signed().png().toBuffer())).bytes);
    const { data } = await sharp(bytes).raw().toBuffer({ resolveWithObject: true });
    // The middle of the strokes; their edges are mixed with the paper in the photo itself.
    const middle = (channel: number) => {
      const values: number[] = [];
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] === 255) values.push(data[i + channel] ?? 0);
      }
      return values.sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0;
    };
    expect(Math.abs(middle(0) - 0x1b)).toBeLessThan(12);
    expect(Math.abs(middle(2) - 0x6b)).toBeLessThan(12);
  });

  it('is told to be faint when the pen was, or when there is no ink', async () => {
    const pencil = await cleaned(
      (
        await stored(
          await signed({ ink: [169, 169, 169] })
            .png()
            .toBuffer(),
        )
      ).bytes,
    );
    expect(pencil.contrast).toBe('faint');
    const { bytes } = await stored(await blank());
    const none = await cleaned(bytes);
    expect(none.contrast).toBe('faint');
    expect(none.bytes.equals(bytes)).toBe(true);
  });

  it('is shown both ways, small', async () => {
    const { previews: shown } = await signingImage((await stored(await photographed())).bytes);
    const open = (url: string) => sharp(Buffer.from(url.split(',')[1] ?? '', 'base64')).metadata();
    const [before, after] = await Promise.all([open(shown.original), open(shown.cleaned)]);
    expect([before.format, before.width]).toEqual(['png', 480]);
    expect([after.format, after.hasAlpha]).toEqual(['png', true]);
  });
});
