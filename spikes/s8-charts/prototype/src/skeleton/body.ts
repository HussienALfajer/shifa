// The solid skeleton: 217 bones in one mesh, and what is recorded painted on them.
import * as THREE from 'three';
import type { Mood } from '../jaw/looks.ts';
import packed from './art/bones.bin?inline';
import { BONES, SCALE, setMiddle } from './solid.ts';

/** Marks and choices that can be painted at once. */
const ROOM = 24;
export interface Paint {
  /** Whole bones, or a ball around a joint. */
  bones: readonly string[];
  spot: { at: THREE.Vector3; reach: number } | undefined;
  hue: THREE.ColorRepresentation;
  /** 0 to 1. */
  power: number;
}

const HEAD = /* glsl */ `
#define ROOM ${String(ROOM)}
varying vec3 vAt; varying float vBone;
uniform sampler2D tHue; uniform vec4 uSpot[ROOM]; uniform vec4 uTint[ROOM]; uniform int uSpots;
uniform float uGlow, uDim; uniform vec3 cDim; uniform vec4 uNear; vec3 lit = vec3(0.);`;
const BODY = /* glsl */ `{
 vec4 own = texture2D(tHue, vec2((vBone + .5) / ${String(BONES.length)}., .5));
 float tooth = smoothstep(-1., 1., sin(vAt.y * 1.9 + vAt.x * .7));
 vec3 c = diffuseColor.rgb;
 float off = uNear.w > 0. ? smoothstep(uNear.w, uNear.w * 1.8, distance(vAt, uNear.xyz)) : 1.;
 c = mix(c, cDim, uDim * off);
 c = mix(c, own.rgb, own.a * .82); lit += own.rgb * own.a * .7;
 for (int i = 0; i < ROOM; i++) { if (i >= uSpots) break;
  float d = distance(vAt, uSpot[i].xyz) / uSpot[i].w;
  float a = (1. - smoothstep(.45, 1.05, d)) * uTint[i].a;
  c = mix(c, uTint[i].rgb, a * .92); lit += uTint[i].rgb * a * .8; }
 diffuseColor.rgb = c * mix(1., .97, tooth); }`;

