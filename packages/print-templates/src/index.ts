// Public surface of @shifa/print-templates: the papers as HTML, for a browser or the server.
export { documentHtml, documentsHtml, type PrintedPage } from './document.ts';
export { FONT_FILES, type FontFile, fontCss } from './fonts.ts';
export { type PagePoster, pagePosterHtml } from './page-poster.ts';
export { PAGES_SCRIPT_HASH, READY_EXPRESSION } from './pages-script.ts';
export { type PageOptions, withSpacesNamed } from './parts.ts';
export { posterHtml } from './poster.ts';
export { reportHtml } from './report-page.ts';
export {
  type PaperColumn,
  type PaperTable,
  type ReportPaper,
  type ReportSource,
  reportPaper,
} from './report-tables.ts';
export { codeText, SECTIONS } from './report-words.ts';
export { samplePage, sampleReportPage } from './sample.ts';
export { blankSheetHtml, measuringSheetHtml } from './sheets.ts';
export { type StatementPaper, statementHtml } from './statement-page.ts';
export { PAPERS, type PaperSize } from './style.ts';
export { FORM_TEXT } from './text.ts';
export { AREA_TEXT, bridgeWords } from './tooth-words.ts';
