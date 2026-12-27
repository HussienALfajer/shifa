// The colours of the mouth, and the two rooms it is seen in: a clinic's light to record on, and a
// dark room to explain in, where only the mouth is lit. Between them the light goes down slowly.
import * as THREE from 'three';
import type { Colours, Tint } from './types.ts';

const TINTS: Readonly<Record<Tint, string>> = {
  enamel: '#ece3cf',
  body: '#e4d5b4',
  neck: '#cfb078',
  edge: '#d9dfe2',
  root: '#e3cb99',
  rootEnd: '#cfb27a',
  metal: '#9fb0c2',
  gum: '#de8f8b',
  gumDeep: '#b9565a',
  gumPale: '#eeb0a8',
  mucosa: '#c9666a',
  vault: '#c97b78',
  floor: '#b45a5e',
  tongue: '#d98a88',
  tongueDeep: '#b85f63',
  plan: '#8a4fd6',
};
export const colours = (): Colours =>
  Object.fromEntries(
    Object.entries(TINTS).map(([k, v]) => [k, new THREE.Color(v)]),
  ) as unknown as Colours;

/** What is painted for the dentist, and what stands in its place for the patient. */
export const PAINT = {
  fill: '#2f6fd0',
  crown: '#8fb4ea',
  groove: '#8d6d3d',
  newCrown: '#f3ead8',
  newFill: '#f6efe0',
  bone: '#e9dcbf',
  ring: '#0b7a4e',
} as const;

const ROOMS = {
  light: {
    caries: '#b0380f',
    plan: '#7d3fd0',
    dim: '#e8e4dc',
    pocket: '#f0a51f',
    deep: '#c3161c',
    calm: '#efb6ae',
    flesh: '#ffffff',
    key: '#fff6ea',
    side: '#dfe9ff',
    rim: '#ffffff',
    glow: 0,
    exposure: 0.82,
    env: 0.55,
    keyPower: 2.1,
    sidePower: 0.6,
    rimPower: 0,
  },
  dark: {
    caries: '#ff4d14',
    plan: '#9a5cff',
    dim: '#39434c',
    pocket: '#ffb52e',
    deep: '#ff2f3a',
    calm: '#8f5560',
    flesh: '#c9a0a6',
    key: '#ffeeda',
    side: '#6fa8ff',
    rim: '#58c7ff',
    glow: 0.32,
    exposure: 0.86,
    env: 0.24,
    keyPower: 2.3,
    sidePower: 0.5,
    rimPower: 2.6,
  },
} as const;
type Room = (typeof ROOMS)['light' | 'dark'];
type Hue = { [K in keyof Room]: Room[K] extends string ? K : never }[keyof Room];
type Power = Exclude<keyof Room, Hue>;
const HUES = Object.entries(ROOMS.light).flatMap(([k, v]) =>
  typeof v === 'string' ? [k as Hue] : [],
);

/** The room as it is now. The coats of the mouth read its values, so one change turns them all. */
export interface Mood {
  hue: Readonly<Record<Hue, { value: THREE.Color }>>;
  glow: { value: number };
  power: (of: Power) => number;
  /** 0 is the light of the clinic, 1 the dark room. */
  set: (to: number) => void;
}
export function createMood(): Mood {
  const both = (k: Hue) =>
    [new THREE.Color(ROOMS.light[k]), new THREE.Color(ROOMS.dark[k])] as const;
  const ends = new Map(HUES.map((k) => [k, both(k)]));
  const hue = Object.fromEntries(
    HUES.map((k) => [k, { value: new THREE.Color(ROOMS.light[k]) }]),
  ) as unknown as Mood['hue'];
  const glow = { value: 0 };
  let at = 0;
  const power = (k: Power) => ROOMS.light[k] + (ROOMS.dark[k] - ROOMS.light[k]) * at;
  return {
    hue,
    glow,
    power,
    set: (to) => {
      at = to;
      glow.value = power('glow');
      for (const [k, [a, b]] of ends) hue[k].value.lerpColors(a, b, at);
    },
  };
}
