// Whether a drug meets one of the patient's recorded allergies (spec A-08 criteria 13–15, 41; slice
// A-08-03): by name, generic or trade, in Arabic or Latin; by our own drug group; and by the groups
// that may share. Pure, so the server and an offline screen answer alike. It never says a drug is
// safe: `clear` is «compared, nothing found», and what was not compared says why. Interactions and
// dose limits are not looked at anywhere here.
import type { AllergenItem } from './allergens.ts';
import { RELATED_DRUGS, RELATED_SUBSTANCES, WHOLE_GROUPS } from './allergy-families.ts';
import {
  aroundWords,
  familyWords,
  holds,
  type Phrase,
  phraseOf,
  placesOf,
  typedPhrase,
} from './allergy-words.ts';
import type { DrugGroup } from './drugs/groups.ts';

/** What of a drug is compared. */
export interface CheckedDrug {
  /** Generic and trade names, or a free line's. */
  readonly names: readonly string[];
  /** Null: not known, so only its names are compared. */
  readonly group: string | null;
  /** Typed as free text: nothing says what it holds. */
  readonly free: boolean;
}

export interface AllergyTables {
  /** Every published agent: what a name is called in the other language. */
  readonly agents: readonly AllergenItem[];
  /** Of the drug list in force. */
  readonly drugs: readonly {
    readonly nameAr: string;
    readonly nameLatin: string;
    readonly tradeNames: readonly string[];
    readonly group: string;
  }[];
  readonly groups: readonly DrugGroup[];
  /** The drug list or the agents' is hidden from clinics: only names are compared. */
  readonly namesOnly: boolean;
  /** Folds Arabic spelling and Latin case (ADR-0034's `foldArabic`). */
  readonly fold: (text: string) => string;
}

export type AllergyCheckState = 'clear' | 'match' | 'related' | 'unchecked';
export type UncheckedCause =
  | 'free_text'
  | 'no_group'
  | 'allergy_not_recorded'
  | 'list_hidden'
  | 'unknown_agent';

export interface AllergyFinding<A> {
  readonly state: AllergyCheckState;
  /** Only with `unchecked`. */
  readonly cause: UncheckedCause | null;
  /** The allergies met, for `match` and `related`. */
  readonly met: readonly A[];
}

const split = (name: string, at: RegExp): string[] =>
  name
    .split(at)
    .map((p) => p.trim())
    .filter((p) => p !== '');
/** «السلفوناميدات (السلفا)» is two names. */
const aliasesOf = (name: string) => split(name, /[()]/u);
/** And «A + B» two substances. */
const partsOf = (name: string) => split(name, /[()+]/u);

interface Agent {
  readonly id: string;
  readonly phrases: readonly Phrase[];
}
interface Listed {
  readonly names: readonly Phrase[];
  readonly trades: readonly Phrase[];
  readonly parts: readonly Phrase[];
  readonly group: string;
}

/** What a recorded agent was understood to be. */
interface Understood {
  readonly own: Phrase;
  /** Every name of it. */
  readonly names: readonly Phrase[];
  /** And what the listed drugs it names are called, in the other language too. */
  readonly called: readonly Phrase[];
  readonly agentIds: ReadonlySet<string>;
  /** Its own drug group or groups. */
  readonly groups: ReadonlySet<string>;
  /** Those it names themselves: «الأمينوغليكوزيدات». */
  readonly named: ReadonlySet<string>;
  /** Every word of it was: one name recognised says nothing of the others typed beside it. */
  readonly known: boolean;
}

/** What of a drug is held against an agent. */
interface Compared {
  readonly names: readonly Phrase[];
  /** Also all that the listed drugs it names are called, a trade name's substances among them. */
  readonly called: readonly Phrase[];
  readonly keys: readonly string[];
  /** Its names are of no listed drug. */
  readonly unlisted: boolean;
}

export interface AllergyChecker {
  /** False: some of it is in no list; of that, only its own words were compared. */
  readonly knows: (agent: string) => boolean;
  /** `recorded`: the chart says something about allergies, an allergy or «لا حساسية معروفة». */
  readonly check: <A extends { readonly agent: string }>(
    drug: CheckedDrug,
    allergies: readonly A[],
    recorded: boolean,
  ) => AllergyFinding<A>;
}

/** A checker for one chart: what it understood of the allergies typed there goes with it. */
export const allergyChecker = (tables: AllergyTables): AllergyChecker => allergyCheckers(tables)();

