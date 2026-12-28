// Words and tones of the gum exam, and the line over the mouth while it is measured.
import { called, DEEP, type Exam, type Field, keyOf, VERY_DEEP } from '../perio/model.ts';
import type { useEntry } from '../perio/use-entry.ts';
import { sideWord } from '../perio/words.ts';

export type Entering = ReturnType<typeof useEntry>;
export const FIELDS: readonly { value: Field; name: string }[] = [
  { value: 'depth', name: 'عمق الجيب' },
  { value: 'margin', name: 'حافة اللثة' },
];

export const depthTone = (v: number | undefined) =>
  v === undefined ? undefined : v >= VERY_DEEP ? 'very' : v >= DEEP ? 'deep' : 'fine';

/** What the last press did, so that it can be read back without looking for it. */
export function gumLine(entry: Pick<Entering, 'last' | 'field' | 'note'>, exam: Exam): string {
  const { last, field, note } = entry;
  if (note === 'zero') return 'لم يُسجّل شيء: 0 ليس عمقًا. للعدد 10 اضغط 1 ثم 0.';
  if (typeof note === 'object') return note.said;
  if (note !== undefined) return `تُخطّي السن ${String(note)}، وبقي ما سُجّل عليه محفوظًا.`;
  if (!last)
    return 'اكتب الأعماق بالترتيب، أو اضغط سنًا لتبدأ منه. الأرقام هنا أعماق، لا أرقام أسنان.';
  // As they were called out, so that a wrong one is heard at once.
  const three = called(last.n, last.side)
    .map((site) => exam[keyOf({ ...last, site })]?.[field])
    .filter((v) => v !== undefined);
  const what = FIELDS.find((f) => f.value === field)?.name ?? '';
  return `سُجّل: السن ${String(last.n)}، ${sideWord(last.side, last.n)}، ${what}: \u2066${three.join('  ')}\u2069`;
}
