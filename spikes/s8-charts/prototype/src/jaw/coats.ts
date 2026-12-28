// The coats of the mouth: how enamel, gum, roots and bone look, and what is painted on them.
import * as THREE from 'three';
import type { Kind } from '../art/shapes.ts';
import { SURFACES, type Surface } from '../art/tooth.ts';
import type { Marks } from '../mouth/records.ts';
import { type Mood, PAINT } from './looks.ts';
import { BONE_BODY, GUM_BODY, GUM_HEAD, TOOTH_BODY, TOOTH_HEAD } from './shaders.ts';

type Uniforms = Record<string, THREE.IUniform>;
interface Pieces {
  key: string;
  uniforms: Uniforms;
  /** Values that go from the shape to the paint: attribute, varying and type. */
  carry: readonly (readonly [string, string, 'float' | 'vec2' | 'vec3'])[];
  head: string;
  body: string;
  shine?: string;
  opaque?: string;
}
/** Adds paint to one of three.js's own materials, which keeps doing the light. */
function painted(m: THREE.MeshPhysicalMaterial, c: Pieces): THREE.MeshPhysicalMaterial {
  const put = (text: string, at: string, more: string, first = false) =>
    text.replace(
      `#include <${at}>`,
      first ? `${more}\n#include <${at}>` : `#include <${at}>\n${more}`,
    );
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, c.uniforms);
    const from = c.carry.map(([a, v, t]) => `attribute ${t} ${a}; varying ${t} ${v};`).join(' ');
    const set = c.carry.map(([a, v]) => `${v} = ${a};`).join(' ');
    sh.vertexShader = put(put(sh.vertexShader, 'common', from), 'begin_vertex', set);
    const varying = c.carry.map(([, v, t]) => `varying ${t} ${v};`).join(' ');
    let f = put(
      put(sh.fragmentShader, 'common', `${varying}\n${c.head}`),
      'color_fragment',
      c.body,
    );
    if (c.shine) f = put(f, 'emissivemap_fragment', c.shine);
    if (c.opaque) f = put(f, 'opaque_fragment', c.opaque, true);
    sh.fragmentShader = f;
  };
  m.customProgramCacheKey = () => c.key;
  return m;
}
/** A see-through twin of a painted material. */
export function glassOf(m: THREE.MeshPhysicalMaterial, opacity: number) {
  const g = m.clone();
  g.onBeforeCompile = m.onBeforeCompile.bind(m);
  g.customProgramCacheKey = m.customProgramCacheKey.bind(m);
  Object.assign(g, { transparent: true, opacity, depthWrite: false });
  return g;
}

/** For whom the tooth is painted: marks and plans for the dentist; for the patient teeth as they
 * are now, or as they will be after the treatment. */
export type Seen = 'dentist' | 'patient' | 'after';
export interface ToothCoat {
  m: THREE.MeshPhysicalMaterial;
  dim: { value: number };
  /** While the gum is measured, what is on the teeth steps back. */
  quiet: { value: number };
  set: (r: Marks, seen: Seen) => void;
  /** The surfaces chosen for the next record. */
  pick: (on: readonly Surface[]) => void;
}
const ENAMEL = {
  roughness: 0.33,
  clearcoat: 0.3,
  clearcoatRoughness: 0.18,
  specularIntensity: 0.8,
};

