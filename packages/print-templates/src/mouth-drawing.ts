// The mouth on paper as SVG text (spec B-01b criterion 6; slice B-01-06; approved drawings
// `print-colour`, `print-grey`): the same teeth as the flat mouth on the screen (@shifa/tooth-art),
// drawn for a printer. Every mark differs by its pattern too, so that a black and white one says the
// same: decay is black, what was treated dotted, a plan striped or dashed. Only numbers and codes come
// in here: no text of a person reaches the drawing.
import type { MouthCopy } from '@shifa/contracts';
import { isUpper, openGap, SURFACES, type Surface } from '@shifa/dental-chart';
import { type ToothArt, type Top, toothArt } from '@shifa/tooth-art';

type Tooth = MouthCopy['teeth'][number];
type Marks = Tooth['marks'];

const INK = {
  dark: '#1d2a26',
  existing: '#1f5fbf',
  metal: '#d3d7d9',
  planned: '#6d3fd0',
  line: '#6b5f4a',
  soft: '#a89670',
  root: '#8a7348',
  back: '#cfb47d',
  gone: '#b9c2be',
} as const;
const FILL = { enamel: 'url(#m-enamel)', dentine: 'url(#m-dentine)' } as const;
const HAS = 'url(#m-has)';
const PLAN = 'url(#m-plan)';
const DASHED = ' stroke-dasharray="9 7"';

/** The gradients and patterns, once for a sheet. */
const PAINTS = `<defs><linearGradient id="m-enamel"><stop offset="0" stop-color="#ddd0b3"/><stop offset=".3" stop-color="#fffdf6"/><stop offset=".62" stop-color="#fffdf6"/><stop offset="1" stop-color="#ddd0b3"/></linearGradient><linearGradient id="m-dentine"><stop offset="0" stop-color="#cfb47d"/><stop offset=".35" stop-color="#f3e4c0"/><stop offset="1" stop-color="#cfb47d"/></linearGradient><pattern id="m-has" width="12" height="12" patternUnits="userSpaceOnUse"><rect width="12" height="12" fill="#dfe9f8"/><circle cx="4" cy="4" r="2.6" fill="${INK.existing}"/></pattern><pattern id="m-plan" width="15" height="15" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="15" height="15" fill="#fff"/><rect x="1.5" width="7.5" height="15" fill="${INK.planned}"/></pattern><pattern id="m-over" width="15" height="15" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect x="1.5" width="6" height="15" fill="${INK.planned}"/></pattern></defs>`;

const num = (n: number) => String(Math.round(n * 10) / 10);
const path = (d: string, look: string) => `<path d="${d}" ${look}/>`;
const clip = (id: string, d: string) => `<clipPath id="${id}"><path d="${d}"/></clipPath>`;

function cross(w: number, top: number, bottom: number, planned: boolean): string {
  const [x, y, z] = [num(w), num(top), num(bottom)];
  return path(
    `M-${x} ${y}L${x} ${z}M${x} ${y}L-${x} ${z}`,
    `stroke="${planned ? INK.planned : INK.dark}" stroke-width="7" stroke-linecap="round"`,
  );
}

/** Missing: grey. Extracted: an outline, under its cross. */
const gone = (why: 'missing' | 'extracted', paths: readonly string[]) =>
  paths
    .map((d) =>
      path(
        d,
        why === 'missing'
          ? `fill="${INK.gone}" opacity=".5"`
          : `fill="#fff" stroke="${INK.gone}" stroke-width="2.5"`,
      ),
    )
    .join('');

const crownMark = (d: string, planned: boolean) =>
  path(
    d,
    planned
      ? `fill="${INK.planned}" fill-opacity=".12" stroke="${INK.planned}" stroke-width="4.5"${DASHED}`
      : `fill="${HAS}" stroke="${INK.existing}" stroke-width="3"`,
  );

