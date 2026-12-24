// The poster by which a patient turns the clinic's messages on by themself (spec A-09 criteria 15, 50;
// drawing `A09Poster`, approved 2026-12-24; slice A-09-05): A4 for the wall, A5 for the reception
// desk. The code opens a chat with the clinic's own number and its word already written; the word and
// the number stand under it for a phone that cannot scan.
import type { OptInPoster } from '@shifa/contracts';
import { encode } from 'uqr';
import { type PageOptions, pageHtml } from './parts.ts';
import type { PaperSize } from './style.ts';
import { bdi, esc, ltr } from './text.ts';

/** Modules of light space around the code, as the QR standard asks. */
const QUIET_ZONE = 4;

/** Drawn here, never by a service; the frame's own policy lets no address in. */
function code(value: string): string {
  const { data, size } = encode(value, { ecc: 'M', border: QUIET_ZONE });
  const path = data
    .flatMap((row, y) =>
      row.flatMap((dark, x) => (dark ? [`M${String(x)} ${String(y)}h1v1h-1z`] : [])),
    )
    .join('');
  const side = String(size);
  return `<svg class="qr" viewBox="0 0 ${side} ${side}" shape-rendering="crispEdges" role="img" aria-label="رمز مراسلة العيادة"><path d="${path}"/></svg>`;
}

export function posterHtml(
  { clinicName, link, phone, keyword }: OptInPoster,
  /** The word that turns the messages off («إيقاف»). */
  stopWord: string,
  paper: PaperSize,
  options: PageOptions,
): string {
  const html = `<div class="paper ${paper} poster"><span class="name">${bdi(clinicName)}</span><h1>راسلنا لتصلك<br>تذكيرات مواعيدك</h1>${code(
    link,
  )}<p>امسح الرمز بكاميرا هاتفك، ثم اضغط إرسال.<br>أو أرسل كلمة <b>${esc(keyword)}</b> على واتساب إلى الرقم:</p><b class="number">${ltr(
    phone,
  )}</b><span class="space"></span><p class="small">تصلك التذكيرات وتغييرات المواعيد فقط، دون إعلانات.<br>لإيقافها أرسل كلمة <b>${esc(stopWord)}</b>.</p></div>`;
  return pageHtml('ملصق واتساب العيادة', [{ paper, html }], options);
}