export function toothCoat(mood: Mood, height: number, kind: Kind): ToothCoat {
  const num = (value = 0) => ({ value });
  const five = () => ({ value: [0, 0, 0, 0, 0] });
  const hue = (c: string) => ({ value: new THREE.Color(c) });
  const u = {
    uFill: five(),
    uCaries: five(),
    uPlan: five(),
    uPick: five(),
    uCrown: num(),
    uCrownPlan: num(),
    uOut: num(),
    uCanal: num(),
    uCanalDone: num(),
    uH: num(height),
    uFront: num(kind === 'anterior' ? 1 : 0),
    uK: num(kind === 'premolar' ? 0.7 : 1.05),
    uGlow: num(),
    uLit: mood.glow,
    uDim: num(),
    uSoft: num(),
    uQuiet: num(),
    cPick: hue(PAINT.ring),
    cFill: hue(PAINT.fill),
    cCrown: hue(PAINT.crown),
    cGroove: hue(PAINT.groove),
    cCaries: mood.hue.caries,
    cPlan: mood.hue.plan,
    cDim: mood.hue.dim,
  };
  const m = painted(new THREE.MeshPhysicalMaterial({ vertexColors: true, ...ENAMEL }), {
    key: 'tooth-coat',
    uniforms: u,
    carry: [
      ['aLoc', 'vLoc', 'vec3'],
      ['aNear', 'vNear', 'vec2'],
    ],
    head: TOOTH_HEAD,
    body: TOOTH_BODY,
    shine: 'totalEmissiveRadiance += mark * uGlow * uLit * (1. - uDim);',
    opaque: 'diffuseColor.a = max(diffuseColor.a, hole);',
  });
  const on = (list: readonly Surface[]) => SURFACES.map((s) => (list.includes(s) ? 1 : 0));
  return {
    m,
    dim: u.uDim,
    quiet: u.uQuiet,
    pick: (list) => {
      u.uPick.value = on(list);
    },
    set: (r, seen) => {
      const planned = seen === 'dentist';
      const flag = (is: boolean) => (is ? 1 : 0);
      u.uFill.value = on(r.fill);
      u.uCaries.value = on(r.caries);
      u.uPlan.value = on(planned ? r.planFill : []);
      u.uCrown.value = flag(r.crown);
      u.uCrownPlan.value = flag(r.crownPlan && planned);
      u.uOut.value = flag(r.out && planned);
      u.uCanal.value = flag(r.canalPlan && planned);
      u.uCanalDone.value = flag(r.canal && planned);
      // The patient sees teeth, not marks.
      u.uSoft.value = flag(!planned);
      u.uGlow.value = flag(seen !== 'after' && (planned || r.caries.length > 0));
      u.cCrown.value.set(planned ? PAINT.crown : PAINT.newCrown);
      u.cFill.value.set(planned ? PAINT.fill : PAINT.newFill);
    },
  };
}

const FLESH = { roughness: 0.4, clearcoat: 0.5, clearcoatRoughness: 0.28 };
export function gumCoat(mood: Mood) {
  const perio = { value: 0 };
  const limit = { value: 0 };
  /** The floor of a healthy, shallow pocket has a line of its own. */
  const shallow = { value: 1 };
  const m = painted(
    new THREE.MeshPhysicalMaterial({ vertexColors: true, side: THREE.DoubleSide, ...FLESH }),
    {
      key: 'gum-coat',
      uniforms: {
        uPerio: perio,
        uLimit: limit,
        uShallow: shallow,
        uLit: mood.glow,
        cMid: mood.hue.pocket,
        cDeep: mood.hue.deep,
        cCalm: mood.hue.calm,
        cFlesh: mood.hue.flesh,
      },
      carry: [['aGum', 'vGum', 'vec2']],
      head: GUM_HEAD,
      body: GUM_BODY,
      shine: 'totalEmissiveRadiance += gumMark * uLit * .6;',
    },
  );
  return { m, perio, limit, shallow };
}
/** The tongue and the floor of the mouth, which fade out towards the throat. */
export const softCoat = (mood: Mood) =>
  painted(new THREE.MeshPhysicalMaterial({ vertexColors: true, transparent: true, ...FLESH }), {
    key: 'soft-coat',
    uniforms: { cFlesh: mood.hue.flesh },
    carry: [],
    head: 'uniform vec3 cFlesh;',
    body: 'diffuseColor.rgb *= cFlesh;',
  });

/** A root is hidden under the gum unless the gum is clear. */
export function rootCoat() {
  const cut = { value: 5 };
  const m = painted(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.6 }), {
    key: 'root-coat',
    uniforms: { uCut: cut },
    carry: [['aDown', 'vDown', 'float']],
    head: 'uniform float uCut;',
    body: 'if (-vDown > uCut) discard;',
  });
  return { m, cut };
}

/** Jaw bone, seen where the gum is clear: it holds the roots and the implants. */
export function boneCoat() {
  const far = { value: 1e6 };
  const m = painted(
    new THREE.MeshPhysicalMaterial({
      color: PAINT.bone,
      roughness: 0.85,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      side: THREE.BackSide,
    }),
    {
      key: 'bone-coat',
      uniforms: { uFar: far },
      carry: [['aGum', 'vGum', 'vec2']],
      head: 'uniform float uFar;',
      body: BONE_BODY,
    },
  );
  return { m, far };
}
/** Crowns joined in a bridge, and a thing that is only planned. */
export const smoothCoat = (color: string) => new THREE.MeshPhysicalMaterial({ color, ...ENAMEL });
export const planCoat = (mood: Mood, color?: string) => {
  const m = new THREE.MeshPhysicalMaterial({
    ...(color === undefined ? { vertexColors: true } : { color }),
    roughness: 0.35,
    emissiveIntensity: 0.18,
  });
  m.emissive = mood.hue.plan.value;
  return m;
};