function implant(upper: boolean, planned: boolean): string {
  const p = (x: number, y: number) => `${num(x)} ${num(upper ? y : -y)}`;
  const ink = planned ? INK.planned : INK.existing;
  const look = planned
    ? `fill="${INK.planned}" fill-opacity=".12" stroke="${ink}" stroke-width="3"${DASHED}`
    : `fill="${INK.metal}" stroke="${ink}" stroke-width="3"`;
  const thread = Array.from({ length: 8 }, (_, i) => {
    const w = 21 - i * 1.2;
    return `M${p(-w, -18 - i * 12)}L${p(w, -24 - i * 12)}`;
  }).join('');
  return [
    path(
      `M${p(-19, -6)}L${p(-19, -60)}L${p(-10, -112)}Q${p(0, -122)} ${p(10, -112)}L${p(19, -60)}L${p(19, -6)}Z`,
      look,
    ),
    path(thread, `stroke="${ink}" stroke-width="3"`),
    path(`M${p(-12, -6)}L${p(-9, 16)}L${p(9, 16)}L${p(12, -6)}Z`, look),
  ].join('');
}

/** What is recorded on the surfaces, `view` for the names of its clips. */
function surfaces(marks: Marks, paths: Partial<Record<Surface, string>>, view: string): string {
  return SURFACES.map((s) => {
    const d = paths[s];
    if (d === undefined) return '';
    const filled = marks.fill.includes(s);
    const decayed = marks.caries.includes(s);
    const id = `${view}${s}`;
    return [
      filled || decayed ? path(d, `fill="${filled ? HAS : INK.dark}"`) : '',
      // Decay beside a filling: around its edge.
      filled && decayed
        ? `${clip(id, d)}${path(d, `clip-path="url(#${id})" stroke="${INK.dark}" stroke-width="13"`)}`
        : '',
      marks.planFill.includes(s)
        ? path(d, `fill="${filled || decayed ? 'url(#m-over)' : PLAN}"`)
        : '',
    ].join('');
  }).join('');
}

function canals(art: ToothArt, planned: boolean): string {
  const ink = planned ? INK.planned : INK.existing;
  return [
    path(art.pulp, `fill="${planned ? PLAN : ink}" stroke="${ink}" stroke-width="2"`),
    ...art.canals.map((d) =>
      path(d, `stroke="${ink}" stroke-width="5" stroke-linecap="round"${planned ? DASHED : ''}`),
    ),
  ].join('');
}

function body(art: ToothArt, marks: Marks): string {
  const id = `m-c${String(art.n)}`;
  const roots = marks.implant
    ? implant(art.upper, false)
    : [
        art.back === undefined
          ? ''
          : path(art.back, `fill="${INK.back}" stroke="${INK.root}" stroke-width="1.6"`),
        ...art.roots.map((d) =>
          path(d, `fill="${FILL.dentine}" stroke="${INK.root}" stroke-width="1.8"`),
        ),
      ].join('');
  if (marks.implant && !marks.crown && !marks.crownPlan) return roots;
  return [
    roots,
    clip(id, art.crown),
    path(art.crown, `fill="${FILL.enamel}"`),
    `<g clip-path="url(#${id})">${surfaces(marks, art.face, `${id}f`)}</g>`,
    ...art.grooves.map((d) =>
      path(d, `stroke="${INK.soft}" stroke-width="1.6" stroke-linecap="round" opacity=".7"`),
    ),
    path(art.crown, `stroke="${INK.line}" stroke-width="2.2"`),
  ].join('');
}

/** From the cheek, with its roots. */
function cheek(art: ToothArt, marks: Marks): string {
  const top = art.upper ? -art.rootLength + 12 : -art.crownLength + 6;
  const bottom = art.upper ? art.crownLength - 6 : art.rootLength - 12;
  const over = (planned: boolean) => cross(art.half * 0.9, top, bottom, planned);
  return [
    marks.gone === null ? body(art, marks) : gone(marks.gone, [...art.roots, art.crown]),
    marks.gone === 'extracted' ? over(false) : '',
    marks.crown ? crownMark(art.crown, false) : '',
    marks.canal ? canals(art, false) : '',
    marks.crownPlan ? crownMark(art.crown, true) : '',
    marks.canalPlan ? canals(art, true) : '',
    marks.implantPlan ? implant(art.upper, true) : '',
    marks.out && marks.gone === null ? over(true) : '',
  ].join('');
}

