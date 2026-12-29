// Notes, diagnoses and the kind of teeth (spec B-01a criteria 5, 6, 17).
import type { CommandOf, Context } from './command.ts';
import type { Outcome } from './decide.ts';
import type { DiagnosisValues, NoteValues } from './events.ts';
import { type Mouth, standing, teethAs } from './mouth.ts';
import { impossible } from './reasons.ts';
import { settled, writer } from './rewrite.ts';
import { sharesPlace, stands, type Teeth, teethIn } from './teeth.ts';

/** The same of the list, whatever its version calls it. */
const isSameItem = (a: NoteValues | DiagnosisValues, b: DiagnosisValues) =>
  'code' in a && a.code !== null && a.code === b.code;

/** One note stands on a tooth, and the next takes its place; diagnoses stand side by side. */
export function wordEvents(
  mouth: Mouth,
  command: CommandOf<'note'> | CommandOf<'diagnosis'>,
  context: Context,
): Outcome {
  const { recordId, tooth } = command;
  if (!stands(mouth.teeth, tooth)) return { refused: impossible('not_for_dentition', tooth) };
  const w = writer(mouth, command, context);
  const held = command.kind === 'note' ? mouth.notes : mouth.diagnoses;
  const own = held.find((r) => r.id === recordId);
  if (own) {
    if (own.ended) return { refused: { code: 'already_ended' } };
    const mine = own.said?.visitId === context.visit.id && own.tooth === tooth;
    if (!mine) return { refused: impossible('not_allowed') };
  } else if (mouth.events.some((e) => e.recordId === recordId)) {
    return { refused: impossible('id_taken') };
  }
  const kind = own ? 'changed' : 'added';
  const others = standing<'note' | 'diagnosis', (typeof held)[number]['events'][number]>(held);
  const same = others.some((r) => {
    if (r.tooth !== tooth || r.id === recordId) return false;
    return command.kind === 'note'
      ? r.values.text === command.text
      : r.values.text === command.diagnosis.text || isSameItem(r.values, command.diagnosis);
  });
  if (same) return { refused: impossible('already_recorded', tooth) };
  if (command.kind === 'diagnosis') {
    w.write({ recordId, tooth }, { subject: 'diagnosis', kind, values: command.diagnosis });
    return { events: w.events };
  }
  w.write({ recordId, tooth }, { subject: 'note', kind, values: { text: command.text } });
  if (!own) {
    for (const record of standing(mouth.notes).filter((r) => r.tooth === tooth)) {
      const end = { how: 'replaced', surfaces: null, reason: null, byRecordId: recordId } as const;
      w.ended(record, end);
    }
  }
  return { events: w.events };
}

const sameTeeth = (a: Teeth, b: Teeth) =>
  a.dentition === b.dentition && teethIn(a).join() === teethIn(b).join();

/**
 * The teeth as the dentist says they stand. A tooth that makes way keeps its findings, and what was
 * planned on it ends; one in a bridge does not change, and none loses its place.
 */
export function dentitionEvents(
  mouth: Mouth,
  command: CommandOf<'dentition'>,
  context: Context,
): Outcome {
  if (mouth.events.some((e) => e.recordId === command.recordId)) {
    return { refused: impossible('id_taken') };
  }
  const teeth = teethAs(command.teeth.dentition, command.teeth.milkTeeth);
  if (mouth.teethBy === 'dentist' && sameTeeth(teeth, mouth.teeth)) {
    return { refused: impossible('already_recorded') };
  }
  const leaving = standing(mouth.records).filter(
    (r) => r.tooth !== null && !stands(teeth, r.tooth) && stands(mouth.teeth, r.tooth),
  );
  for (const { tooth, values } of leaving) {
    const place = tooth === null ? null : sharesPlace(tooth);
    if (values.item === 'bridge') return { refused: impossible('tooth_in_bridge', tooth) };
    if (place === null || !stands(teeth, place)) {
      return { refused: impossible('recorded_tooth_lost', tooth) };
    }
  }
  const plans = leaving.filter((r) => r.values.status === 'planned');
  if (plans.some((r) => !command.ends.includes(r.id))) {
    return { refused: { code: 'would_end', recordIds: plans.map((r) => r.id) } };
  }
  const w = writer(mouth, command, context);
  const at = { recordId: command.recordId, tooth: null };
  w.write(at, { subject: 'dentition', kind: 'added', values: teeth });
  for (const record of plans) {
    const byRecordId = command.recordId;
    w.ended(record, { how: 'replaced', surfaces: null, reason: null, byRecordId });
  }
  return settled(mouth, w.events);
}