/** The tables prepared once, and a checker of its own for each chart. */
export function allergyCheckers(tables: AllergyTables): () => AllergyChecker {
  const { fold, namesOnly } = tables;
  const phrases = (names: readonly string[]) => names.map((n) => phraseOf(fold, n));
  const agents: readonly Agent[] = tables.agents.map(({ id, nameAr, nameEn }) => ({
    id,
    phrases: phrases([nameAr, nameEn].flatMap(aliasesOf)),
  }));
  const listed: readonly Listed[] = tables.drugs.map((d) => ({
    names: phrases([d.nameAr, d.nameLatin].flatMap(aliasesOf)),
    trades: phrases(d.tradeNames),
    parts: phrases([...partsOf(d.nameAr), ...partsOf(d.nameLatin)]),
    group: d.group,
  }));
  const groups = new Map(tables.groups.map((g) => [g.key, g]));
  const groupNames = tables.groups.map((g) => ({
    key: g.key,
    phrases: phrases([g.nameAr, g.nameEn]),
    whole: WHOLE_GROUPS.has(g.key),
  }));
  /** The agents that a whole group stands for; none with names alone compared. */
  const grouped = new Set(
    namesOnly ? [] : tables.groups.filter((g) => WHOLE_GROUPS.has(g.key)).flatMap((g) => g.agents),
  );
  const relatedTo = new Map(Object.entries(RELATED_DRUGS).map(([key, n]) => [key, phrases(n)]));
  const kinds = RELATED_SUBSTANCES.map(phrases);

  const isAround = aroundWords(fold);
  const familyAt = familyWords(fold);

  /** The listed drugs a text names in full, and all it is then called. */
  function drugsNamed(own: Phrase) {
    const found = listed.filter((d) => [...d.names, ...d.trades].some((n) => holds(own, n)));
    return {
      groups: new Set(found.map((d) => d.group)),
      // A trade name stands for what it holds.
      parts: found.filter((d) => d.trades.some((n) => holds(own, n))).flatMap((d) => d.parts),
      names: found.flatMap((d) => [...d.names, ...d.trades]),
    };
  }

  /**
   * The runs of words that stand in none of `names`, are not only words around a name and do not
   * widen one of `families`.
   */
  function leftOver(own: Phrase, names: readonly Phrase[], families: readonly Phrase[]): Phrase[] {
    const taken = new Set([
      ...names.flatMap((name) => placesOf(own, name).flatMap((at) => name.map((_, i) => at + i))),
      ...familyAt(own, families),
    ]);
    const runs: Phrase[] = [];
    let run: Phrase = [];
    own.forEach((word, at) => {
      if (!taken.has(at) && !isAround(word)) run = [...run, word];
      else if (run.length > 0) {
        runs.push(run);
        run = [];
      }
    });
    return run.length > 0 ? [...runs, run] : runs;
  }

  function understand(text: string): Understood {
    const own = typedPhrase(fold, text);
    const found = agents.filter((a) => a.phrases.some((p) => holds(own, p)));
    const named = namesOnly ? { groups: new Set<string>(), parts: [], names: [] } : drugsNamed(own);
    const typed = namesOnly ? [] : groupNames.filter((g) => g.phrases.some((p) => holds(own, p)));
    const agentIds = new Set(found.map((a) => a.id));
    const agentNames = found.flatMap((a) => a.phrases);
    const typedKeys = typed.map((g) => g.key);
    // The name of a wider family than its group is left over: it reaches what nobody compared.
    const wholes = typed.filter((g) => g.whole).flatMap((g) => g.phrases);
    const inGroups = new Set([...named.groups, ...typedKeys]);
    // Also a piece of a drug's name, such as one substance of two: its group is not known.
    const left = leftOver(
      own,
      [...agentNames, ...named.names, ...wholes],
      // Whole groups by their names, and the agents they stand for.
      [...found.filter((a) => grouped.has(a.id)).flatMap((a) => a.phrases), ...wholes],
    );
    const names = [own, ...agentNames, ...named.parts, ...left];
    return {
      own,
      names,
      called: [...names, ...named.names],
      agentIds,
      groups: inGroups,
      named: new Set(typedKeys),
      known: (agentIds.size > 0 || inGroups.size > 0) && left.length === 0,
    };
  }

  /** The agents that are medicines of each group: naproxen is of ibuprofen's. */
  const membersOf = new Map<string, Set<string>>();
  if (!namesOnly) {
    for (const agent of agents) {
      const of = new Set(agent.phrases.flatMap((p) => [...drugsNamed(p).groups]));
      for (const key of of) membersOf.set(key, (membersOf.get(key) ?? new Set()).add(agent.id));
    }
  }

  function byGroup(key: string, agent: Understood): 'match' | 'related' | null {
    const group = groups.get(key);
    if (!group) return null;
    if (group.agents.some((id) => agent.agentIds.has(id))) return 'match';
    // Two groups that one agent stands for: sulfasalazine and co-trimoxazole are both sulfonamides.
    const agentsOf = [...agent.groups].flatMap((g) => groups.get(g)?.agents ?? []);
    if (group.agents.some((id) => agentsOf.includes(id))) return 'match';
    // The group by its name, or a medicine of one that is itself an agent; of a looser group, another
    // medicine may share: it is never called clear.
    if (agent.named.has(key)) return 'match';
    if (agent.groups.has(key)) return group.agents.length > 0 ? 'match' : 'related';
    const of = new Set(agent.agentIds);
    for (const g of agent.groups) {
      for (const id of [...(groups.get(g)?.agents ?? []), ...(membersOf.get(g) ?? [])]) of.add(id);
    }
    return group.related.some((id) => of.has(id)) ? 'related' : null;
  }

  const holdsAny = (names: readonly Phrase[], of: readonly Phrase[]) =>
    names.some((n) => of.some((p) => holds(n, p)));

  /** The drug may share with the agent from another group (RELATED_DRUGS, RELATED_SUBSTANCES). */
  function byFamily({ called, keys, unlisted }: Compared, agent: Understood): boolean {
    const ofAgent = tables.groups.filter(
      (g) => agent.groups.has(g.key) || g.agents.some((id) => agent.agentIds.has(id)),
    );
    const related = [
      ...[...ofAgent.map((g) => g.key), ...agent.agentIds].flatMap(
        (key) => relatedTo.get(key) ?? [],
      ),
      ...kinds.filter((kind) => holdsAny(agent.called, kind)).flat(),
    ];
    if (related.length === 0) return false;
    if (holdsAny(called, related)) return true;
    // Known by its group alone, it may be one of them.
    return unlisted && listed.some((d) => keys.includes(d.group) && holdsAny(d.names, related));
  }

  function compared(drug: CheckedDrug): Compared {
    const names = phrases(drug.names.flatMap(aliasesOf));
    if (namesOnly) return { names, called: names, keys: [], unlisted: false };
    const named = names.map(drugsNamed);
    // The groups its names say count beside its own: a clinic files a combination under one. They
    // only ever warn: without a group of its own it is never called clear.
    const guessed = named.flatMap((n) => [...n.groups]);
    return {
      names,
      called: [...names, ...named.flatMap((n) => [...n.names, ...n.parts])],
      keys: [...new Set([...(drug.group === null ? [] : [drug.group]), ...guessed])],
      unlisted: guessed.length === 0,
    };
  }

  function meets(drug: Compared, agent: Understood) {
    const { names, keys } = drug;
    const named = names.some((n) => holds(agent.own, n)) || holdsAny(names, agent.names);
    if (named) return 'match';
    const found = keys.map((key) => byGroup(key, agent));
    if (found.includes('match')) return 'match';
    return found.includes('related') || (!namesOnly && byFamily(drug, agent)) ? 'related' : null;
  }

  return () => {
    const memo = new Map<string, Understood>();
    const understood = (agent: string): Understood => {
      const held = memo.get(agent) ?? understand(agent);
      memo.set(agent, held);
      return held;
    };
    return {
      knows: (agent) => understood(agent).known,
      check(drug, allergies, recorded) {
        const of = compared(drug);
        const found = allergies.map((allergy) => ({
          allergy,
          state: meets(of, understood(allergy.agent)),
        }));
        for (const state of ['match', 'related'] as const) {
          const met = found.filter((f) => f.state === state);
          if (met.length > 0) {
            // The other kind is told as well: a patient may have both.
            const all = found.filter((f) => f.state !== null);
            return { state, cause: null, met: all.map((f) => f.allergy) };
          }
        }
        const cause: UncheckedCause | null = drug.free
          ? 'free_text'
          : !recorded
            ? 'allergy_not_recorded'
            : namesOnly
              ? 'list_hidden'
              : drug.group === null || !groups.has(drug.group)
                ? 'no_group'
                : allergies.some((a) => !understood(a.agent).known)
                  ? 'unknown_agent'
                  : null;
        return { state: cause === null ? 'clear' : 'unchecked', cause, met: [] };
      },
    };
  };
}
