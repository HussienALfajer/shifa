// «اطبع» on a statement (slice A-12-06; drawing `A12Sheets`; spec A-12 criterion 19): the whole
// statement on A4 from the browser, every line with the amount the patient paid in their own
// currency. The server reads every line for it.
import { useProfile } from '../../account/data.ts';
import { useSameMember } from '../../clinical/same-member.ts';
import { printHtml, statementPaperHtml } from '../../print/document-page.ts';
import { useShell } from '../../providers.tsx';
import type { ReportsPlace } from '../frame.tsx';
import { readWhole, type Which } from './data.ts';

/** Prints it; false when it was not printed. */
export function useStatementPrint({ session, clinicName }: ReportsPlace, which: Which) {
  const { shell } = useShell();
  const maker = useProfile(session.userId).data?.name ?? '';
  const sameMember = useSameMember();
  return async (): Promise<boolean> => {
    const here = sameMember();
    try {
      const statement = await readWhole(shell.api, which);
      // Whoever sits here now is not who asked: nothing opens over their page.
      if (!here()) return true;
      await printHtml(
        statementPaperHtml({
          statement,
          clinicName,
          maker,
          madeAt: new Date().toISOString(),
        }),
        here,
      );
      return true;
    } catch {
      return false;
    }
  };
}
