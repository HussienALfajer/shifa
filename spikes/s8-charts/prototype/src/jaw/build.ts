// One jaw: its teeth on the arch, the gum around them, and what lies inside.
import * as THREE from 'three';
import { archWay, jawScale, seatTeeth } from './arch.ts';
import { buildRidge } from './gum.ts';
import { buildLid, buildRoof, buildTongue } from './roof.ts';
import type { Along, Colours, Form, Jaw, Mats } from './types.ts';

export function buildJaw(
  upper: boolean,
  list: readonly number[],
  states: Readonly<Record<number, Form>>,
  recession: Along,
  C: Colours,
  mats: Mats,
): Jaw {
  const dir = upper ? -1 : 1;
  const scale = jawScale(list.length / 2);
  const way = archWay(upper, scale);
  const { seats, teeth } = seatTeeth(upper, list, states, way, C, mats);
  const { ridge, base, inner } = buildRidge(upper, seats, states, way, recession, C, mats.gum);
  const lid = buildLid(base, mats.gum);
  const rest = [buildRoof(upper, inner, C, upper ? mats.gum : mats.fade)];
  if (!upper) rest.push(buildTongue(scale, C, mats.fade));
  const links = seats.slice(1).flatMap((b, i) => {
    const a = seats[i]!;
    const [p, q] = [states[a.n], states[b.n]];
    if (!p?.bridge || !q?.bridge || !(p.pontic || q.pontic)) return [];
    const planned = p.bridge === 'planned' || q.bridge === 'planned';
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(1, 28, 20),
      planned ? mats.linkPlan : mats.link,
    );
    mesh.position.copy(a.at).add(b.at).multiplyScalar(0.5);
    mesh.position.y += dir * (a.height + b.height) * 0.2;
    mesh.scale.set(2.7, 1.7, 2.7);
    mesh.userData = { n: b.n };
    mesh.castShadow = true;
    return [{ mesh, planned }];
  });
  const group = new THREE.Group();
  group.add(ridge.mesh, lid, ...rest, ...links.map((l) => l.mesh));
  for (const t of teeth.values()) group.add(t.group);
  return { upper, group, teeth, seats, ridge, lid, rest, links };
}
