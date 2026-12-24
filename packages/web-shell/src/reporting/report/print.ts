// «اطبع من المتصفح» (slice A-12-05; spec A-12 criterion 29; screen contract, `pdf_unavailable`): the
// report on the page printed on the paper its PDF is made of, with the figures and groups that are
// here and without the lists behind them, which only the file reads whole.
import { reportPaper } from '@shifa/print-templates';
import { useProfile } from '../../account/data.ts';
import { useSameMember } from '../../clinical/same-member.ts';
import { printHtml, reportPaperHtml } from '../../print/document-page.ts';
import { countText, type Report } from '../format.ts';
import type { ReportsPlace } from '../frame.tsx';
import { useReportingText } from '../text.ts';

/** Prints a report; false when it was not printed. */
export function useReportPrint({ session, branches, clinicName }: ReportsPlace) {
  const maker = useProfile(session.userId).data?.name ?? '';
  const sameMember = useSameMember();
  const text = useReportingText();
  return async (read: () => Promise<Report>): Promise<boolean> => {
    const here = sameMember();
    try {
      const report = await read();
      // Whoever sits here now is not who asked: nothing opens over their page.
      if (!here()) return true;
      const { branchIds, memberIds } = report.filters;
      const names = new Map(
        report.filters.groupBy === 'doctor' ? report.groups.map((g) => [g.key, g.label]) : [],
      );
      const paper = reportPaper({
        report,
        sections: new Map(),
        clinic: {
          name: clinicName,
          secondLine: null,
          footer: null,
          address: null,
          phones: [],
          logo: null,
        },
        maker,
        branchNames: branches.filter((b) => branchIds.includes(b.id)).map((b) => b.name),
        memberNames: memberIds.flatMap((id) => names.get(id) ?? []),
        count: report.rowCount,
      });
      const shown = report.groups.length;
      // The total is of them all: a paper with only the first of them says so in its title.
      const title =
        report.rowCount > shown
          ? text('printCut', {
              title: paper.title,
              shown: countText(shown),
              all: countText(report.rowCount),
            })
          : paper.title;
      await printHtml(reportPaperHtml({ ...paper, title }), here);
      return true;
    } catch {
      return false;
    }
  };
}
