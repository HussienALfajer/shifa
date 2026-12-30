// Slice B-02-03, what a change of a plan sends (spec B-02a criteria 4, 6–8, 10, 11): the whole of what is
// not settled, as the server takes it, and nothing of what the patient accepted.
import { SavePlanRequest } from '@shifa/contracts';
import { describe, expect, it } from 'vitest';
import {
  added,
  again,
  beside,
  canMove,
  discounted,
  type Edit,
  editOf,
  led,
  moved,
  paired,
  removed,
  totalDiscounted,
} from '../src/clinical/plans/draft.ts';
import { nextId } from './b01-teeth-support.ts';
import type { FakePlans } from './b02-plans-server.ts';
import {
  BRIDGE,
  CANAL,
  FILLING,
  IMPLANT,
  plansOn,
  WHITENING,
  withChoice,
  withPlan,
  ZIRCONIA,
} from './b02-plans-support.ts';

const planOf = (server: FakePlans) => server.view(server.first);
const edit = (server: FakePlans) => editOf(planOf(server));
/** As it would be sent: the contract and the server take it. */
function save(server: FakePlans, next: Edit) {
  const { id, version } = planOf(server);
  const body = { commandId: nextId(), expectVersion: version, ...next };
  expect(SavePlanRequest.safeParse(body).error).toBeUndefined();
  return server.save(id, body);
}
const phasesOf = ({ items }: Edit) => items.map((i) => i.phase);
const whitening = () => ({
  ...{ id: nextId(), serviceId: WHITENING.serviceId, recordIds: [], count: 1 },
  ...{ phase: 0, discount: null, choice: null },
});

describe('what a change of a plan sends', () => {
  it('is the draft as it stands, its own discounts and their reason with it', () => {
    const server = withPlan(plansOn());
    server.above = true;
    const id = server.itemOf(CANAL.name);
    save(server, discounted(edit(server), id, { kind: 'percent', value: '25' }, 'humanitarian'));
    const now = save(
      server,
      totalDiscounted(edit(server), 'USD', { kind: 'amount', value: '1000' }, 'humanitarian'),
    );
    expect(edit(server)).toMatchObject({
      name: now.name,
      totalDiscounts: [{ currency: 'USD', kind: 'amount', value: '1000' }],
      discountReasonCode: 'humanitarian',
    });
    expect(edit(server).items.find((i) => i.id === id)?.discount).toEqual({
      kind: 'percent',
      value: '25',
    });
    const none = totalDiscounted(discounted(edit(server), id, null, null), 'USD', null, null);
    expect(save(server, none).totals?.[0]).toMatchObject({ before: { minor: '23500' } });
  });

  it('leaves out what the patient accepted, and the other choice of it', () => {
    const server = withChoice(plansOn()).offered();
    server.answered({ [IMPLANT.name]: 'yes' });
    expect(edit(server).items.map((i) => i.serviceId)).toEqual([CANAL.serviceId]);
    expect(edit(server).phases).toEqual([{ name: null, was: 0 }]);
    save(server, added(edit(server), whitening()));
    expect(planOf(server).items.find((i) => i.name === IMPLANT.name)?.state).toBe('accepted');
  });

  it('asks again of what was refused only when it is asked for, and goes on asking', () => {
    const server = withPlan(plansOn()).offered();
    server.answered({ [CANAL.name]: 'no', [FILLING.name]: 'yes' });
    const canal = server.itemOf(CANAL.name);
    const state = () => planOf(server).draftOf?.items.find((i) => i.id === canal)?.state;
    save(server, added(edit(server), whitening()));
    expect(state()).toBe('declined');
    save(server, again(edit(server), canal));
    expect(state()).toBe('draft');
    save(server, added(edit(server), whitening()));
    expect(state()).toBe('draft');
  });

  it('starts from today’s prices once the offer is over', () => {
    const server = withPlan(plansOn()).offered(undefined, { days: 40, valid: 30 });
    expect(planOf(server).state).toBe('expired');
    expect(edit(server).items).toHaveLength(3);
    save(server, removed(edit(server), server.itemOf(FILLING.name), planOf(server)));
    expect(planOf(server).draftOf?.items).toHaveLength(2);
  });

  it('leaves out what is no longer possible', () => {
    const server = withPlan(plansOn()).offered();
    server.mouth.add('extracted', 26);
    expect(planOf(server).items.find((i) => i.name === FILLING.name)?.state).toBe('impossible');
    expect(edit(server).items.map((i) => i.serviceId)).toEqual([
      CANAL.serviceId,
      ZIRCONIA.serviceId,
    ]);
  });
});

