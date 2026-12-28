import { SIGN } from './catalogue.ts';
import type { Sign } from './mouth.ts';

export function SignMark({ sign, planned }: Sign) {
  return (
    <i className="sign" data-sign={sign} data-planned={planned}>
      <svg viewBox="0 0 16 16" aria-hidden="true">
        <path d={SIGN[sign]} />
      </svg>
    </i>
  );
}
