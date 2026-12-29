// Public surface of @shifa/mouth. three.js is not loaded by any of it: the solid mouth asks for it
// when it is shown.
export {
  BUDGET,
  type Device,
  drawingFor,
  type Failure,
  SLOW_KEY,
  tooSlow,
  useDrawing,
  WISH_KEY,
} from './drawing.ts';
export {
  hasSign,
  isFront,
  type Marks,
  type MouthMarks,
  type MouthSigns,
  marksOf,
  NO_MARKS,
  type Recorded,
  recordsOn,
  SIGNS,
  type Sign,
  type SignItem,
  shownOn,
  signsOf,
  TONES,
  type Tone,
  toneOf,
} from './marks.ts';
export { Mouth } from './mouth.tsx';
export { PatientMark, PatientMouthPicture } from './patient/still-mouth.tsx';
export { hasPicture, ItemPicture, ToothPicture } from './picture.tsx';
export type { Drawing, MouthProps, Pieces } from './props.ts';
export type { DrawnTooth, PatientKind } from './still/draw.ts';
export {
  atTime,
  firstLook,
  isDeep,
  NEAREST,
  nearer,
  type ToldLook,
  type ToldTime,
  type Turn,
  VIEWS,
  type ViewName,
} from './told/look.ts';
export type { ToldProps, ToldWords } from './told/props.ts';
export { ToldMouth } from './told/told-mouth.tsx';
export { digitOf, useTyped } from './typed.ts';
export {
  itemName,
  type MouthWords,
  mouthWords,
  plainSurface,
  type Say,
  signName,
  surfaceName,
  toneName,
  toothLabel,
  toothName,
} from './words.ts';
