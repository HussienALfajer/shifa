// The dentist's probe standing in a pocket, a band for every millimetre from its tip.
import * as THREE from 'three';
import { isRight } from '../art/tooth.ts';
import type { Pocket } from '../mouth/stories.ts';
import { V } from './maths.ts';
import type { Placed } from './mouth.ts';

export interface Tag {
  text: string;
  kind: 'deep' | 'fine';
  /** In the jaw's own place. */
  at: THREE.Vector3;
}
export interface Probe {
  group: THREE.Group;
  tags: readonly Tag[];
}
const LENGTH = 16;
const BANDS = 12;

/** What stands in the pocket is seen through the gum, fainter than what stands out of it. */
function rod(depth: number): THREE.Group {
  const g = new THREE.Group();
  const steel = new THREE.MeshPhysicalMaterial({
    color: '#d7dee4',
    metalness: 0.9,
    roughness: 0.25,
  });
  const black = new THREE.MeshPhysicalMaterial({ color: '#15191c', roughness: 0.5 });
  const within = (m: THREE.MeshPhysicalMaterial) =>
    Object.assign(m.clone(), { transparent: true, opacity: 0.38, depthWrite: false });
  const [steelIn, blackIn] = [within(steel), within(black)];
  const wide = (i: number) => 0.3 + i * 0.012;
  for (let i = 0; i < LENGTH; i++) {
    const band = new THREE.CylinderGeometry(wide(i), wide(i - 1), 1, 20);
    const dark = i % 2 === 1 && i < BANDS;
    const inside = i < depth;
    const part = new THREE.Mesh(band, dark ? (inside ? blackIn : black) : inside ? steelIn : steel);
    part.position.y = i + 0.5;
    part.castShadow = !inside;
    g.add(part);
  }
  g.add(new THREE.Mesh(new THREE.SphereGeometry(0.42, 20, 14), steelIn));
  return g;
}

/** `limit`: the healthy depth is written beside it; it holds for teeth, not for implants.
 * `reach`: how much of the place is taken by what stands there. */
export function createProbe(
  seat: Placed,
  { side, site, depth }: Pocket,
  limit: boolean,
  reach: number,
): Probe {
  const { where, row, mesh } = seat.jaw.ridge;
  const p = mesh.geometry.getAttribute('position');
  const down = mesh.geometry.getAttribute('aGum');
  const at = { D: -0.72, C: 0, M: 0.72 }[site] * reach * (isRight(seat.n) ? 1 : -1);
  let best = 0;
  let least = Number.POSITIVE_INFINITY;
  where.forEach(([n, d], k) => {
    if (n !== seat.n || k % row < 32 !== (side === 'buccal')) return;
    const off = Math.abs(d - at) * 6 + Math.abs(down.getX(k) - depth);
    if (off < least) [least, best] = [off, k];
  });
  const up = V(0, seat.jaw.upper ? -1 : 1, 0);
  const out = seat.out.clone().multiplyScalar(side === 'buccal' ? 1 : -1);
  const group = rod(depth);
  group.position.fromBufferAttribute(p, best).addScaledVector(out, 0.55);
  const lean = up.clone().addScaledVector(out, 0.1).normalize();
  group.quaternion.setFromUnitVectors(V(0, 1, 0), lean);
  // Beside the probe, away from the front teeth: how deep it went, and where a healthy one stops.
  const aside = V(seat.mesial.x, 0, seat.mesial.z).normalize();
  const beside = (far: number, high: number) =>
    group.position.clone().addScaledVector(up, high).addScaledVector(aside, -far);
  return {
    group,
    tags: [
      { text: `${String(depth)} مم`, kind: 'deep', at: beside(3.6, 0) },
      ...(limit
        ? [{ text: 'السليم حتى 3 مم', kind: 'fine' as const, at: beside(6.2, depth - 3) }]
        : []),
    ],
  };
}
