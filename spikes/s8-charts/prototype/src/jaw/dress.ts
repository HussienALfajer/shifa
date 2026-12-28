// What is added to one tooth while it is looked at: a line around it, or its inside.
import * as THREE from 'three';
import { glassOf } from './coats.ts';
import { PAINT } from './looks.ts';
import type { Mouth, Placed } from './mouth.ts';
import { inside } from './root.ts';

/** Takes off again what was added. */
export type Undo = () => void;

const ring = new THREE.MeshBasicMaterial({
  color: PAINT.ring,
  side: THREE.DoubleSide,
  stencilWrite: true,
  stencilRef: 1,
  stencilFunc: THREE.NotEqualStencilFunc,
});
const flesh = (color: string, glow: string, power: number) =>
  new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.4,
    emissive: glow,
    emissiveIntensity: power,
  });
const nerve = flesh('#c22a2f', '#e0252b', 0.55);
const packed = flesh('#e8893c', '#e8893c', 0.45);

/** A line around the chosen tooth: the crown a little larger, seen only past its own edge. */
export function outline(seat: Placed, coat: THREE.Material): Undo | undefined {
  const crown = seat.jaw.teeth.get(seat.n)?.crown;
  if (!crown) return undefined;
  const geo = crown.geometry.clone();
  const [p, q] = [geo.getAttribute('position'), geo.getAttribute('normal')];
  for (let i = 0; i < p.count; i++) {
    p.setXYZ(
      i,
      p.getX(i) + q.getX(i) * 0.6,
      p.getY(i) + q.getY(i) * 0.6,
      p.getZ(i) + q.getZ(i) * 0.6,
    );
  }
  const line = new THREE.Mesh(geo, ring);
  line.renderOrder = 5;
  line.name = 'ring';
  seat.jaw.group.add(line);
  Object.assign(coat, { stencilWrite: true, stencilRef: 1, stencilZPass: THREE.ReplaceStencilOp });
  return () => {
    line.removeFromParent();
    geo.dispose();
    coat.stencilWrite = false;
  };
}

/** Through a gap with the gum clear, the teeth of the other side would stand in the empty place.
 * They are shown again by the next `paint`. */
export function clearBehind(m: Mouth, seat: Placed) {
  const across = (s: number) => s * seat.s < 0;
  for (const other of m.seats.values()) {
    const t = other.jaw.teeth.get(other.n);
    if (t && across(other.s) && other.n % 10 >= 3) t.group.visible = false;
  }
  for (const { mesh } of m.jaws.flatMap((j) => j.links)) {
    mesh.geometry.computeBoundingSphere();
    if (across(mesh.geometry.boundingSphere?.center.x ?? 0)) mesh.visible = false;
  }
}

/** The tooth made clear, with its nerve inside, or the filling that took its place. A crown that was
 * just put on stays solid: it is what the patient gets. */
export function openTooth(
  m: Mouth,
  seat: Placed,
  { filled, solid, nerve: has }: { filled: boolean; solid: boolean; nerve: boolean },
): Undo | undefined {
  const t = seat.jaw.teeth.get(seat.n);
  const coat = m.coats.get(seat.n);
  if (!has || !t?.root || !t.crown || !coat) return undefined;
  const { root, crown } = t;
  const pulp = inside(t.shape, t.basis, filled ? packed : nerve);
  pulp.renderOrder = 1;
  seat.jaw.group.add(pulp);
  const old = root.material;
  root.material = glassOf(m.root.m, 0.42);
  const clear = { transparent: true, opacity: 0.5, depthWrite: false, needsUpdate: true };
  if (!solid) Object.assign(coat.m, clear);
  const thin = solid ? [root] : [root, crown];
  for (const x of thin) {
    x.castShadow = false;
    x.renderOrder = 3;
  }
  return () => {
    pulp.removeFromParent();
    root.material = old;
    Object.assign(coat.m, { transparent: false, opacity: 1, depthWrite: true, needsUpdate: true });
    for (const x of thin) {
      x.castShadow = true;
      x.renderOrder = 0;
    }
  };
}
