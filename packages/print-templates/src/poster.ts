// The poster of a clinic's public page or of one of its doctors (spec A-11a criterion 13; slice
// A-11a-03, drawing `A11Poster`): A4 for the door, A5 for the desk. The code holds the page's address
// and nothing else, so it stays true whatever changes on the page.
import { encode } from 'uqr';
import { type PageOptions, pageHtml } from './parts.ts';
import type { PaperSize } from './style.ts';
import { bdi, ltr } from './text.ts';

export interface Poster {
  readonly paper: PaperSize;
  readonly clinicName: string;
  /** What the camera opens: `https://…`. */
  readonly url: string;
  /** As the clinic's phone is written here. */
  readonly phone: string | null;
  /** One doctor's poster, or null for the clinic's. */
  readonly doctor: { readonly name: string; readonly specialty: string } | null;
}

const QUIET_ZONE = 4;

/** Dark squares on white, error correction M: read from the door even when a corner is worn. */
function qr(url: string): string {
  const { data, size } = encode(url, { ecc: 'M', border: QUIET_ZONE });
  const d = data
    .flatMap((row, y) =>
      row.flatMap((dark, x) => (dark ? [`M${String(x)} ${String(y)}h1v1h-1z`] : [])),
    )
    .join('');
  return `<svg class="qr" viewBox="0 0 ${String(size)} ${String(size)}" shape-rendering="crispEdges" aria-hidden="true"><path d="${d}"/></svg>`;
}

const STEPS = ['اختر الطبيب والوقت', 'اكتب اسم المريض', 'أرسل رسالة واتساب واحدة'];

const CSS = `<style>
.paper.poster{align-items:center;gap:5mm;padding:12mm;text-align:center}
.poster>*{max-width:100%}
.poster .clinicName{font-size:1.3em;font-weight:700}
.poster h1{margin:0;font-size:2.5em;line-height:1.4;font-weight:700;color:#1f6f5c}
.poster p{margin:0;font-size:1.15em;line-height:1.7}
.poster .qr{display:block;width:88mm;height:88mm;border:.25mm solid #e6dfcf;border-radius:3mm}
.poster.a5 .qr{width:66mm;height:66mm}
.poster .where{font-size:1.7em;line-height:1.4;font-weight:700}
.poster .steps{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6mm;width:100%;margin:8mm 0 0;padding:0;list-style:none;font-size:1.1em;line-height:1.6}
.poster .steps li{display:flex;flex-direction:column;align-items:center;gap:2mm}
.poster .steps b{display:grid;place-items:center;width:10mm;height:10mm;border:.4mm solid currentColor;border-radius:5mm}
.poster.a5 .steps{display:none}
.poster .last{margin-top:auto;font-size:.95em}
</style>`;

export function posterHtml(poster: Poster, options: PageOptions): string {
  const { paper, clinicName, url, phone, doctor } = poster;
  const heading = doctor === null ? 'احجز موعدك من هاتفك' : `احجز عند ${bdi(doctor.name)}`;
  const under =
    doctor === null ? 'اختر الطبيب والوقت، أو خذ رقمًا وتابع الدور من بيتك.' : bdi(doctor.specialty);
  const steps = STEPS.map((step, i) => `<li><b>${String(i + 1)}</b>${step}</li>`).join('');
  const call = phone === null ? '' : ` للحجز بالهاتف: ${ltr(phone)}`;
  const html = `${CSS}<div class="paper ${paper} poster"><span class="clinicName">${bdi(clinicName)}</span><h1>${heading}</h1><p>${under}</p>${qr(url)}<p>افتح كاميرا هاتفك ووجّهها إلى الرمز، أو اكتب العنوان:</p><span class="where">${ltr(url.replace(/^https?:\/\//, ''))}</span><ol class="steps">${steps}</ol><p class="last">بلا تطبيق.${call}</p></div>`;
  return pageHtml('ملصق الصفحة العامة', [{ paper, html }], options);
}
