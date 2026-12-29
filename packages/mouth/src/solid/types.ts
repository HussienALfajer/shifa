import type { Kind } from '@shifa/tooth-art';
import type * as THREE from 'three';

/** What changes the gum around a tooth's place; the marks on the tooth are only paint (coats.ts). */
export interface Form {
  /** No crown stands here; or it stands on nothing, in a bridge. */
  readonly gone: boolean;
  readonly implant: 'existing' | 'planned' | null;
  readonly pontic: boolean;
  readonly bridge: 'existing' | 'planned' | null;
}
/** Where one tooth stands in its jaw, in millimetres. */
export interface Seat {
  readonly n: number;
  readonly kind: Kind;
  /** The middle of its neck, and the way to the cheek. */
  readonly at: THREE.Vector3;
  readonly out: THREE.Vector3;
  /** Along the arch from the midline; above 0 is the patient's left. */
  readonly s: number;
  readonly half: number;
  readonly height: number;
  /** From the middle to the cheek and to the tongue. */
  readonly deepB: number;
  readonly deepL: number;
  /** From the tooth's own axes to the jaw's: x to mesial, y to the cheek, z from neck to edge. */
  readonly basis: THREE.Matrix4;
}
