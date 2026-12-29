// The coats of the mouth: how enamel and gum look, and what is painted on the teeth.
import { SURFACES, type Surface } from '@shifa/dental-chart';
import type { Kind } from '@shifa/tooth-art';
import * as THREE from 'three';
import type { Marks } from '../marks.ts';
import { PAINT, TOLD } from './looks.ts';
import { TOOTH_BODY, TOOTH_HEAD, TOOTH_OPAQUE, TOOTH_SHINE } from './shaders.ts';

export interface ToothCoat {
  readonly material: THREE.MeshPhysicalMaterial;
  readonly set: (m: Marks) => void;
  /** The surfaces chosen for the next record. */
  readonly pick: (on: readonly Surface[]) => void;
  /** While another tooth is explained: 0 as it is, 1 all grey. */
  readonly dim: (by: number) => void;
}
export const ENAMEL = {
  roughness: 0.33,
  clearcoat: 0.3,
  clearcoatRoughness: 0.18,
  specularIntensity: 0.8,
};
/** Values that go from the shape to the paint. */
const CARRY = 'varying vec3 vLoc; varying vec2 vNear;';

/** Puts more after one of the parts three.js makes its shaders of. */
export const after = (text: string, at: string, more: string) =>
  text.replace(`#include <${at}>`, `#include <${at}>\n${more}`);

/** One of three.js's own materials, which keeps doing the light, with our paint under it. `told`: as
 * it is shown to the patient, who sees teeth and decay and not the marks of a chart. */
export function toothCoat(height: number, kind: Kind, told = false): ToothCoat {
  const num = (value = 0) => ({ value });
  const sides = () => ({ value: SURFACES.map(() => 0) });
  const hue = (c: string) => ({ value: new THREE.Color(c) });
  const [glow, dim] = [num(), num()];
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
    cFill: hue(told ? TOLD.newFill : PAINT.fill),
    cCrown: hue(told ? TOLD.newCrown : PAINT.crown),
    cGroove: hue(PAINT.groove),
    cCaries: hue(told ? TOLD.caries : PAINT.caries),
    cPlan: hue(PAINT.plan),
    ...(told ? { uGlow: glow, uDim: dim, cDim: hue(TOLD.dim) } : {}),
  };
  const material = new THREE.MeshPhysicalMaterial({ vertexColors: true, ...ENAMEL });
  if (told) material.defines = { ...material.defines, TOLD: '' };
  material.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    const from = `attribute vec3 aLoc; attribute vec2 aNear; ${CARRY}`;
    sh.vertexShader = after(sh.vertexShader, 'common', from);
    sh.vertexShader = after(sh.vertexShader, 'begin_vertex', 'vLoc = aLoc; vNear = aNear;');
    sh.fragmentShader = after(sh.fragmentShader, 'common', `${CARRY}\n${TOOTH_HEAD}`);
    sh.fragmentShader = after(sh.fragmentShader, 'color_fragment', TOOTH_BODY);
    if (!told) return;
    sh.fragmentShader = after(sh.fragmentShader, 'emissivemap_fragment', TOOTH_SHINE).replace(
      '#include <opaque_fragment>',
      `${TOOTH_OPAQUE}\n#include <opaque_fragment>`,
    );
  };
  material.customProgramCacheKey = () => (told ? 'tooth-told' : 'tooth-coat');
  const on = (list: readonly Surface[]) => SURFACES.map((s) => (list.includes(s) ? 1 : 0));
  const flag = (is: boolean) => (is ? 1 : 0);
  return {
    material,
    pick: (list) => {
      u.uPick.value = on(list);
    },
    dim: (by) => {
      dim.value = by;
    },
    set: (m) => {
      u.uFill.value = on(m.fill);
      u.uCaries.value = on(m.caries);
      u.uPlan.value = on(m.planFill);
      u.uCrown.value = flag(m.crown);
      u.uCrownPlan.value = flag(m.crownPlan);
      u.uOut.value = flag(m.out);
      u.uCanal.value = flag(m.canalPlan && !told);
      u.uCanalDone.value = flag(m.canal && !told);
      glow.value = m.caries.length > 0 ? TOLD.glow : 0;
    },
  };
}

export const FLESH = {
  vertexColors: true,
  roughness: 0.4,
  clearcoat: 0.5,
  clearcoatRoughness: 0.28,
};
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
