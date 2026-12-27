export type Side = 'right' | 'left' | 'both' | 'midline';
/** The side of a thing in the drawing. */
export type Drawn = 'right' | 'left' | 'midline';
export type SideRule = 'paired' | 'midline' | 'spine';
/** What is looked at from near: its places are finer than those of the whole body. */
export type Area = 'body' | 'hand' | 'foot' | 'spine';

export interface Region {
  id: string;
  name: string;
  /** Which sides may be said of it. */
  rule: SideRule;
  /** Where it is pressed. */
  area: Area;
  /** The place of the whole body it belongs to. */
  parent?: string;
  /** What is seen from near once it is pressed on the whole body. */
  opens?: Exclude<Area, 'body'>;
  /** Not to be seen from the front, or from the back. */
  only?: 'front' | 'back';
}
