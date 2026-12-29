// The colours of the solid mouth. They are values and not tokens: the light of the scene and its tone
// mapping change them, so each was chosen by eye next to the token it stands for (caries: finding,
// fill: existing, plan: planned, crown: bg-crown).
import * as THREE from 'three';

const colour = (hex: string) => new THREE.Color(hex);
export const TINT = {
  enamel: colour('#ece3cf'),
  body: colour('#e4d5b4'),
  neck: colour('#cfb078'),
  edge: colour('#d9dfe2'),
  root: colour('#e3cb99'),
  rootEnd: colour('#cfb27a'),
  metal: colour('#9fb0c2'),
  gum: colour('#de8f8b'),
  gumDeep: colour('#b9565a'),
  gumPale: colour('#eeb0a8'),
  mucosa: colour('#c9666a'),
  vault: colour('#c97b78'),
  floor: colour('#b45a5e'),
  tongue: colour('#d98a88'),
  tongueDeep: colour('#b85f63'),
  plan: colour('#8a4fd6'),
  planPale: colour('#f1ecfa'),
} as const;

/** What is painted on the teeth. */
export const PAINT = {
  caries: '#b0380f',
  fill: '#2f6fd0',
  crown: '#8fb4ea',
  plan: '#7d3fd0',
  planPale: '#cdb4f0',
  groove: '#8d6d3d',
  ring: '#0b7a4e',
} as const;

/** The dark room the mouth is explained in: only the mouth is lit. */
export const TOLD = {
  caries: '#ff4d14',
  /** How much decay shines by itself. */
  glow: 0.32,
  /** What the teeth that are not spoken of turn to. */
  dim: '#39434c',
  /** What the gum and the tongue keep of their colour. */
  flesh: '#c9a0a6',
  newCrown: '#f3ead8',
  newFill: '#f6efe0',
  bone: '#e9dcbf',
  nerve: { color: '#c22a2f', glow: '#e0252b', power: 0.55 },
  packed: { color: '#e8893c', glow: '#e8893c', power: 0.45 },
} as const;
interface Lamp {
  readonly color: string;
  readonly power: number;
}
export interface Light {
  readonly exposure: number;
  readonly room: number;
  readonly key: Lamp;
  readonly side: Lamp;
  /** From behind, so that the mouth stands out of the dark. */
  readonly rim?: Lamp;
}
export const TOLD_LIGHT: Light = {
  exposure: 0.86,
  room: 0.24,
  key: { color: '#ffeeda', power: 2.3 },
  side: { color: '#6fa8ff', power: 0.5 },
  rim: { color: '#58c7ff', power: 2.6 },
};

/** The light of a clinic. */
export const LIGHT: Light = {
  exposure: 0.82,
  room: 0.55,
  key: { color: '#fff6ea', power: 2.1 },
  side: { color: '#dfe9ff', power: 0.6 },
};
