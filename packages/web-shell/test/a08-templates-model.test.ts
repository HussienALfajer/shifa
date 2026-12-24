// Slice A-08-07, pure: what of a bundle is added to a visit (spec A-08 criteria 18, 46), and what a
// template or a bundle is while it is written (criteria 17, 45).
import { ADVICE_PART, AddBundleRequest, FOLLOW_UP_PART } from '@shifa/contracts';
import { describe, expect, it } from 'vitest';
import {
  ALL_ON,
  appliedOf,
  type PartKey,
  planOf,
  type Ticks,
} from '../src/clinical/templates/apply-model.ts';
import {
  draftOfEditing,
  EMPTY_TEMPLATE,
  ordered,
  partsInput,
  templateKey,
  whyNot,
} from '../src/clinical/templates/model.ts';
import { must } from './a03-support.ts';
import { AID } from './a04-support.ts';
import {
  IBUPROFEN,
  line,
  MATCH,
  PARACETAMOL,
  prescription,
  RX_ID,
} from './a08-prescription-support.ts';
import { bundle, PART, PLATFORM, plan, preview, SHARED } from './a08-templates-support.ts';

const MATCH_SEVERITY = MATCH.allergies[0]?.severity;

const off = (...keys: PartKey[]): Ticks => ({ ...ALL_ON, off: new Set(keys) });
const forced: Ticks = { ...ALL_ON, forced: new Set([PART.amoxicillin]) };
const copyName = (name: string) => `نسخة من ${name}`;

describe('what is added', () => {
  it('all but the drug that meets an allergy, until it is ticked itself', () => {
    const plan = planOf(preview(), ALL_ON);
    expect(plan.ids).toEqual([PART.diagnosis, PART.paracetamol, ADVICE_PART, FOLLOW_UP_PART]);
    expect(plan.skipped.map((l) => l.id)).toEqual([PART.amoxicillin]);
    expect(planOf(preview(), forced).ids).toContain(PART.amoxicillin);
  });

  it('a drug related to an allergy is ticked, with its warning', () => {
    const lines = preview().lines.map((l) => ({
      ...l,
      safety: { ...MATCH, state: 'related' as const },
    }));
    expect(planOf(preview({ lines }), ALL_ON).added).toHaveLength(2);
  });

  it('nothing of a part whose tick is off', () => {
    const plan = planOf(preview(), off('lines', 'advice'));
    expect(plan.ids).toEqual([PART.diagnosis, FOLLOW_UP_PART]);
    expect(plan.added).toEqual([]);
  });

  it('nothing that is there already, nor advice the plan has no room for', () => {
    const shown = preview();
    const there = preview({
      diagnoses: shown.diagnoses.map((d) => ({ ...d, already: true })),
      lines: shown.lines.map((l) => ({ ...l, already: true })),
      advice: { ...must(shown.advice), fits: false },
    });
    const plan = planOf(there, ALL_ON);
    expect(plan.ids).toEqual([FOLLOW_UP_PART]);
    expect(plan.parts.filter((p) => p.possible).map((p) => p.key)).toEqual(['followUp']);
    // One that is in the draft is not kept out by its allergy.
    expect(plan.skipped).toEqual([]);
  });

  it('no line when the draft takes fewer', () => {
    const plan = planOf(preview({ linesLeft: 1 }), forced);
    expect(plan.noRoom).toBe(true);
    expect(plan.ids).not.toContain(PART.paracetamol);
    expect(planOf(preview({ linesLeft: 1 }), ALL_ON).noRoom).toBe(false);
  });

  it('is said afterwards: what joined, what was kept out and why', () => {
    const answer = plan({ prescription: prescription([line(1, PARACETAMOL)]) });
    const said = appliedOf(preview(), planOf(preview(), ALL_ON), answer);
    expect(said.drugs).toHaveLength(1);
    expect(said.skipped.allergies).toEqual([{ agent: 'بنسلين', severity: MATCH_SEVERITY }]);
    expect(said.forced.names).toEqual([]);
    expect(said.prescriptionId).toBe(RX_ID);
    // The doctor wanted none of the drugs: nothing was kept out, and no draft is named.
    const none = appliedOf(preview(), planOf(preview(), off('lines')), answer);
    expect(none.skipped.names).toEqual([]);
    expect(none.prescriptionId).toBeNull();
  });

  it('a drug that meets an allergy recorded since the preview is said to wait for its reason', () => {
    const met = { ...line(1, PARACETAMOL), safety: MATCH };
    const answer = plan({ prescription: prescription([met]) });
    const said = appliedOf(preview(), planOf(preview(), ALL_ON), answer);
    expect(said.forced.names).toEqual(said.drugs);
    expect(said.forced.allergies[0]?.agent).toBe('بنسلين');
  });
});

describe('what is written', () => {
  it('one’s own keeps its name; a colleague’s is a copy, not shared', () => {
    const own = draftOfEditing({ kind: 'bundle', from: 'own', item: bundle() }, copyName);
    expect(own.name).toBe(bundle().name);
    const copy = draftOfEditing({ kind: 'bundle', from: 'shared', item: SHARED }, copyName);
    expect(copy.name).toBe(`نسخة من ${SHARED.name}`);
    expect(copy.shared).toBe(false);
    expect(partsInput(copy)).toEqual(partsInput(own));
    const long = { ...SHARED, name: 'س'.repeat(80) };
    expect(
      draftOfEditing({ kind: 'bundle', from: 'shared', item: long }, copyName).name,
    ).toHaveLength(80);
  });

  it('is what the server takes', () => {
    const { name, shared, ...draft } = draftOfEditing(
      { kind: 'bundle', from: 'own', item: bundle() },
      copyName,
    );
    const body = { commandId: AID(1), name, shared, parts: partsInput({ ...draft, name, shared }) };
    expect(AddBundleRequest.parse(body).parts?.lines).toHaveLength(2);
  });

  it('a platform template is copied with its quantity computed', () => {
    const { lines } = draftOfEditing(
      { kind: 'template', from: 'platform', item: PLATFORM },
      copyName,
    );
    expect(partsInput({ ...EMPTY_TEMPLATE, lines }).lines[0]?.quantity).toEqual({
      value: null,
      computed: true,
    });
  });

  it('says why it cannot be saved yet', () => {
    expect(whyNot('template', EMPTY_TEMPLATE)).toBe('whyEmptyTemplate');
    expect(whyNot('bundle', EMPTY_TEMPLATE)).toBe('whyEmptyBundle');
    expect(whyNot('bundle', { ...EMPTY_TEMPLATE, followUp: '1w' })).toBe('whyName');
    expect(whyNot('bundle', { ...EMPTY_TEMPLATE, followUp: '1w', name: 'متابعة' })).toBeNull();
    const own = draftOfEditing({ kind: 'bundle', from: 'own', item: bundle() }, copyName);
    const open = {
      ...must(own.lines[0]),
      drug: null,
      free: { name: 'شاي بابونج', instruction: '' },
    };
    expect(whyNot('bundle', { ...own, lines: [open] })).toBe('whyInstruction');
    expect(templateKey({ ...own, lines: [...own.lines, open] })).not.toBe(templateKey(own));
  });

  it('keeps the server’s order of use, or goes by name', () => {
    const items = [{ name: 'سعال' }, { name: 'التهاب' }];
    expect(ordered(items, 'used')).toEqual(items);
    expect(ordered(items, 'name').map((i) => i.name)).toEqual(['التهاب', 'سعال']);
    expect(IBUPROFEN.state).toBe('active');
  });
});
