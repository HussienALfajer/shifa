// The papers' stylesheet, from the approved drawings (`A08Paper`, `A08Sheets`; slice A-08-01): always
// light, black on white, in millimetres and points. It is one constant: a choice of the clinic is a
// class or a number checked as one, never text.
export const PAPERS = {
  a5: { width: 148, height: 210 },
  a4: { width: 210, height: 297 },
} as const;
export type PaperSize = keyof typeof PAPERS;

/** A page box is this much shorter than its paper, so rounding never adds an empty page. */
const SHORTER_MM = 0.4;

const size = (paper: PaperSize) =>
  `size:${String(PAPERS[paper].width)}mm ${String(PAPERS[paper].height)}mm;margin:0`;

/** `@page` for one size, and named pages when papers of two sizes are printed together. */
export function pageCss(papers: readonly PaperSize[]): string {
  const used = [...new Set(papers)];
  const [first = 'a5'] = used;
  if (used.length < 2) return `@page{${size(first)}}`;
  return used.map((p) => `@page ${p}{${size(p)}}.paper.${p}{page:${p}}`).join('');
}

const box = (paper: PaperSize) =>
  `width:${String(PAPERS[paper].width)}mm;height:${String(PAPERS[paper].height - SHORTER_MM)}mm`;

export const STYLE = `
*{box-sizing:border-box}
html,body{margin:0;padding:0;background:#fff}
body{-webkit-print-color-adjust:exact;print-color-adjust:exact}
.paper{position:relative;display:flex;flex-direction:column;overflow:hidden;break-after:page;background:#fff;color:#1d2a26;font-family:'Vazirmatn';font-size:10.5pt;line-height:1.55;font-variant-numeric:tabular-nums;overflow-wrap:anywhere;text-rendering:geometricPrecision}
.doc:last-child>.paper:last-child{break-after:auto}
.paper>*{flex:none}
.paper.a5{${box('a5')};padding:9mm 10mm 7mm}
.paper.a4{${box('a4')};padding:14mm 16mm 10mm;font-size:11.5pt}
.paper.a5.large{font-size:12pt}
.paper.a4.large{font-size:13pt}
.paper.preprinted{padding-block:0}
.paper.tall{height:auto;overflow:visible}
.ltr{direction:ltr;unicode-bidi:isolate}
.nb{white-space:nowrap}
.muted{color:#5b6a63}
[hidden]{display:none!important}
.head{display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:4mm;padding-bottom:3mm;border-bottom:.6mm solid #1f6f5c}
.head.plain{grid-template-columns:minmax(0,1fr) auto}
.head.centre{grid-template-columns:minmax(0,1fr) auto minmax(0,1fr)}
.head.centre .logo{order:2}
.head.centre .clinic{order:1}
.head.centre .doctor{order:3;justify-self:end}
.logo{display:block;object-fit:contain}
.clinic b{display:block;font-size:1.4em;line-height:1.3}
.clinic span,.doctor span{display:block;font-size:.86em}
.doctor{max-width:62mm}
.doctor b{display:block;font-size:1.12em}
.doctor span bdi{display:inline}
.docline{padding-top:2.5mm;font-size:.95em}
.who{display:flex;flex-wrap:wrap;gap:.5mm 6mm;padding-block:2.5mm;border-bottom:.25mm solid #76857e;font-size:.95em}
.who>div{display:flex;gap:1.5mm;align-items:baseline;min-width:0}
.who .wide{flex:1 1 100%}
.who .name{flex:1 1 100%;font-size:1.12em}
.who .grow{flex:1}
.who .more{flex:1.4}
.who .k{color:#5b6a63;flex:none}
.who b{min-width:0}
.mark{align-self:flex-start;margin-top:2mm;padding:.5mm 3mm;border:.4mm solid currentColor;font-weight:700;font-size:.95em}
.across{position:absolute;inset:0;display:grid;place-items:center;overflow:hidden;pointer-events:none}
.across>span{transform:rotate(-24deg);padding:1mm 8mm;border:1mm solid #5b6a63;color:#5b6a63;font-size:38pt;font-weight:700;opacity:.7}
.rx{display:block;width:6.6mm;height:6.6mm;margin-top:2.5mm;color:#1f6f5c}
.lines{margin:1mm 0 0;padding:0;list-style:none}
.lines li{display:grid;grid-template-columns:max(6mm,1.75em) minmax(0,1fr) auto;gap:0 1.5mm;padding-block:1.8mm;border-bottom:.2mm solid #e6dfcf}
.lines .n{font-weight:700;white-space:nowrap}
.lines .d{font-size:1.05em}
.lines .d b{font-weight:700}
.lines .q{font-size:.9em;white-space:nowrap}
.lines .s,.lines .nt{grid-column:2/-1}
.lines .nt{font-size:.9em}
.end{display:flex;justify-content:space-between;margin-top:1.5mm;padding-top:1mm;border-top:.6mm double #1d2a26;font-size:.86em;font-weight:700}
.advice{margin-top:3mm}
.advice p{margin:0}
.report{margin-top:4mm}
.report h1{margin:0 0 3mm;text-align:center;font-size:1.5em;line-height:1.4;font-weight:700}
.report p,.lines.words p{margin:0}
.report .to{margin-bottom:2mm}
.leave{width:100%;margin-top:4mm;border-collapse:collapse;text-align:center}
.leave th,.leave td{padding:1.5mm 2mm;border:.25mm solid #76857e;width:25%}
.leave th{font-size:.9em;font-weight:400;color:#5b6a63}
.leave td{font-weight:700}
.lines.words{margin-top:2mm}
.lines.words li{display:block;padding-block:0;border-bottom:0}
.lines.words .t{padding-top:3mm}
.end.words{border-top:0}
.teeth{margin-top:2.5mm}
.teeth h1{margin:0;font-size:1.3em;line-height:1.4;font-weight:700}
.teeth p{margin:0}
.teeth .sides{display:flex;justify-content:space-between;margin-top:1.5mm;font-size:.78em;color:#5b6a63}
.teeth .mouth{display:block;width:100%;max-height:112mm;fill:#1d2a26;font-family:'Vazirmatn'}
.keys{display:flex;flex-wrap:wrap;gap:.5mm 5mm;margin:1.5mm 0 1mm;padding:0;list-style:none;font-size:.78em}
.keys li{display:flex;align-items:center;gap:1.5mm}
.keys i{display:block;width:3.4mm;height:3.4mm;border:.25mm solid #1d2a26;border-radius:.7mm;font-style:normal;font-size:5mm;line-height:3mm;text-align:center}
.keys .found{background:#1d2a26}
.keys .has{background:radial-gradient(circle at .75mm .75mm,#1f5fbf .35mm,#dfe9f8 .4mm) 0 0/1.5mm 1.5mm}
.keys .plan{background:repeating-linear-gradient(45deg,#fff 0 .5mm,#6d3fd0 .5mm 1mm)}
.keys .out,.keys .gone{border:0}
.keys .out{color:#6d3fd0}
.keys .grey{border:0;background:#cfd6d3}
.lines.words.two{columns:2;column-gap:7mm;font-size:.82em}
.lines.words.two li{padding-block:.6mm;break-inside:avoid}
.offered{margin-top:3mm}
.offered h1{margin:0 0 1mm;font-size:1.3em;line-height:1.4;font-weight:700}
.offered p,.sums p,.until{margin:0}
.offered p{font-size:.86em}
.row{display:grid;grid-template-columns:19mm minmax(0,1fr) 35mm 25mm 30mm;gap:0 2mm;padding-block:1.4mm;border-bottom:.2mm solid #76857e;font-size:.86em}
.row span:not(.nb){display:block}
.row.cols{padding-block:.6mm;border-bottom:.4mm solid #1d2a26;font-size:.78em;font-weight:700}
[data-next]:has(>.cols):has(+.lines>.opens:first-child){display:none}
.lines.offer li{display:block;padding:0;border:0}
.lines.offer h2{margin:3mm 0 .5mm;font-size:1em;line-height:1.4}
.sums{margin-top:3mm;padding:1.5mm 3mm;border:.25mm solid #76857e;border-radius:1mm;font-size:.9em}
.until{margin-top:3mm;font-size:.86em}
.signs{display:grid;grid-template-columns:1.4fr 1fr 1fr;gap:6mm;margin-top:7mm;font-size:.86em}
.signs span{height:13mm;border-bottom:.25mm solid #1d2a26}
.made{margin:2mm 0 0;font-size:.78em;color:#5b6a63}
.signs b{display:block;font-weight:400;font-style:italic}
.signs img{display:block;height:11mm;max-width:100%;margin-top:-3mm;margin-inline-start:18mm;object-fit:contain;mix-blend-mode:multiply}
.signs:has(b,img) span{height:auto;min-height:13mm}
.consent p{line-height:1.6}
.consent p+p{margin-top:1.5mm}
.lines.consent{font-size:.86em}
.lines.consent .risk p{padding-inline-start:4mm}
.lines.consent .risk p::before{content:"•";float:inline-start;margin-inline-start:-4mm}
.taken-back{margin-top:2mm;padding:1mm 3mm;border:.4mm solid #96281f;border-radius:1mm;color:#96281f;font-weight:700;font-size:.9em;text-align:center}
.states{margin:3mm 0 0;font-size:.9em}
.space{flex:1!important}
.sign{display:flex;justify-content:flex-end}
.sign .box{width:58mm;text-align:center;font-size:.9em}
.sign .area{display:flex;align-items:center;justify-content:center;gap:1mm;height:21mm}
.sign .area img{display:block;height:20mm;max-width:100%;min-width:0;flex:0 1 auto;object-fit:contain}
.sign .area img+img,.sign .area img:not(:last-child){max-width:28mm}
.sign .hand{border-bottom:.25mm solid #1d2a26}
.foot{display:flex;justify-content:space-between;gap:4mm;margin-top:2.5mm;padding-top:1.5mm;border-top:.25mm solid #76857e;font-size:.82em}
.foot>span:last-child{flex:none}
.pageno{text-align:end;font-size:.82em}
.rule{height:9mm;border-bottom:.2mm dotted #76857e}
.who .rule{flex:1;height:7mm}
.rules{padding-inline-start:7mm}
.ruler{gap:1mm}
.ruler .mk{position:absolute;inset-inline-start:0;display:flex;align-items:center;gap:2mm;height:0;font-size:.86em}
.ruler .mk i{display:block;border-top:.4mm solid #1d2a26}
.paper.ruler.a5{padding:70mm 10mm 0 0;padding-inline-start:50mm}
.paper.ruler.a4{padding:70mm 16mm 0 0;padding-inline-start:50mm}
.paper.poster{align-items:center;gap:5mm;padding:12mm;text-align:center}
.poster .name{font-size:1.3em;font-weight:700}
.poster h1{margin:0;color:#1f6f5c;font-size:2.5em;line-height:1.4;font-weight:700}
.poster .qr{display:block;width:88mm;height:88mm}
.poster.a5 .qr{width:66mm;height:66mm}
.poster p{margin:0;font-size:1.15em;line-height:1.7}
.poster .number{font-size:1.7em}
.poster .small{font-size:.95em}
@media screen{.paper+.paper,.doc+.doc{margin-top:6mm}}
`;
