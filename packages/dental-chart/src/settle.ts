// A dentist's answer to what two merged charts disagree on (slice B-01-03): what of a question is not
// kept ends, and all it had ended comes back.
import type { Command, CommandOf, Context } from './command.ts';
import type { Outcome } from './decide.ts';
import { type Held, inForce, isOf } from './events.ts';
import { type Mouth, standing, unitsWith } from './mouth.ts';
import { questionsOf, standingIn } from './questions.ts';
import { impossible } from './reasons.ts';
import { takeBack } from './rewrite.ts';

export function settle(mouth: Mouth, command: CommandOf<'settle'>, context: Context): Outcome {
  const { recordId, tooth, keep } = command;
  if (mouth.events.some((e) => e.recordId === recordId)) {
    return { refused: impossible('id_taken') };
  }
  const question = questionsOf(mouth).find((q) => q.tooth === (tooth ?? 0));
  if (!question) return { refused: impossible('nothing_to_settle', tooth) };
  const asked = new Set(question.charts.flat());
  if (keep.some((id) => !asked.has(id))) return { refused: impossible('unknown_record', tooth) };
  const records = standing(mouth.records);
  const held = new Set<Held>();
  for (const r of standingIn(mouth)) {
    if (!asked.has(r.id) || keep.includes(r.id)) continue;
    held.add(r);
    // With what a chart said of the kind of teeth goes all it had said of it before; a bridge whole.
    if (r.subject === 'dentition') for (const d of saidBefore(mouth, r)) held.add(d);
    else if (isOf('tooth')(r)) for (const unit of unitsWith(records, r)) held.add(unit);
  }
  const beside = [...held].filter((r) => r.subject === 'tooth' && !asked.has(r.id));
  if (beside.some((r) => !command.ends.includes(r.id))) {
    return { refused: { code: 'would_end', recordIds: beside.map((r) => r.id) } };
  }
  return takeBack(mouth, command, context, [], {
    held: [...held],
    how: 'replaced',
    reason: null,
    settled: { recordId, tooth },
  });
}

/** What the same chart said of the kind of teeth before. */
function saidBefore(mouth: Mouth, last: Held): Held[] {
  const at = (r: Held) => mouth.events.findIndex((e) => e.id === r.said?.id);
  const sides = mouth.merges
    .flatMap((m) => [m.kept, m.other])
    .filter((visits) => visits.has(last.visitId));
  return standing(mouth.dentitions).filter(
    (d) => sides.every((visits) => visits.has(d.visitId)) && at(d) < at(last),
  );
}

/** An answer of a signed visit was wrong: all of it is taken back, and the question is open again. */
export function unsettle(
  mouth: Mouth,
  command: Command,
  context: Context,
  answer: Held<'settled'>,
  reason: string,
): Outcome {
  const kept = inForce(mouth.events);
  const by = answer.events[0]?.commandId;
  const back = mouth.events.filter(
    (e) => e.commandId === by && e.recordId !== answer.id && kept.has(e.id),
  );
  return takeBack(mouth, command, context, back, { held: [answer], how: 'wrong', reason });
}
