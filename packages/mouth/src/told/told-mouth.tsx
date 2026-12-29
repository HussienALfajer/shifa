import '../mouth.css';
import type { Drawing } from '../props.ts';
import type { ToldProps } from './props.ts';
import { ToldFlat } from './told-flat.tsx';
import { ToldSolid } from './told-solid.tsx';

/** The mouth as it is explained to the patient, on the sheet of a dark room: the same story on both
 * drawings. What is said of it, and the buttons, are the page's. */
export const ToldMouth = ({ drawing, ...props }: ToldProps & { readonly drawing: Drawing }) =>
  drawing === 'solid' ? <ToldSolid {...props} /> : <ToldFlat {...props} />;
