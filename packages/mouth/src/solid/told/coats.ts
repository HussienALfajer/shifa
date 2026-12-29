// The coats of the mouth as it is explained: gum that can be made clear, and what is seen under it.
import * as THREE from 'three';
import { after, ENAMEL, FLESH } from '../coats.ts';
import { PAINT, TOLD } from '../looks.ts';

/** A root is hidden this deep under the gum, unless the gum is clear. */
const HIDDEN = 5;
/** Bone begins this far below the edge of the gum. */
const CREST = 2.9;

/** A root, and the same seen through. */
function rootCoat() {
  const cut = { value: HIDDEN };
  const paint = (m: THREE.MeshPhysicalMaterial) => {
    m.onBeforeCompile = (sh) => {
      sh.uniforms['uCut'] = cut;
      sh.vertexShader = after(sh.vertexShader, 'common', 'varying float vDown;');
      sh.vertexShader = after(sh.vertexShader, 'begin_vertex', 'vDown = position.z;');
      sh.fragmentShader = after(
        sh.fragmentShader,
        'common',
        'varying float vDown; uniform float uCut;',
      );
      sh.fragmentShader = after(sh.fragmentShader, 'color_fragment', 'if (-vDown > uCut) discard;');
    };
    m.customProgramCacheKey = () => 'root-told';
    return m;
  };
  const look = { vertexColors: true, roughness: 0.6 };
  return {
    root: paint(new THREE.MeshPhysicalMaterial(look)),
    rootGlass: paint(new THREE.MeshPhysicalMaterial({ ...look, ...glass(0.42) })),
    showRoots: (all: boolean) => {
      cut.value = all ? 99 : HIDDEN;
    },
  };
}
const glass = (opacity: number) => ({ transparent: true, opacity, depthWrite: false });

/** Jaw bone, seen where the gum is clear: it holds the roots and the implants. */
function boneCoat() {
  const far = { value: 1e6 };
  const bone = new THREE.MeshPhysicalMaterial({
    color: TOLD.bone,
    roughness: 0.85,
    side: THREE.BackSide,
    ...glass(0.42),
  });
  bone.onBeforeCompile = (sh) => {
    sh.uniforms['uFar'] = far;
    sh.vertexShader = after(
      sh.vertexShader,
      'common',
      'attribute float aBelow; varying float vBelow;',
    );
    sh.vertexShader = after(sh.vertexShader, 'begin_vertex', 'vBelow = aBelow;');
    sh.fragmentShader = after(
      sh.fragmentShader,
      'common',
      'uniform float uFar; varying float vBelow;',
    );
    const [crest, on] = [CREST.toFixed(2), (CREST + 0.5).toFixed(2)];
    sh.fragmentShader = after(
      sh.fragmentShader,
      'color_fragment',
      `if (vViewPosition.z > uFar || vBelow < ${crest}) discard;
       diffuseColor.rgb *= mix(.72, 1., smoothstep(${crest}, ${on}, vBelow));`,
    );
  };
  bone.customProgramCacheKey = () => 'bone-told';
  return {
    bone,
    /** What lies further behind a tooth that is looked at is left out. */
    boneTo: (z: number) => {
      far.value = z;
    },
  };
}
const flesh = ({ color, glow, power }: typeof TOLD.nerve | typeof TOLD.packed) =>
  new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.4,
    emissive: glow,
    emissiveIntensity: power,
  });

export type ToldCoats = ReturnType<typeof createToldCoats>;
/** What both mouths share, the one now and the one after. */
export function createToldCoats() {
  const gum = { ...FLESH, color: TOLD.flesh, side: THREE.DoubleSide };
  const { root, rootGlass, showRoots } = rootCoat();
  const { bone, boneTo } = boneCoat();
  const materials = {
    gum: new THREE.MeshPhysicalMaterial(gum),
    gumGlass: new THREE.MeshPhysicalMaterial({ ...gum, ...glass(0.26) }),
    /** The tongue and the floor of the mouth, which fade out towards the throat. */
    soft: new THREE.MeshPhysicalMaterial({ ...FLESH, color: TOLD.flesh, transparent: true }),
    root,
    rootGlass,
    bone,
    metal: new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.6 }),
    link: new THREE.MeshPhysicalMaterial({ color: TOLD.newCrown, ...ENAMEL }),
    /** Nothing planned is shown as planned here; the joints of a bridge are asked for both. */
    linkPlan: new THREE.MeshPhysicalMaterial({ color: PAINT.planPale, ...ENAMEL }),
    nerve: flesh(TOLD.nerve),
    packed: flesh(TOLD.packed),
  };
  return {
    ...materials,
    showRoots,
    boneTo,
    end: () => {
      for (const m of Object.values(materials)) m.dispose();
    },
  };
}
