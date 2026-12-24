// The parts every paper shares: the page around it, the letterhead, the doctor, the signature and
// the footer (spec A-08 criteria 24, 28–30). Each returns HTML with its data already escaped.
import type { PageData, PageImages, PrintLayout } from '@shifa/contracts';
import { PAGES_SCRIPT, PAGES_SCRIPT_HASH } from './pages-script.ts';
import { type PaperSize, pageCss, STYLE } from './style.ts';
import { bdi, esc, LICENCE_TEXT, ltr, TITLE_TEXT } from './text.ts';

export interface PageOptions {
  /** `fontCss(urlOf)`: where this caller keeps the font's files. */
  readonly fontCss: string;
}

/** One paper of a print: its size and its first page. */
export interface Sheet {
  readonly paper: PaperSize;
  readonly html: string;
}

/**
 * What the page may load: its own style, this one script by its hash, the font's files and pictures
 * written in it. Nothing else, whatever a name or a note holds.
 */
const POLICY = [
  "default-src 'none'",
  "style-src 'unsafe-inline'",
  `script-src 'sha256-${PAGES_SCRIPT_HASH}'`,
  "font-src 'self' file: data:",
  'img-src data:',
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

/** Everything around a page's content: its policy, its style and the script that says it is ready. */
export const documentShell = (title: string, css: string, body: string) =>
  `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${POLICY}">
<title>${esc(title)}</title>
<style>${css}</style>
</head>
<body>
${body}
<script>${PAGES_SCRIPT}</script>
</body>
</html>
`;

/** The whole page. `title` names the kind and the number only: a PDF keeps it, a browser shows it. */
export const pageHtml = (title: string, sheets: readonly Sheet[], { fontCss }: PageOptions) =>
  documentShell(
    title,
    `${fontCss}\n${pageCss(sheets.map((s) => s.paper))}${STYLE}`,
    sheets.map(({ html }) => `<section class="doc">${html}</section>`).join('\n'),
  );

const PICTURE = /^data:image\/png;base64,[A-Za-z0-9+/]+=*$/;
/** A picture the server made, or nothing: an address never reaches the page. */
export const picture = (url: string | null): string | null =>
  url !== null && PICTURE.test(url) ? url : null;

type Clinic = PageData['clinic'];
type Doctor = PageData['doctor'];

const LOGO_MM = { right: 14, centre: 17 } as const;
const LOGO_WIDEST_MM = 34;

function logoImg(clinic: Clinic, place: 'right' | 'centre', url: string): string {
  const high = LOGO_MM[place];
  const ratio = clinic.logo ? clinic.logo.width / clinic.logo.height : 1;
  const wide = Math.min(LOGO_WIDEST_MM, high * ratio).toFixed(2);
  return `<img class="logo" style="width:${wide}mm;height:${String(high)}mm" src="${url}" alt="">`;
}

/** A name written with its title in the team already is not given it twice: «د. د. سامر». */
export const doctorName = ({ title, name }: Doctor): string =>
  `<b>${bdi(`${TITLE_TEXT[title]} ${name.replace(/^(أ\.\s*)?د\.\s*/u, '')}`)}</b>`;

const licence = ({ licence: held }: Doctor): string | null =>
  held === null ? null : `${LICENCE_TEXT[held.kind]} ${ltr(held.number)}`;

function letterhead(clinic: Clinic, doctor: Doctor, layout: PrintLayout, logo: string | null) {
  const url = layout.logo === 'none' ? null : picture(logo);
  const place = layout.logo === 'centre' ? 'centre' : 'right';
  const kind = url === null ? ' plain' : place === 'centre' ? ' centre' : '';
  const said = licence(doctor);
  return `<div class="head${kind}">${url === null ? '' : logoImg(clinic, place, url)}<div class="clinic"><b>${bdi(clinic.name)}</b>${
    clinic.secondLine === null ? '' : `<span>${bdi(clinic.secondLine)}</span>`
  }</div><div class="doctor">${doctorName(doctor)}${
    doctor.specialty === null ? '' : `<span>${bdi(doctor.specialty)}</span>`
  }${said === null ? '' : `<span>${said}</span>`}</div></div>`;
}

/** Millimetres left empty; a number within a page, whatever was stored. */
const empty = (mm: number, where: 'top' | 'bottom') =>
  `<div class="empty ${where}" style="height:${String(Math.min(100, Math.max(0, Math.round(mm))))}mm"></div>`;

/** On paper printed beforehand: its height left empty, then the doctor. */
function doctorLine(doctor: Doctor, topMm: number): string {
  const said = licence(doctor);
  return `${empty(topMm, 'top')}<div class="docline">${[
    doctorName(doctor),
    ...(doctor.specialty === null ? [] : [bdi(doctor.specialty)]),
    ...(said === null ? [] : [said]),
  ].join(' · ')}</div>`;
}

/** What stands above the patient. */
export const headOf = (
  { clinic, doctor }: { clinic: Clinic; doctor: Doctor },
  layout: PrintLayout,
  logo: string | null,
): string =>
  layout.header === 'system'
    ? letterhead(clinic, doctor, layout, logo)
    : doctorLine(doctor, layout.topMm);

const PAGE_NUMBER =
  'صفحة <bdi class="ltr" data-page>1</bdi> من <bdi class="ltr" data-pages>1</bdi>';
/** The least a printer leaves at the foot of a page that asks for none. */
const LEAST_BOTTOM_MM = 6;

/** The clinic's own words and «صفحة 1 من 2»; on paper printed beforehand the page number alone. */
export function footOf({ footer, address, phones }: Clinic, layout: PrintLayout): string {
  if (layout.header === 'preprinted') {
    const bottom = Math.max(LEAST_BOTTOM_MM, layout.bottomMm);
    return `<div class="pageno">${PAGE_NUMBER}</div>${empty(bottom, 'bottom')}`;
  }
  const said = [...[footer, address].filter((t) => t !== null).map(bdi), ...phones.map(ltr)].join(
    ' · ',
  );
  return `<div class="foot"><span>${said}</span><span>${PAGE_NUMBER}</span></div>`;
}

/** CSS text of words: nothing in them ends the string or the style. */
export const cssText = (words: string) => `"${words.replace(/["\\<\n]/g, '')}"`;

/**
 * The page as a screen shows it, with the two spaces left on paper printed beforehand outlined and
 * named (`A08Branding`). For looking at only: what is printed is the page as it was.
 */
export const withSpacesNamed = (html: string, words: { top: string; bottom: string }): string =>
  html.replace(
    '</head>',
    () =>
      `<style>.empty{display:flex;align-items:center;justify-content:center;outline:.3mm dashed;outline-offset:-1mm;font-size:.85em}.empty.top::before{content:${cssText(words.top)}}.empty.bottom::before{content:${cssText(words.bottom)}}</style></head>`,
  );

/** The space to sign and stamp by hand, or the pictures the doctor chose (criterion 30). */
export function signature(images: Pick<PageImages, 'signature' | 'stamp'> | null): string {
  const pictures = images
    ? [images.signature, images.stamp]
        .map(picture)
        .filter((url) => url !== null)
        .map((url) => `<img src="${url}" alt="">`)
    : [];
  const area = images
    ? `<div class="area">${pictures.join('')}</div>`
    : '<div class="area hand"></div>';
  return `<div class="sign" data-tail="after"><div class="box">${area}<span>توقيع الطبيب وختمه</span></div></div>`;
}

export const paperClass = ({ paper, text, header }: PrintLayout): string =>
  ['paper', paper, ...(text === 'large' ? ['large'] : []), header].join(' ');
