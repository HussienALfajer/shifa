// What is different between the mouth the patient has and the mouth as it is now, in words.
import { allTeeth } from '../dental/model.ts';
import { linesOf, type Mouth, WIDE_NAME } from './mouth.ts';

const linesBy = (m: Mouth) =>
  new Map(
    allTeeth(m.chart)
      .flatMap((n) => linesOf(m, n))
      .map((l) => [l.key, l]),
  );
const named = (l: { n: number; name: string; layer: string }) =>
  `السن ${String(l.n)}: ${l.layer === 'planned' && l.name !== 'قلع' ? 'خطة ' : ''}${l.name}`;

export function changesSince(copy: Mouth, m: Mouth): string[] {
  const [old, now] = [linesBy(copy), linesBy(m)];
  const wrong = m.ended.filter(
    (e) => e.kind === 'wrong' && !copy.ended.some((x) => x.words === e.words && x.n === e.n),
  );
  const gone = [...old.values()].filter((l) => !now.has(l.key));
  const fresh = [...now.values()].filter((l) => !old.has(l.key));
  return [
    ...wrong.map((e) => `السن ${String(e.n)}: أُنهي «${e.words}» لأنه سُجّل خطأً`),
    ...gone.filter((l) => !wrong.some((e) => e.n === l.n)).map((l) => `${named(l)}، انتهى`),
    ...fresh.map((l) => `${named(l)}، جديد`),
    ...m.wide
      .filter((w) => !copy.wide.some((x) => x.id === w.id && x.layer === w.layer))
      .map((w) => `${WIDE_NAME[w.item]}، ${w.area}`),
  ];
}
