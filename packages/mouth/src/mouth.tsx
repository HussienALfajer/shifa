import './mouth.css';
import { MouthFlat } from './flat/mouth-flat.tsx';
import type { Drawing } from './props.ts';
import { MouthSolid, type SolidProps } from './solid/mouth-solid.tsx';

/** The mouth, solid or flat: the same records in, the same presses out. `useDrawing` says which. */
export const Mouth = ({ drawing, ...props }: SolidProps & { readonly drawing: Drawing }) =>
  drawing === 'solid' ? <MouthSolid {...props} /> : <MouthFlat {...props} />;
