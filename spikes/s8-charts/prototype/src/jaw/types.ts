import type * as THREE from 'three';
import type { Kind, ToothShape } from '../art/shapes.ts';
import type { Side } from '../perio/model.ts';

/** What changes the shape of a tooth's place; the marks on it are only paint (coats.ts). */
export interface Form {
  gone: boolean;
  implant: boolean;
  implantPlan: boolean;
  /** A tooth that hangs in a bridge, and any unit of one. */
  pontic: boolean;
  bridge: 'existing' | 'planned' | undefined;
}
export type Tint =
  | 'enamel'
  | 'body'
  | 'neck'
  | 'edge'
  | 'root'
  | 'rootEnd'
  | 'gum'
  | 'gumDeep'
  | 'gumPale'
  | 'mucosa'
  | 'vault'
  | 'floor'
  | 'tongue'
  | 'tongueDeep'
  | 'metal'
  | 'plan';
export type Colours = Readonly<Record<Tint, THREE.Color>>;
/** A value in millimetres at a place of a tooth: -1 and 1 are its two sides. */
export type Along = (n: number, side: Side, at: number) => number;

export interface Seat {
  n: number;
  kind: Kind;
  at: THREE.Vector3;
  out: THREE.Vector3;
  mesial: THREE.Vector3;
  /** Along the arch from the midline; above 0 is the patient's left. */
  s: number;
  half: number;
  height: number;
  /** From the middle to the cheek and to the tongue. */
  deepB: number;
  deepL: number;
}
export interface ToothPlace {
  group: THREE.Group;
  crown: THREE.Mesh | undefined;
  root: THREE.Mesh | undefined;
  surfaces: readonly string[];
  basis: THREE.Matrix4;
  shape: ToothShape;
}
/** The gum over the teeth: closed below for the closed jaw, tall and open where it is clear. */
export interface Ridge {
  mesh: THREE.Mesh;
  solid: THREE.BufferGeometry;
  clear: THREE.BufferGeometry;
  /** For each point the tooth it is at and how far to its side. */
  where: readonly (readonly [number, number])[];
  row: number;
}
export interface Jaw {
  upper: boolean;
  group: THREE.Group;
  teeth: ReadonlyMap<number, ToothPlace>;
  seats: readonly Seat[];
  ridge: Ridge;
  /** Closes the ridge from below; the palate or the floor of the mouth, and the tongue. */
  lid: THREE.Mesh;
  rest: readonly THREE.Mesh[];
  links: readonly { mesh: THREE.Mesh; planned: boolean }[];
}
export interface Mats {
  tooth: (n: number, height: number, kind: Kind) => THREE.Material;
  root: THREE.Material;
  gum: THREE.Material;
  fade: THREE.Material;
  plan: THREE.Material;
  link: THREE.Material;
  linkPlan: THREE.Material;
}