export function unpack() {
  const text = atob(packed.slice(packed.indexOf(',') + 1));
  const bytes = Uint8Array.from(text, (c) => c.charCodeAt(0));
  const total = BONES.reduce((n, b) => n + b[1], 0);
  const faces = BONES.reduce((n, b) => n + b[2], 0);
  const at = new Float32Array(total * 3);
  const bone = new Float32Array(total);
  const index = new Uint32Array(faces * 3);
  const single = new Map<string, THREE.BufferGeometry>();
  let [read, p, f] = [0, 0, 0];
  BONES.forEach(([name, points, sides], which) => {
    const raw = new Int16Array(bytes.slice(read, read + points * 6).buffer);
    read += points * 6;
    const order = new Uint16Array(bytes.slice(read, read + sides * 6).buffer);
    read += sides * 6;
    const own = Float32Array.from(raw, (x) => (x / 32767) * SCALE);
    at.set(own, p * 3);
    bone.fill(which, p, p + points);
    order.forEach((k, i) => {
      index[f * 3 + i] = k + p;
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(own, 3));
    g.setIndex(new THREE.BufferAttribute(order, 1));
    g.computeBoundingSphere();
    g.computeBoundingBox();
    if (g.boundingBox) setMiddle(name, g.boundingBox.getCenter(new THREE.Vector3()));
    single.set(name, g);
    p += points;
    f += sides;
  });
  const whole = new THREE.BufferGeometry();
  whole.setAttribute('position', new THREE.BufferAttribute(at, 3));
  whole.setAttribute('aBone', new THREE.BufferAttribute(bone, 1));
  whole.setIndex(new THREE.BufferAttribute(index, 1));
  whole.computeVertexNormals();
  return { whole, single };
}

const GRISTLE = /^(?:d[CTL]\d+|cartilage|pubic-disc)/;

export function createBody(mood: Mood) {
  const { whole, single } = unpack();
  const hue = new Float32Array(BONES.length * 4);
  const tHue = new THREE.DataTexture(hue, BONES.length, 1, THREE.RGBAFormat, THREE.FloatType);
  const gone = new Float32Array(BONES.length);
  const tGone = new THREE.DataTexture(gone, BONES.length, 1, THREE.RedFormat, THREE.FloatType);
  tGone.needsUpdate = true;
  const u = {
    tGone: { value: tGone },
    tHue: { value: tHue },
    uSpot: { value: Array.from({ length: ROOM }, () => new THREE.Vector4()) },
    uTint: { value: Array.from({ length: ROOM }, () => new THREE.Vector4()) },
    uSpots: { value: 0 },
    uGlow: mood.glow,
    uDim: { value: 0 },
    cDim: mood.hue.dim,
    /** Around here the bones keep their own colour. */
    uNear: { value: new THREE.Vector4() },
  };
  const colours = new Float32Array(whole.getAttribute('position').count * 3);
  const [ivory, gristle] = [new THREE.Color('#eadcc0'), new THREE.Color('#b9cdd2')];
  let k = 0;
  for (const [name, points] of BONES) {
    const c = GRISTLE.test(name) ? gristle : ivory;
    for (let i = 0; i < points; i++, k++) c.toArray(colours, k * 3);
  }
  whole.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  const m = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    roughness: 0.58,
    clearcoat: 0.12,
    clearcoatRoughness: 0.5,
  });
  type Shader = Parameters<THREE.Material['onBeforeCompile']>[0];
  /** A bone that is left out shrinks to one point, in the picture and in its shadow. */
  const stand = (sh: Shader) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute float aBone; varying vec3 vAt; varying float vBone; uniform sampler2D tGone;',
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
vAt = position; vBone = aBone;
transformed *= 1. - texture2D(tGone, vec2((aBone + .5) / ${String(BONES.length)}., .5)).r;`,
      );
  };
  const shade = new THREE.MeshDepthMaterial();
  shade.onBeforeCompile = stand;
  m.onBeforeCompile = (sh) => {
    stand(sh);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${HEAD}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${BODY}`)
      .replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\ntotalEmissiveRadiance += lit * uGlow;',
      );
  };
  const mesh = new THREE.Mesh(whole, m);
  mesh.customDepthMaterial = shade;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  const group = new THREE.Group();
  group.add(mesh);
  // Pressed one by one, seen as one.
  const solids = [...single].map(([name, g]) => {
    const x = new THREE.Mesh(g);
    x.userData['bone'] = name;
    x.visible = false;
    group.add(x);
    return x;
  });
  const c = new THREE.Color();
  return {
    group,
    solids,
    hide: (is: (bone: string) => boolean) => {
      BONES.forEach(([name], i) => {
        gone[i] = is(name) ? 1 : 0;
      });
      tGone.needsUpdate = true;
    },
    dim: (by: number, near?: { at: THREE.Vector3; reach: number }) => {
      u.uDim.value = by;
      if (near) u.uNear.value.set(near.at.x, near.at.y, near.at.z, near.reach);
      else u.uNear.value.set(0, 0, 0, 0);
    },
    paint: (all: readonly Paint[]) => {
      hue.fill(0);
      let n = 0;
      for (const p of all) {
        c.set(p.hue);
        for (const name of p.bones) {
          const i = BONES.findIndex((b) => b[0] === name);
          hue.set([c.r, c.g, c.b, p.power], i * 4);
        }
        if (p.spot && n < ROOM) {
          u.uSpot.value[n]?.set(p.spot.at.x, p.spot.at.y, p.spot.at.z, p.spot.reach);
          u.uTint.value[n]?.set(c.r, c.g, c.b, p.power);
          n++;
        }
      }
      u.uSpots.value = n;
      tHue.needsUpdate = true;
    },
    end: () => {
      whole.dispose();
      for (const g of single.values()) g.dispose();
      tHue.dispose();
      tGone.dispose();
      shade.dispose();
      m.dispose();
    },
  };
}
export type Body = ReturnType<typeof createBody>;
