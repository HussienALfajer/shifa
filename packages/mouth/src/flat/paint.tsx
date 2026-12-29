// The paints of the flat drawings, on the light values of the tokens: a flat tooth always lies on a
// light sheet (data-theme="light").
import { type ReactNode, useCallback, useId } from 'react';

export const INK = {
  finding: 'var(--shifa-color-clinical-finding)',
  existing: 'var(--shifa-color-clinical-existing)',
  planned: 'var(--shifa-color-clinical-planned)',
  metal: 'var(--shifa-color-clinical-bg-metal)',
  line: 'var(--shifa-color-clinical-tooth-border-line)',
  soft: 'var(--shifa-color-clinical-tooth-border-line-soft)',
  root: 'var(--shifa-color-clinical-tooth-border-root)',
  back: 'var(--shifa-color-clinical-tooth-bg-dentine-shade)',
  paper: 'var(--shifa-color-clinical-sheet-bg-light)',
  gone: 'var(--shifa-color-text-muted)',
  cross: 'var(--shifa-color-text-default)',
  picked: 'var(--shifa-color-brand-primary)',
} as const;

/** Names the gradients and patterns of one drawing: `paint('enamel')` is what `fill` takes. */
export type Paint = (name: 'enamel' | 'dentine' | 'planned' | 'plannedOver' | 'caries') => string;

/** One set of paints for a drawing, and the names by which its teeth use them. */
export function usePaints(): readonly [ReactNode, Paint] {
  const id = useId();
  const enamel = 'var(--shifa-color-clinical-tooth-bg-enamel)';
  const shade = 'var(--shifa-color-clinical-tooth-bg-enamel-shade)';
  const dentine = 'var(--shifa-color-clinical-tooth-bg-dentine)';
  return [
    <defs key="paints">
      <linearGradient id={`${id}enamel`}>
        <stop offset="0" stopColor={shade} />
        <stop offset=".3" stopColor={enamel} />
        <stop offset=".62" stopColor={enamel} />
        <stop offset="1" stopColor={shade} />
      </linearGradient>
      <linearGradient id={`${id}dentine`}>
        <stop offset="0" stopColor={INK.back} />
        <stop offset=".35" stopColor={dentine} />
        <stop offset="1" stopColor={INK.back} />
      </linearGradient>
      <pattern
        id={`${id}planned`}
        width="15"
        height="15"
        patternUnits="userSpaceOnUse"
        patternTransform="rotate(45)"
      >
        <rect width="15" height="15" fill={INK.paper} />
        <rect x="1.5" width="7.5" height="15" fill={INK.planned} />
      </pattern>
      {/* Over decay or a filling, which stays to be seen between the stripes. */}
      <pattern
        id={`${id}plannedOver`}
        width="15"
        height="15"
        patternUnits="userSpaceOnUse"
        patternTransform="rotate(45)"
      >
        <rect x="1.5" width="6" height="15" fill={INK.planned} />
      </pattern>
      {/* Decay is spotted, a filling is plain: they differ without their colours too. */}
      <pattern id={`${id}caries`} width="14" height="14" patternUnits="userSpaceOnUse">
        <rect width="14" height="14" fill={INK.finding} />
        <circle cx="4" cy="4" r="1.9" fill={INK.cross} opacity=".6" />
        <circle cx="11" cy="11" r="1.9" fill={INK.cross} opacity=".6" />
      </pattern>
    </defs>,
    useCallback<Paint>((name) => `url(#${id}${name})`, [id]),
  ];
}

export const DASH = { strokeDasharray: '9 7' } as const;