const TOPS = SURFACES.filter((s): s is Top => s !== 'V');
/** From above. */
function above(art: ToothArt, marks: Marks): string {
  const size = art.half * 0.75;
  // Without its crown an implant is only its head in the gum.
  if (marks.implant && !marks.crown && !marks.crownPlan) {
    return `<circle r="17" fill="${INK.metal}" stroke="${INK.existing}" stroke-width="4"/>${path('M-9 0h18M0 -9v18', `stroke="${INK.existing}" stroke-width="4" stroke-linecap="round"`)}`;
  }
  if (marks.gone !== null && openGap(marks) && !marks.crownPlan) {
    return [
      gone(marks.gone, [art.occlusal]),
      marks.gone === 'extracted' ? cross(size, -size, size, false) : '',
      marks.implantPlan ? `<circle r="${num(size * 0.7)}" fill="${PLAN}"/>` : '',
    ].join('');
  }
  const id = `m-t${String(art.n)}`;
  return [
    clip(id, art.occlusal),
    path(art.occlusal, `fill="${FILL.enamel}"`),
    `<g clip-path="url(#${id})">${surfaces(marks, art.surfaces, `${id}f`)}${TOPS.map((s) =>
      path(art.surfaces[s], `stroke="${INK.soft}" stroke-width="1.6"`),
    ).join('')}</g>`,
    path(art.occlusal, `stroke="${INK.line}" stroke-width="2.2"`),
    marks.crown ? crownMark(art.occlusal, false) : '',
    marks.crownPlan ? crownMark(art.occlusal, true) : '',
    marks.canal || marks.canalPlan
      ? `<circle r="11" fill="#fff" stroke="${marks.canalPlan ? INK.planned : INK.existing}" stroke-width="6"${marks.canalPlan ? ' pathLength="60" stroke-dasharray="6.5 3.5"' : ''}/>`
      : '',
    marks.out ? cross(size, -size, size, true) : '',
  ].join('');
}

const ROOTS = 190;
const CROWN = 100;
const TOP = 60;
const NUMBER = 44;
const HIGH = ROOTS + CROWN + TOP * 2 + 10;
const widthOf = (art: ToothArt) => Math.max(art.half + 6, 44) * 2;

/** One jaw: the roots away from the bite, the chewing sides towards the middle, the numbers outside. */
function row(teeth: readonly Tooth[], upper: boolean, wide: number, down: number): string {
  const arts = teeth.map((t) => ({ ...t, art: toothArt(t.tooth) }));
  let x = (wide - arts.reduce((sum, { art }) => sum + widthOf(art), 0)) / 2;
  const neck = down + (upper ? NUMBER + ROOTS : HIGH - ROOTS);
  const label = down + (upper ? NUMBER - 14 : HIGH + NUMBER - 8);
  return arts
    .map(({ art, marks, tooth }) => {
      const w = widthOf(art);
      const middle = num(x + w / 2);
      x += w;
      const top = upper ? CROWN + TOP + 5 : -(CROWN + TOP + 5);
      return `<g fill="none" transform="translate(${middle} ${num(neck)})">${cheek(art, marks)}<g transform="translate(0 ${String(top)})">${above(art, marks)}</g></g><text x="${middle}" y="${num(label)}" text-anchor="middle" font-size="26"${
        marks.gone !== null && openGap(marks) ? ' fill="#5b6a63"' : ' font-weight="700"'
      }>${String(tooth)}</text>`;
    })
    .join('');
}

/** A full permanent arch: with fewer teeth they are not drawn larger. */
const FULL = 1400;
/** The two jaws, the patient's right at the left of the sheet as on the screen. */
export function mouthSvg(teeth: readonly Tooth[]): string {
  const drawn = teeth.filter((t) => !t.beside);
  const jaws = [true, false].map((upper) => drawn.filter((t) => isUpper(t.tooth) === upper));
  const wide = Math.max(
    FULL,
    ...jaws.map((jaw) => jaw.reduce((sum, t) => sum + widthOf(toothArt(t.tooth)), 0)),
  );
  const one = HIGH + NUMBER;
  const [upper = [], lower = []] = jaws;
  return `<svg class="mouth" direction="ltr" viewBox="0 0 ${num(wide)} ${String(one * 2)}" aria-hidden="true">${PAINTS}${row(upper, true, wide, 0)}${row(lower, false, wide, one)}</svg>`;
}
