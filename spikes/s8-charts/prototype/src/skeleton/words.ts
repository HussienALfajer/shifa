import type { Draft, Finding, PainKind, Sign } from './model.ts';
import { region } from './regions.ts';
import type { Side } from './types.ts';

export const SIDE: Readonly<Record<Side, string>> = {
  right: 'يمين',
  left: 'يسار',
  both: 'الجهتان',
  midline: 'في الوسط',
};
export const PAIN: Readonly<Record<PainKind, string>> = {
  ache: 'ألم ثقيل',
  sharp: 'ألم حاد طاعن',
  burning: 'حرقة',
  numb: 'خدر',
  tingling: 'تنميل (وخز كالإبر)',
  other: 'ألم آخر',
};
export const SIGN: Readonly<Record<Sign, string>> = {
  swelling: 'تورّم',
  tenderness: 'ألم عند الجس',
  stiffness: 'محدودية الحركة',
  deformity: 'تشوّه',
  fracture: 'كسر',
};

/** «الركبة، يسار», and nothing about a side that was not said. */
export const placeOf = (id: string, side: Side | undefined) =>
  side && region(id).rule !== 'midline' ? `${region(id).name}، ${SIDE[side]}` : region(id).name;

export function whatOf(f: Draft | Finding): string {
  const { pain } = f;
  const parts = [
    pain &&
      `${PAIN[pain.kind]} ${pain.intensity === undefined ? '' : `${String(pain.intensity)} من 10`}`.trim(),
    pain?.radiates && pain.to && `يمتد إلى: ${placeOf(pain.to.region, pain.to.side)}`,
    ...f.signs.map((s) => SIGN[s]),
  ];
  return parts.filter(Boolean).join('، ');
}
