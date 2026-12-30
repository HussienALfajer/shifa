// The components of B-02 (treatment plans, drawings approved by the owner 2026-12-29) as data for
// the design-system bundle: only JSON crosses from a Design canvas into the bundle's React
// (bundle-entry.tsx).
import { useState } from 'react';
import { SignPad as CodeSignPad, type SignPadProps } from '../../src/index.ts';

/** Works in the canvas: a press and a move sign, the button clears. */
export function SignPad({
  label,
  value: first = [],
}: Pick<SignPadProps, 'label'> & Partial<Pick<SignPadProps, 'value'>>) {
  const [value, setValue] = useState(first);
  return <CodeSignPad label={label} value={value} onValueChange={setValue} />;
}
