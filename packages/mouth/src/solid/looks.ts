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

/** The light of a clinic. */
export const LIGHT = {
  exposure: 0.82,
  room: 0.55,
  key: { color: '#fff6ea', power: 2.1 },
  side: { color: '#dfe9ff', power: 0.6 },
} as const;
