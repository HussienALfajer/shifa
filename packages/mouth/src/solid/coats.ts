// The coats of the mouth: how enamel and gum look, and what is painted on the teeth.
import { SURFACES, type Surface } from '@shifa/dental-chart';
import type { Kind } from '@shifa/tooth-art';
import * as THREE from 'three';
import type { Marks } from '../marks.ts';
import { PAINT } from './looks.ts';
import { TOOTH_BODY, TOOTH_HEAD } from './shaders.ts';

export interface ToothCoat {
  readonly material: THREE.MeshPhysicalMaterial;
  readonly set: (m: Marks) => void;
  /** The surfaces chosen for the next record. */
  readonly pick: (on: readonly Surface[]) => void;
}
const ENAMEL = {
  roughness: 0.33,
  clearcoat: 0.3,
  clearcoatRoughness: 0.18,
  specularIntensity: 0.8,
};
/** Values that go from the shape to the paint. */
const CARRY = 'varying vec3 vLoc; varying vec2 vNear;';

/** One of three.js's own materials, which keeps doing the light, with our paint under it. */
export function toothCoat(height: number, kind: Kind): ToothCoat {
  const num = (value = 0) => ({ value });
  const sides = () => ({ value: SURFACES.map(() => 0) });
  const hue = (c: string) => ({ value: new THREE.Color(c) });
  const u = {
    uFill: sides(),
    uCaries: sides(),
    uPlan: sides(),
    uPick: sides(),
    uCrown: num(),
    uCrownPlan: num(),
    uOut: num(),
    uCanal: num(),
    uCanalDone: num(),
    uH: num(height),
    uFront: num(kind === 'anterior' ? 1 : 0),
    uK: num(kind === 'premolar' ? 0.7 : 1.05),
    cPick: hue(PAINT.ring),
    cFill: hue(PAINT.fill),
    cCrown: hue(PAINT.crown),
    cGroove: hue(PAINT.groove),
    cCaries: hue(PAINT.caries),
    cPlan: hue(PAINT.plan),
  };
  const material = new THREE.MeshPhysicalMaterial({ vertexColors: true, ...ENAMEL });
  const after = (text: string, at: string, more: string) =>
    text.replace(`#include <${at}>`, `#include <${at}>\n${more}`);
  material.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    const from = `attribute vec3 aLoc; attribute vec2 aNear; ${CARRY}`;
    sh.vertexShader = after(sh.vertexShader, 'common', from);
    sh.vertexShader = after(sh.vertexShader, 'begin_vertex', 'vLoc = aLoc; vNear = aNear;');
    sh.fragmentShader = after(sh.fragmentShader, 'common', `${CARRY}\n${TOOTH_HEAD}`);
    sh.fragmentShader = after(sh.fragmentShader, 'color_fragment', TOOTH_BODY);
  };
  material.customProgramCacheKey = () => 'tooth-coat';
  const on = (list: readonly Surface[]) => SURFACES.map((s) => (list.includes(s) ? 1 : 0));
  const flag = (is: boolean) => (is ? 1 : 0);
  return {
    material,
    pick: (list) => {
      u.uPick.value = on(list);
    },
    set: (m) => {
      u.uFill.value = on(m.fill);
      u.uCaries.value = on(m.caries);
      u.uPlan.value = on(m.planFill);
      u.uCrown.value = flag(m.crown);
      u.uCrownPlan.value = flag(m.crownPlan);
      u.uOut.value = flag(m.out);
      u.uCanal.value = flag(m.canalPlan);
      u.uCanalDone.value = flag(m.canal);
    },
  };
}

const FLESH = { vertexColors: true, roughness: 0.4, clearcoat: 0.5, clearcoatRoughness: 0.28 };
/** A thing that is only planned. */
const plan = (look: THREE.MeshPhysicalMaterialParameters) =>
  new THREE.MeshPhysicalMaterial({
    ...look,
    roughness: 0.35,
    emissive: PAINT.plan,
    emissiveIntensity: 0.18,
  });

export type Coats = ReturnType<typeof createCoats>;
/** What the whole mouth shares. */
export const createCoats = () => ({
  gum: new THREE.MeshPhysicalMaterial({ ...FLESH, side: THREE.DoubleSide }),
  /** The tongue and the floor of the mouth, which fade out towards the throat. */
  soft: new THREE.MeshPhysicalMaterial({ ...FLESH, transparent: true }),
  metal: new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.6 }),
  metalPlan: plan({ vertexColors: true }),
  /** Between the crowns of a bridge. */
  link: new THREE.MeshPhysicalMaterial({ color: PAINT.crown, ...ENAMEL }),
  linkPlan: plan({ color: PAINT.planPale }),
});
