// The components of B-02 (treatment plans, drawings approved by the owner 2026-12-29), as
// documentation; bundle.ts appends this file to index.d.ts. The source of truth is packages/ui/src.

export interface SignPadProps {
  /** Whose signature it is; shown under the box. */
  label: string;
  /** Each line drawn without lifting: x, y, x, y… in a box of 600 by 180. Empty when left out. */
  value?: { points: number[] }[];
}
export declare const SignPad: (props: SignPadProps) => unknown;
