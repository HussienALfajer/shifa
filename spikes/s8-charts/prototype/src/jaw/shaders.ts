// What is recorded, painted on a tooth and on the gum by the graphics card: sharp at any size, and
// changed at once without building the shape again.
export const TOOTH_HEAD = /* glsl */ `

uniform float uFill[5]; uniform float uCaries[5]; uniform float uPlan[5]; uniform float uPick[5];
uniform float uCrown, uCrownPlan, uOut, uCanal, uCanalDone, uH, uFront, uK, uGlow, uLit, uDim, uSoft, uQuiet;
uniform vec3 cPick, cFill, cCaries, cPlan, cCrown, cGroove, cDim;
float mhash(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719)))*43758.5453); }
float mnoise(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
 return mix(mix(mix(mhash(i),mhash(i+vec3(1,0,0)),f.x),mix(mhash(i+vec3(0,1,0)),mhash(i+vec3(1,1,0)),f.x),f.y),
 mix(mix(mhash(i+vec3(0,0,1)),mhash(i+vec3(1,0,1)),f.x),mix(mhash(i+vec3(0,1,1)),mhash(i+vec3(1,1,1)),f.x),f.y),f.z); }
`;
export const TOOTH_BODY = /* glsl */ `
vec3 mark = vec3(0.); float hole = 0.; {
 vec3 p = vLoc; float ring = vNear.x, g = vNear.y;
 float rw = fwidth(ring) + 1e-4; float inn = 1. - smoothstep(.76 - rw, .76 + rw, ring);
 float ang = atan(abs(p.x), abs(p.y)), edge = atan(uK); float aw = fwidth(ang) + 1e-4;
 float md = smoothstep(edge - aw, edge + aw, ang) * (1. - inn), bl = (1. - inn) - md;
 float m[5]; m[0] = md * step(0., p.x); m[1] = inn; m[2] = md * step(p.x, 0.); m[3] = bl * step(p.y, 0.); m[4] = bl * step(0., p.y);
 float fill = 0., rot = 0., plan = 0., pick = 0.; for (int i = 0; i < 5; i++) { fill += uFill[i] * m[i]; rot += uCaries[i] * m[i]; plan += uPlan[i] * m[i]; pick += uPick[i] * m[i]; }
 float groove = exp(-pow(g / .26, 2.)) * inn;
 vec3 c = diffuseColor.rgb; c = mix(c, cGroove, groove * .62);
 vec3 bare = c; c = mix(c, cCrown * (1. - groove * .38), uCrown); mark += cCrown * uCrown * .5;
 vec3 f = cFill * (1. - groove * .35); c = mix(c, f, fill * (1. - uSoft * .55)); mark += f * fill * (1. - uSoft);
 float n = mnoise(p * 2.1) + .5 * mnoise(p * 5.3);
 float dO = g + (n - .75) * .9;
 vec2 side = m[1] > .5 ? vec2(9.) : (md > .5 ? vec2(p.y * .8, p.z - uH * .8) : vec2(p.x, p.z - uH * .3));
 float d = m[1] > .5 ? dO : length(side) - 1.1 + (n - .75) * 1.1;
 float decay = 1. - smoothstep(.55, 1.05, d), core = 1. - smoothstep(-.1, .45, d);
 vec3 rc = mix(cCaries, cCaries * .28, core); c = mix(c, mix(c, cCaries, .3), rot); c = mix(c, rc, rot * decay); mark += cCaries * rot * decay * (1. - core * .7);
 float w = (p.x + p.y) * 2.2 + p.z * .7; float sw = fwidth(w) + 1e-4; float cut = rot > .5 ? .35 : -.05; float s = sin(w); float stripe = smoothstep(cut - sw, cut + sw, s);
 float seen = rot * decay; float zone = max(plan, uCrownPlan * (1. - inn) * .3) * stripe * (1. - seen);
 float rim = smoothstep(.74 - rw, .74 + rw, ring) * (1. - smoothstep(.87 - rw, .87 + rw, ring)) + (1. - smoothstep(.9, 1.05, p.z)) * step(.99, ring);
 zone = max(zone, uCrownPlan * clamp(rim, 0., 1.) * (1. - seen)); c = mix(c, cPlan, zone); mark += cPlan * zone;
 bool top = ring < .999 || (uFront > .5 && inn > .5);
 float a = abs(p.x) * .82, b = top ? abs(p.y) : abs(p.z - uH * .36) * 1.5; float xw = abs(a - b); float xf = fwidth(a - b) + 1e-4;
 float cross = (1. - smoothstep(.5 - xf, .5 + xf, xw)) * (top ? 1. : step(p.z, uH * .62) * step(abs(p.x), abs(p.y) * 1.3)) * uOut;
 c = mix(c, cPlan, cross); mark += cPlan * cross;
 float r = length(p.xy); float dot1 = (1. - smoothstep(1.15, 1.25, r)) * inn; float dot2 = (1. - smoothstep(.7, .8, r)) * inn;
 c = mix(c, vec3(1.), dot1 * max(uCanal, uCanalDone)); c = mix(c, uCanal > .5 ? cPlan : cFill, dot2 * max(uCanal, uCanalDone));
 c = mix(c, bare, uQuiet); mark *= 1. - uQuiet; c = mix(c, cPick, clamp(pick, 0., 1.) * .72);
 float grey = dot(c, vec3(.3, .6, .1)); c = mix(c, mix(vec3(grey), cDim, .55), uDim);
 diffuseColor.rgb = c; hole = seen;
}`;

/** A pocket is a band on the gum whose height is the pocket's depth, to scale. */
export const GUM_HEAD = /* glsl */ `
uniform float uPerio, uLit, uLimit, uShallow; uniform vec3 cMid, cDeep, cCalm, cFlesh; vec3 gumMark = vec3(0.);`;
export const GUM_BODY = /* glsl */ `
{ diffuseColor.rgb *= cFlesh;
 float y = vGum.x, d = vGum.y; float w = clamp(fwidth(y - d), 1e-3, .5); float in1 = 1. - smoothstep(-w, w, y - d); float deep = smoothstep(2.7, 3.9, d);
 vec3 c = mix(cMid, cDeep, smoothstep(4.8, 5.4, d)); float line = (1. - smoothstep(w * .9, w * 2., abs(y - d))) * step(.5, d) * (1. - step(60., y));
 vec3 g = mix(diffuseColor.rgb, cCalm, uPerio * .45); float a = in1 * deep * uPerio;
 g = mix(g, c, a * .8); g = mix(g, mix(vec3(1.), c * .45, deep), line * uPerio * mix(.6 * uShallow, 1., deep)); float three = (1. - smoothstep(.1, .1 + w, abs(y - 3.))) * step(3.4, d) * uLimit; g = mix(g, vec3(1.), three); gumMark = mix(c * a, vec3(1.), three); diffuseColor.rgb = g; }`;
/** Bone begins a little below the floor of the pocket; what lies far behind is left out. */
export const BONE_BODY = /* glsl */ `
if (vViewPosition.z > uFar) discard; float crest = max(vGum.y, 1.) + 1.9; if (vGum.x < crest) discard;
diffuseColor.rgb *= mix(.72, 1., smoothstep(crest, crest + .5, vGum.x));`;
