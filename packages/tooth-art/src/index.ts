// The shapes of the 52 teeth and their SVG paths. No React and no DOM: the drawings on the screen
// (@shifa/mouth) and on paper (@shifa/print-templates) are made from the same ones.
export type { Kind, Point, ToothShape } from './shape.ts';
export { drawnAs, isRight, shapeOf } from './teeth.ts';
export { type ToothArt, type Top, toothArt } from './tooth.ts';
