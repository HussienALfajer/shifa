// Synthetic papers for the files journeys (slice A-07-14): drawn here, of nobody. A picture is drawn by
// the page's own canvas; a PDF is written by hand, with real pages, as heavy as a journey needs.
import type { Page } from '@playwright/test';

export interface Paper {
  name: string;
  mimeType: string;
  buffer: Buffer;
}

/** A photographed sheet with lines on it, on its own blank page of `page`'s context. */
export async function drawPicture(page: Page, name: string, tint: string): Promise<Paper> {
  const other = await page.context().newPage();
  const base64 = await other.evaluate((colour) => {
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = [1500, 2000];
    const pen = canvas.getContext('2d');
    if (!pen) throw new Error('no canvas');
    pen.fillStyle = colour;
    pen.fillRect(0, 0, 1500, 2000);
    pen.fillStyle = '#fbfaf5';
    pen.fillRect(110, 130, 1280, 1740);
    pen.fillStyle = '#2f4858';
    pen.font = 'bold 64px sans-serif';
    pen.fillText('CBC', 200, 290);
    pen.font = '40px sans-serif';
    for (const [i, line] of ['WBC  7.2', 'RBC  4.6', 'HGB  13.4', 'PLT  251'].entries())
      pen.fillText(line, 200, 440 + i * 120);
    pen.fillStyle = '#c9ced3';
    for (let y = 960; y < 1800; y += 70) pen.fillRect(200, y, 1100, 8);
    return canvas.toDataURL('image/jpeg', 0.9).split(',')[1] ?? '';
  }, tint);
  await other.close();
  return { name, mimeType: 'image/jpeg', buffer: Buffer.from(base64, 'base64') };
}

/**
 * A mark drawn by nobody, as PNG (A-08-08): `ink` strokes on cream paper, as a signature is
 * photographed, or a clinic's `logo` on nothing.
 */
export async function drawMark(page: Page, name: string, kind: 'ink' | 'logo'): Promise<Paper> {
  const other = await page.context().newPage();
  const base64 = await other.evaluate((logo) => {
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = logo ? [600, 600] : [1200, 700];
    const pen = canvas.getContext('2d');
    if (!pen) throw new Error('no canvas');
    if (logo) {
      pen.fillStyle = '#0f6b6b';
      pen.beginPath();
      pen.arc(300, 300, 280, 0, Math.PI * 2);
      pen.fill();
      pen.fillStyle = '#ffffff';
      pen.fillRect(260, 140, 80, 320);
      pen.fillRect(140, 260, 320, 80);
    } else {
      pen.fillStyle = '#efe9da';
      pen.fillRect(0, 0, 1200, 700);
      pen.strokeStyle = '#1b2350';
      pen.lineWidth = 14;
      pen.lineCap = 'round';
      pen.beginPath();
      pen.moveTo(260, 420);
      pen.bezierCurveTo(360, 160, 430, 560, 520, 330);
      pen.bezierCurveTo(600, 160, 640, 560, 760, 360);
      pen.bezierCurveTo(820, 260, 880, 460, 960, 380);
      pen.stroke();
    }
    return canvas.toDataURL('image/png').split(',')[1] ?? '';
  }, kind === 'logo');
  await other.close();
  return { name, mimeType: 'image/png', buffer: Buffer.from(base64, 'base64') };
}

/** A PDF of `pages` pages that opens in a reader, filled up to at least `size` bytes. */
export function writePdf(name: string, pages: number, size = 0): Paper {
  const kids = Array.from({ length: pages }, (_, i) => `${String(4 + i * 2)} 0 R`);
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    `<< /Type /Pages /Count ${String(pages)} /Kids [${kids.join(' ')}] >>`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  for (let i = 0; i < pages; i += 1) {
    const words = `BT /F1 28 Tf 72 720 Td (Synthetic report, page ${String(i + 1)}) Tj ET`;
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents ${String(5 + i * 2)} 0 R /Resources << /Font << /F1 3 0 R >> >> >>`,
      `<< /Length ${String(words.length)} >>\nstream\n${words}\nendstream`,
    );
  }
  let text = '%PDF-1.4\n';
  const starts = objects.map((body, i) => {
    const start = text.length;
    text += `${String(i + 1)} 0 obj\n${body}\nendobj\n`;
    return start;
  });
  if (size > text.length) text += `%${'0'.repeat(size - text.length)}\n`;
  const table = text.length;
  text += `xref\n0 ${String(objects.length + 1)}\n0000000000 65535 f \n`;
  for (const start of starts) text += `${String(start).padStart(10, '0')} 00000 n \n`;
  text += `trailer\n<< /Size ${String(objects.length + 1)} /Root 1 0 R >>\nstartxref\n${String(table)}\n%%EOF\n`;
  return { name, mimeType: 'application/pdf', buffer: Buffer.from(text, 'latin1') };
}
