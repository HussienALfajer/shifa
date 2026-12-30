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

export type Refused = { code: Schemas['ToothRefusalCode'] } & Partial<{
  reason: Schemas['ToothImpossible'];
  tooth: number;
  teeth: readonly number[];
  recordIds: readonly string[];
  treatments: readonly Schemas['ToothChargeOption'][];
  consent: Schemas['ConsentStanding'];
  consentOn: string | null;
  consentKind: Schemas['ConsentKind'];
}>;
/** What a command was charged as, or what it is asked about (B-02-08). */
export interface FakeCharging {
  readonly asks?: (c: Sent) => readonly Schemas['ToothChargeOption'][] | null;
  readonly charges: (c: Sent) => readonly Schemas['AppliedToothCharge'][];
  /** How the consent to it stands, where it is not in order (B-02-10). */
  readonly stands?: (c: Sent) => {
    word: Schemas['ConsentStanding'];
    on: string | null;
    kind?: Schemas['ConsentKind'];
  } | null;
}

export const refusedOnWire = (
  commandId: string,
  refused: Refused,
): Schemas['RefusedToothCommand'] => ({
  commandId,
  code: refused.code,
  reason: refused.reason ?? null,
  tooth: refused.tooth ?? null,
  teeth: [...(refused.teeth ?? [])],
  recordIds: [...(refused.recordIds ?? [])],
  ...(refused.treatments ? { treatments: [...refused.treatments] } : {}),
  ...(refused.consent ? { consent: refused.consent, consentOn: refused.consentOn ?? null } : {}),
  ...(refused.consentKind ? { consentKind: refused.consentKind } : {}),
});
