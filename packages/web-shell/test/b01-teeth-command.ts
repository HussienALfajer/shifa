// A command of the wire as the rules of @shifa/dental-chart take it (slice B-01-05): what apps/api does
// with it (`teeth-commands.ts`), for the server of the tests.
import type { Schemas } from '@shifa/api-client-ts';
import type { Command, Said } from '@shifa/dental-chart';
import { must } from './a03-support.ts';

export type Sent = Schemas['ToothCommand'];

const saidOf = ({
  status,
  surfaces,
  detail,
  detailText,
  reason,
  reasonText,
  referred,
  doneOn,
}: Partial<Sent>): Partial<Said> =>
  Object.fromEntries(
    Object.entries({
      status,
      surfaces,
      detail,
      detailText,
      reason,
      reasonText,
      referred,
      doneOn,
    }).filter(([, value]) => value !== undefined),
  );

export function commandOf(c: Sent): Command {
  const common = {
    commandId: c.commandId,
    baseVersions: new Map(c.baseVersions.map((v) => [v.tooth, v.version] as const)),
    after: c.after,
    ends: c.ends,
  };
  const recordId = c.recordId ?? '';
  const tooth = c.tooth ?? 0;
  switch (c.kind) {
    case 'add':
      return {
        ...common,
        kind: 'add',
        item: must(c.item, 'item'),
        said: saidOf(c),
        parts: must(c.parts, 'parts').map((p) => ({
          ...{ tooth: null, beside: false, area: null, role: null },
          ...p,
        })),
        groupId: c.groupId ?? null,
      };
    case 'change':
      return { ...common, kind: 'change', recordId, said: saidOf(c) };
    case 'mark_done':
      return { ...common, kind: 'mark_done', recordId, doneOn: c.doneOn ?? null };
    case 'mark_wrong':
      return { ...common, kind: 'mark_wrong', recordId, reason: must(c.wrongReason, 'why') };
    case 'remove':
    case 'set_aside':
    case 'undo':
      return { ...common, kind: c.kind, recordId };
    case 'settle':
      return { ...common, kind: 'settle', recordId, tooth: c.tooth ?? null, keep: c.keep ?? [] };
    case 'dentition':
      return {
        ...common,
        kind: 'dentition',
        recordId,
        teeth: { dentition: must(c.dentition, 'dentition'), milkTeeth: c.milkTeeth ?? [] },
      };
    case 'note':
      return { ...common, kind: 'note', recordId, tooth, text: must(c.text, 'text') };
    case 'diagnosis':
      return {
        ...common,
        kind: 'diagnosis',
        recordId,
        tooth,
        diagnosis: {
          kind: c.diagnosisKind ?? 'caries',
          text: c.text ?? `من القائمة: ${c.diagnosisCode ?? ''}`,
          code: c.diagnosisCode ?? null,
          listVersion: c.listVersion ?? null,
        },
      };
  }
}
