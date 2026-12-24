// Public surface of @shifa/print-templates: the papers as HTML, for a browser or the server.
export { documentHtml, documentsHtml, type PrintedPage } from './document.ts';
export { FONT_FILES, type FontFile, fontCss } from './fonts.ts';
export { READY_EXPRESSION } from './pages-script.ts';
export { type PageOptions, withSpacesNamed } from './parts.ts';
export { samplePage, sampleReportPage } from './sample.ts';
export { blankSheetHtml, measuringSheetHtml } from './sheets.ts';
export { PAPERS, type PaperSize } from './style.ts';