describe('the phases', () => {
  it('a treatment moves one phase on and back, and an empty phase goes', () => {
    const server = withPlan(plansOn());
    const [filling, , crown] = [FILLING, CANAL, ZIRCONIA].map((t) => server.itemOf(t.name));
    const plan = planOf(server);
    let now = edit(server);
    expect(canMove(now, crown ?? '', -1)).toBe(false);
    now = moved(now, crown ?? '', 1, plan);
    expect(now.phases).toHaveLength(2);
    expect(phasesOf(now)).toEqual([0, 0, 1]);
    // Alone in the last phase, it has nowhere to go on to.
    expect(canMove(now, crown ?? '', 1)).toBe(false);
    now = moved(now, filling ?? '', 1, plan);
    expect(phasesOf(now)).toEqual([1, 0, 1]);
    save(server, now);
    now = moved(moved(edit(server), crown ?? '', -1, plan), filling ?? '', -1, plan);
    expect(now.phases).toHaveLength(1);
    expect(phasesOf(now)).toEqual([0, 0, 0]);
    save(server, now);
  });

  it('the choices of a place move together', () => {
    const server = withChoice(plansOn());
    const now = moved(edit(server), server.itemOf(BRIDGE.name), 1, planOf(server));
    const phaseOf = (name: string) => now.items.find((i) => i.id === server.itemOf(name))?.phase;
    expect([phaseOf(BRIDGE.name), phaseOf(IMPLANT.name), phaseOf(CANAL.name)]).toEqual([1, 1, 0]);
    save(server, now);
  });

  it('one that holds what was accepted stays, though nothing in it is asked', () => {
    const server = withPlan(plansOn());
    const crown = server.itemOf(ZIRCONIA.name);
    save(server, moved(edit(server), crown, 1, planOf(server)));
    server.offered().answered({ [FILLING.name]: 'yes', [CANAL.name]: 'yes' });
    // Nothing asked is left in the first phase, and it is still the first.
    expect(edit(server).phases).toHaveLength(2);
    const next = moved(edit(server), crown, 1, planOf(server));
    save(server, next);
    const items = planOf(server).draftOf?.items ?? [];
    expect(planOf(server).draftOf?.phases[0]).toMatchObject({ was: 0 });
    expect(items).toHaveLength(1);
  });
});

describe('choices for one place', () => {
  it('two records become two ways, the first of them recommended', () => {
    const server = withPlan(plansOn(), { only: [IMPLANT, BRIDGE] });
    const ids = [server.itemOf(IMPLANT.name), server.itemOf(BRIDGE.name)];
    const now = save(server, paired(edit(server), ids));
    expect(now.items.map((i) => i.choice?.recommended)).toEqual([true, false]);
    // Three units of a bridge cost less than the implant here; only one of the two counts.
    expect(now.totals?.[0]?.net.minor).toBe('45000');
    expect(save(server, led(edit(server), ids[1] ?? '')).totals?.[0]?.net.minor).toBe('36000');
  });

  it('another way is added beside a treatment, up to three', () => {
    const server = withPlan(plansOn(), { only: [CANAL] });
    const canal = server.itemOf(CANAL.name);
    const one = beside(edit(server), canal, whitening());
    expect(one.items.map((i) => i.choice?.recommended)).toEqual([true, false]);
    const two = beside(one, canal, whitening());
    expect(new Set(two.items.map((i) => i.choice?.groupId)).size).toBe(1);
    save(server, two);
  });

  it('what is left alone is no choice any more, and one of two left is recommended', () => {
    const server = withChoice(plansOn());
    const plan = planOf(server);
    const alone = removed(edit(server), server.itemOf(BRIDGE.name), plan);
    expect(alone.items.map((i) => i.choice)).toEqual([null, null]);
    const three = beside(edit(server), server.itemOf(IMPLANT.name), whitening());
    const left = removed(three, server.itemOf(IMPLANT.name), plan);
    expect(left.items.flatMap((i) => i.choice?.recommended ?? [])).toEqual([true, false]);
    save(server, left);
  });

  it('one that was offered as a choice stays one, so that its price holds', () => {
    const server = withChoice(plansOn()).offered();
    const next = removed(edit(server), server.itemOf(BRIDGE.name), planOf(server));
    const implant = next.items.find((i) => i.serviceId === IMPLANT.serviceId);
    expect(implant?.choice).toMatchObject({ recommended: true });
    save(server, next);
  });
});
