// What is recorded, painted on a tooth by the graphics card: sharp at any size, and
// changed at once without building the shape again.
export const TOOTH_HEAD = /* glsl */ `

uniform float uFill[6]; uniform float uCaries[6]; uniform float uPlan[6]; uniform float uPick[6];
uniform float uCrown, uCrownPlan, uOut, uCanal, uCanalDone, uH, uFront, uK;
uniform vec3 cPick, cFill, cCaries, cPlan, cCrown, cGroove;
#ifdef TOLD
uniform float uGlow, uDim; uniform vec3 cDim;
#endif
float mhash(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719)))*43758.5453); }
float mnoise(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
 return mix(mix(mix(mhash(i),mhash(i+vec3(1,0,0)),f.x),mix(mhash(i+vec3(0,1,0)),mhash(i+vec3(1,1,0)),f.x),f.y),
 mix(mix(mhash(i+vec3(0,0,1)),mhash(i+vec3(1,0,1)),f.x),mix(mhash(i+vec3(0,1,1)),mhash(i+vec3(1,1,1)),f.x),f.y),f.z); }
`;
/** `TOLD`: the tooth as it is explained to the patient. New work has the colours of teeth, decay glows
 * and stays seen in a tooth made clear, and the teeth that are not spoken of step back. */
export const TOOTH_BODY = /* glsl */ `
#ifdef TOLD
#define FILLED .45
vec3 mark = vec3(0.); float hole = 0.;
#else
#define FILLED 1.
#endif
{
 vec3 p = vLoc; float ring = vNear.x, g = vNear.y;
 float rw = fwidth(ring) + 1e-4; float inn = 1. - smoothstep(.76 - rw, .76 + rw, ring);
 float ang = atan(abs(p.x), abs(p.y)), edge = atan(uK); float aw = fwidth(ang) + 1e-4;
 float md = smoothstep(edge - aw, edge + aw, ang) * (1. - inn), bl = (1. - inn) - md;
 float m[6]; m[0] = md * step(0., p.x); m[1] = inn; m[2] = md * step(p.x, 0.); m[3] = bl * step(p.y, 0.); m[4] = bl * step(0., p.y);
 // The neck on the cheek side (V): a band over the gum's edge.
 m[5] = (1. - inn) * step(p.y, 0.) * (1. - smoothstep(uH * .36 - .1, uH * .36 + .1, p.z));
 float fill = 0., rot = 0., plan = 0., pick = 0.; for (int i = 0; i < 6; i++) { fill += uFill[i] * m[i]; rot += uCaries[i] * m[i]; plan += uPlan[i] * m[i]; pick += uPick[i] * m[i]; }
 fill = min(fill, 1.); rot = min(rot, 1.); plan = min(plan, 1.);
 float groove = exp(-pow(g / .26, 2.)) * inn;
 vec3 c = diffuseColor.rgb; c = mix(c, cGroove, groove * .62);
 c = mix(c, cCrown * (1. - groove * .38), uCrown);
 vec3 f = cFill * (1. - groove * .35); c = mix(c, f, fill * FILLED);
 float n = mnoise(p * 2.1) + .5 * mnoise(p * 5.3);
 float dO = g + (n - .75) * .9;
 vec2 side = m[1] > .5 ? vec2(9.) : (md > .5 ? vec2(p.y * .8, p.z - uH * .8) : vec2(p.x, p.z - uH * .3));
 float d = m[1] > .5 ? dO : length(side) - 1.1 + (n - .75) * 1.1;
 float decay = 1. - smoothstep(.55, 1.05, d), core = 1. - smoothstep(-.1, .45, d);
 vec3 rc = mix(cCaries, cCaries * .28, core); c = mix(c, mix(c, cCaries, .3), rot); c = mix(c, rc, rot * decay);
 float w = (p.x + p.y) * 2.2 + p.z * .7; float sw = fwidth(w) + 1e-4; float cut = rot > .5 ? .35 : -.05; float s = sin(w); float stripe = smoothstep(cut - sw, cut + sw, s);
 float seen = rot * decay; float zone = max(plan, uCrownPlan * (1. - inn) * .3) * stripe * (1. - seen);
 float rim = smoothstep(.74 - rw, .74 + rw, ring) * (1. - smoothstep(.87 - rw, .87 + rw, ring)) + (1. - smoothstep(.9, 1.05, p.z)) * step(.99, ring);
 zone = max(zone, uCrownPlan * clamp(rim, 0., 1.) * (1. - seen)); c = mix(c, cPlan, zone);
 bool top = ring < .999 || (uFront > .5 && inn > .5);
 float a = abs(p.x) * .82, b = top ? abs(p.y) : abs(p.z - uH * .36) * 1.5; float xw = abs(a - b); float xf = fwidth(a - b) + 1e-4;
 float cross = (1. - smoothstep(.5 - xf, .5 + xf, xw)) * (top ? 1. : step(p.z, uH * .62) * step(abs(p.x), abs(p.y) * 1.3)) * uOut;
 c = mix(c, cPlan, cross);
 float done = uCanalDone * (1. - uCanal); float r = length(p.xy) / (1. + .45 * done); float dot1 = (1. - smoothstep(1.15, 1.25, r)) * inn; float dot2 = (1. - smoothstep(.7, .8, r)) * inn;
 c = mix(c, vec3(1.), dot1 * max(uCanal, uCanalDone)); c = mix(c, uCanal > .5 ? cPlan : cFill, dot2 * max(uCanal, uCanalDone));
 // A finished canal is a ring, as in the legend; a plain dot would read as a small filling.
 c = mix(c, vec3(1.), (1. - smoothstep(.34, .42, r)) * inn * done);
 c = mix(c, cPick, clamp(pick, 0., 1.) * .72);
#ifdef TOLD
 mark = (cCrown * uCrown * .5 + cCaries * seen * (1. - core * .7)) * uGlow; hole = seen;
 c = mix(c, mix(vec3(dot(c, vec3(.3, .6, .1))), cDim, .55), uDim);
#endif
 diffuseColor.rgb = c;
}`;
export const TOOTH_SHINE = 'totalEmissiveRadiance += mark * (1. - uDim);';
export const TOOTH_OPAQUE = 'diffuseColor.a = max(diffuseColor.a, hole);';
