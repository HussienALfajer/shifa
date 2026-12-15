// The Z report's print from «صندوقي» and «الصناديق» (slice A-06-12; criterion 25): read
// `GET /billing/sessions/:id/z-report?width=` and print it on A-05's print path
// (`../print/print-doc.tsx`). Checkpoint 3 of A-06-12 draws the report.
export type ZWidth = '80' | 'a4';

export function useZPrint(): (sessionId: string, width: ZWidth) => Promise<void> {
  return () => Promise.resolve();
}
