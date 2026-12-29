// Recording on the teeth (slice B-01-05; spec B-01a criteria 7–18; the approved drawings): the tooth,
// its surfaces, then what is there, or the item first and then its tooth. Nothing stays in the hand
// after a record; each is written at once (`teeth-saver.ts`), said in the line, and taken back by one
// press. What would end other records, and a planned extraction, is asked about first.
import {
  archOf,
  bridgeUnits,
  ITEM_RULES,
  type Item,
  isGone,
  isMilk,
  isUpper,
  type Mouth,
  mustAsk,
  type Role,
  type Surface,
  sharesPlace,
  standing,
  stands,
  type ToothHeld,
} from '@shifa/dental-chart';
import { digitOf, useTyped } from '@shifa/mouth';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import type { Draft } from './command.ts';
import type { Whose } from './data.ts';
import type { Checked, Written } from './teeth-saver.ts';
import {
  type DentalText,
  didLine,
  draftWords,
  endedWords,
  listed,
  nameOf,
  placeWords,
  planName,
  surfacesWords,
  teethWords,
  whyWords,
} from './text.ts';
import type { TeethPage } from './use-teeth.ts';

export type Layer = 'existing' | 'planned';
type AddDraft = Extract<Draft, { kind: 'add' }>;
export interface Reason {
  reason?: string;
  reasonText?: string;
}
/** A record that is not made before the dentist has seen what it does. */
export interface Waiting {
  readonly title: string;
  readonly action: string;
  /** The tooth goes out, or has gone out: what makes it bleed is said again. */
  readonly out: boolean;
  /** What it would end, each in words. */
  readonly ends: readonly string[];
  readonly asksReason: boolean;
  readonly finish: (reason: Reason) => void;
}
interface Bridge {
  readonly span: readonly number[];
  readonly roles: Readonly<Record<number, Role>>;
}
export type Words = 'note' | 'diagnosis';
/** What is said beside a write, where its own words are not enough. */
interface Telling {
  what?: string | undefined;
  after?: string | undefined;
  no?: 'lineNothing' | 'lineNotRemoved' | 'lineNotChanged' | undefined;
}

export const isOnSurfaces = (item: Item) => ITEM_RULES[item].on === 'surfaces';
export const recordsAt = (mouth: Mouth, n: number): ToothHeld[] =>
  standing(mouth.records).filter((r) => r.tooth === n);
/** Of a treatment: it can be renewed. */
const RENEWED: readonly Item[] = ['filling', 'crown', 'root_canal'];

const inField = (target: EventTarget | null) =>
  document.querySelector('[role$="dialog"][aria-modal="true"], dialog:modal') !== null ||
  (target instanceof HTMLElement &&
    (target.isContentEditable ||
      target.closest('input, textarea, select, [role$="dialog"]') !== null));

export function useRecording({
  page: { saver, view, visitId },
  writes,
  text,
  phone,
  active,
}: {
  page: TeethPage;
  /** The member may write on the teeth of this visit. */
  writes: boolean;
  text: DentalText;
  /** A tooth is smaller than a finger there: a press only opens it, large. */
  phone: boolean;
  /** The teeth are what is on the screen: they have the keys. */
  active: boolean;
}) {
  const [chosen, setChosen] = useState<number | null>(null);
  const [picked, setPicked] = useState<readonly Surface[]>([]);
  const [layer, setLayer] = useState<Layer>('existing');
  /** Taken, but not recorded yet: a tooth or a surface is missing. */
  const [asked, setAsked] = useState<Item | null>(null);
  const [many, setMany] = useState<readonly number[] | null>(null);
  const [bridge, setBridge] = useState<Bridge | null>(null);
  const [said, setSaid] = useState('');
  const [wait, setWait] = useState<Waiting | null>(null);
  /** The record whose dialog is open, by its id. */
  const [more, setMore] = useState<string | null>(null);
  const [sheet, setSheet] = useState(false);
  /** Words begun and not saved, by `note:46` and `diagnosis:46`. */
  const [drafts, setDrafts] = useState<Readonly<Record<string, string>>>({});
  /** Which words are open under a tooth, by its number. */
  const [words, setWords] = useState<Readonly<Record<number, Words | null>>>({});
  /** What a step was called where its command does not say it, for its undo. */
  const called = useRef(new Map<string, string>());

  const { mouth } = view;
  const writing = !writes || view.state.kind === 'closed' ? null : (view.read?.writing ?? null);
  const readOnly = writing === null;
  const n = chosen !== null && mouth !== null && stands(mouth.teeth, chosen) ? chosen : null;
  const isBare = n === null || mouth === null || isGone(recordsAt(mouth, n));
  const surfaces = isBare || readOnly ? [] : picked;
  const planned = layer === 'planned';

  const sentences = (...all: (string | undefined)[]) =>
    all.filter((s) => s !== undefined && s !== '').join(' ');
  const refuse = (
    checked: Exclude<Written, { done: unknown }>,
    on: readonly number[],
    no: Telling['no'],
  ) => {
    const why =
      'held' in checked
        ? text('whyHeld', { teeth: heldWords(checked.held) })
        : whyWords(text, checked.refused, on);
    setAsked(null);
    setSaid(text(no ?? 'lineNothing', { why }));
  };
  const heldWords = (teeth: readonly number[]) =>
    teeth.map((t) => (t === 0 ? text('whole') : String(t))).join('، ');

  /** Written at once, and said. */
  const put = (draft: Draft, { what, after, no }: Telling = {}): boolean => {
    if (mouth === null) return false;
    const out = saver.write(draft);
    if (!('done' in out)) {
      refuse(out, 'tooth' in draft && draft.tooth ? [draft.tooth] : [], no);
      return false;
    }
    if (what !== undefined) called.current.set(out.done.commandId, what);
    const told = what ?? draftWords(text, draft, mouth, out.done.teeth);
    const lost = endedWords(text, mouth, saver.view().mouth, out.ended);
    // A record that is taken off or found wrong ends itself: that is what was said.
    const tells = lost !== '' && !['remove', 'mark_wrong', 'settle', 'note'].includes(draft.kind);
    setSaid(
      sentences(didLine(text, draft, told), tells ? text('lineEnded', { what: lost }) : '', after),
    );
    setPicked([]);
    setAsked(null);
    return true;
  };
  /** What of `ids` the person is asked about before `item` ends it. */
  const askedEnds = (item: Item, ids: readonly string[]): string[] => {
    if (mouth === null) return [];
    const ends = mouth.records.filter((r) => ids.includes(r.id)).map((record) => ({ record }));
    return [
      ...new Set(
        mustAsk(item, ends).map(({ record }) =>
          listed([placeWords(text, record), planName(text, record.values)]),
        ),
      ),
    ];
  };
  const endsOf = (checked: Checked) => ('ends' in checked ? checked.ends : []);
  /** Asked about first where it would end what the person did not speak of. */
  const attempt = (
    draft: Draft,
    {
      item,
      title,
      action,
      telling,
      done,
    }: {
      item: Item;
      title: string;
      action: string;
      telling?: Telling;
      done?: () => void;
    },
  ) => {
    const checked = saver.check(draft);
    if (!('ends' in checked)) {
      refuse(checked, n === null ? [] : [n], telling?.no);
      return;
    }
    const finish = () => {
      if (put({ ...draft, ends: checked.ends }, telling)) done?.();
    };
    const ends = askedEnds(item, checked.ends);
    if (ends.length === 0) finish();
    else setWait({ title, action, out: item === 'extracted', ends, asksReason: false, finish });
  };

  /** Written with all it ends, which its own words say or undo gives back. */
  const write = (draft: Draft, telling: Telling = {}): boolean => {
    const checked = saver.check(draft);
    if ('ends' in checked) return put({ ...draft, ends: checked.ends }, telling);
    refuse(checked, n === null ? [] : [n], telling.no);
    return false;
  };

  const addDraft = (item: Item, teeth: readonly number[], reason: Reason): AddDraft => ({
    kind: 'add',
    item,
    said: {
      ...(planned ? { status: 'planned' as const } : {}),
      ...(isOnSurfaces(item) ? { surfaces } : {}),
      ...reason,
    },
    parts: teeth.map((tooth) => ({
      recordId: crypto.randomUUID(),
      tooth,
      beside: false,
      area: null,
      role: null,
    })),
    groupId: null,
    ends: [],
  });
  /** One record on each of the teeth, and one step to undo; those that cannot have it are named. */
  const start = (item: Item, on: readonly number[]) => {
    const asksReason = item === 'extracted' && planned;
    // Its reason is not known yet, and is refused before anything else is told.
    const trial: Reason = asksReason ? { reason: 'impaction' } : {};
    const tried = on.map((t) => ({ t, checked: saver.check(addDraft(item, [t], trial)) }));
    const can = tried.flatMap(({ t, checked }) => ('ends' in checked ? [t] : []));
    const [first] = tried;
    if (first === undefined) return;
    if (can.length === 0) {
      const { checked, t } = first;
      const again =
        'refused' in checked &&
        checked.refused.code === 'impossible' &&
        checked.refused.reason === 'already_recorded';
      if (again && !planned && RENEWED.includes(item)) {
        setAsked(null);
        const what = draftWords(text, addDraft(item, on, {}), mouth);
        setSaid(text('lineAgain', { what }));
      } else if (!('ends' in checked)) refuse(checked, [t], 'lineNothing');
      return;
    }
    const left = tried.flatMap(({ t, checked }) => {
      if ('ends' in checked) return [];
      const why =
        'held' in checked
          ? text('whyHeld', { teeth: heldWords(checked.held) })
          : whyWords(text, checked.refused, [t]);
      return [`${text('toothShort', { number: String(t) })}: ${why}`];
    });
    const after = left.length === 0 ? undefined : text('lineRefusedOn', { what: left.join('، ') });
    const ids = [...new Set(tried.flatMap(({ checked }) => endsOf(checked)))];
    const finish = (reason: Reason) => {
      if (put({ ...addDraft(item, can, reason), ends: ids }, { after })) setMany(null);
    };
    const ends = askedEnds(item, ids);
    if (!asksReason && ends.length === 0) {
      finish({});
      return;
    }
    const name = nameOf(text, { item, status: planned ? 'planned' : 'existing' });
    setWait({
      title: `${name}: ${teethWords(text, can)}`,
      action: startAction(name, item, planned, text),
      out: item === 'extracted',
      ends,
      asksReason,
      finish,
    });
  };

  const dropAll = () => {
    setAsked(null);
    setBridge(null);
    setMany(null);
    setSaid('');
  };
  const choose = (next: number | null) => {
    if (next !== null && next === n) return;
    setChosen(next);
    setPicked([]);
    // The next tooth starts again from what is in the mouth (criterion 9).
    if (n !== null && bridge === null) setLayer('existing');
    // What was asked for one tooth is never carried over to another.
    if (n !== null) setAsked(null);
    setSaid(n !== null && surfaces.length > 0 ? text('lineLeft', { number: String(n) }) : '');
  };
  /** Two presses, one at each end, choose the teeth of a bridge. */
  const pressBridge = (tooth: number, span: readonly number[]) => {
    const [first] = span;
    if (
      first === undefined ||
      mouth === null ||
      span.length > 1 ||
      isUpper(first) !== isUpper(tooth)
    ) {
      setBridge({ span: [tooth], roles: {} });
      setSaid(text('lineBridgeEnd'));
      return;
    }
    const arch = archOf(mouth.teeth, isUpper(first));
    const [a, b] = [arch.indexOf(first), arch.indexOf(tooth)].toSorted((x, y) => x - y);
    setBridge({ span: arch.slice(a, (b ?? 0) + 1), roles: {} });
    setSaid(text('lineBridgeCheck'));
    if (phone) setSheet(true);
  };
  const pick = (s: Surface) => {
    if (isBare || readOnly) return;
    setPicked(surfaces.includes(s) ? surfaces.filter((x) => x !== s) : [...surfaces, s]);
    setSaid('');
  };
  const press = (tooth: number, surface: Surface | null) => {
    if (many !== null) {
      setMany(many.includes(tooth) ? many.filter((t) => t !== tooth) : [...many, tooth]);
      setSaid('');
      return;
    }
    if (bridge !== null) {
      choose(tooth);
      pressBridge(tooth, bridge.span);
      return;
    }
    if (tooth === n && surface !== null && !phone) pick(surface);
    else choose(tooth);
    if (phone) setSheet(true);
  };

  const units =
    bridge === null || mouth === null || bridge.span.length < 2
      ? []
      : (bridgeUnits(mouth, bridge.span, planned) ?? []).map((u) => ({
          tooth: u.tooth,
          proposed: u.role,
          role: bridge.roles[u.tooth] ?? u.role,
        }));
  const bridgeDraft = (): AddDraft => ({
    kind: 'add',
    item: 'bridge',
    said: planned ? { status: 'planned' } : {},
    parts: units.map(({ tooth, role }) => ({
      recordId: crypto.randomUUID(),
      tooth,
      beside: false,
      area: null,
      role,
    })),
    groupId: crypto.randomUUID(),
    ends: [],
  });

  const take = (item: Item) => {
    const values = { item, status: planned ? ('planned' as const) : ('existing' as const) };
    const name = nameOf(text, values);
    if (item === 'bridge') {
      const isOn = bridge !== null;
      dropAll();
      setPicked([]);
      if (isOn) return;
      setBridge({ span: [], roles: {} });
      setSaid(text('lineBridge'));
      // The sheet covers the mouth, where its teeth are pressed.
      setSheet(false);
      return;
    }
    setBridge(null);
    if (many !== null) {
      if (many.length === 0) setSaid(text('lineMany'));
      else if (isOnSurfaces(item)) setSaid(text('lineManySurfaces'));
      else start(item, many);
      return;
    }
    if (n === null) {
      setAsked(asked === item ? null : item);
      setSaid('');
      return;
    }
    if (isOnSurfaces(item) && surfaces.length === 0) {
      // Whether it can be here at all is told before its surfaces are asked for.
      const checked = saver.check({
        ...addDraft(item, [n], {}),
        said: { ...(planned ? { status: 'planned' } : {}), surfaces: ['O'] },
      });
      const no = 'refused' in checked ? checked.refused : null;
      const isAgain = no?.code === 'impossible' && no.reason === 'already_recorded';
      if ('held' in checked || (no !== null && !isAgain))
        refuse(checked as never, [n], 'lineNothing');
      else {
        setAsked(item);
        setSaid(text('linePickSurface', { item: name, number: String(n) }));
      }
      return;
    }
    start(item, [n]);
  };

  const undo = () => {
    if (mouth === null) return;
    const out = saver.undo();
    if (out === null) return;
    if ('refused' in out) {
      setSaid(text('lineNotUndone', { why: whyWords(text, out.refused) }));
      return;
    }
    const { commandId, draft, teeth } = out.undone;
    const what = called.current.get(commandId) ?? draftWords(text, draft, mouth, teeth);
    setSaid(text('lineUndone', { what }));
    setAsked(null);
    setBridge(null);
    setMany(null);
    setPicked([]);
    const [only] = teeth;
    if (teeth.length === 1 && only) setChosen(only);
  };

  const [typed, type] = useTyped((number) => {
    if (mouth !== null && stands(mouth.teeth, number)) {
      press(number, null);
      return;
    }
    if (many === null) choose(null);
    setSaid(text('lineNoTooth', { number: String(number) }));
  });
  const onKey = useEffectEvent((event: KeyboardEvent) => {
    // A note is being written, or a question is open: the keys belong to it.
    if (event.defaultPrevented || event.repeat || inField(event.target)) return;
    if (event.key === 'Escape') {
      if (sheet) setSheet(false);
      else dropAll();
      return;
    }
    // By the key's place: an Arabic keyboard writes another letter with it.
    if ((event.ctrlKey || event.metaKey) && !event.shiftKey && event.code === 'KeyZ') {
      event.preventDefault();
      if (!readOnly) undo();
      return;
    }
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    if (digitOf(event.key) !== null) type(event.key);
  });
  useEffect(() => {
    if (!active) return undefined;
    const listen = (event: KeyboardEvent) => {
      onKey(event);
    };
    window.addEventListener('keydown', listen);
    return () => {
      window.removeEventListener('keydown', listen);
    };
  }, [active]);

  /** What to do next, while nothing else has to be said. */
  const next = () => {
    if (readOnly) return text('lineRead');
    if (surfaces.length > 0) return text(planned ? 'linePickedPlan' : 'linePicked');
    if (asked !== null) {
      const item = nameOf(text, { item: asked, status: planned ? 'planned' : 'existing' });
      if (n === null) return text('linePressTooth', { item });
      if (isOnSurfaces(asked)) return text('linePickSurface', { item, number: String(n) });
    }
    if (!phone) return text('lineWide');
    return text(sheet ? 'linePhoneOpen' : 'linePhone');
  };

  return {
    visitId,
    n,
    surfaces,
    layer,
    asked,
    many,
    bridge,
    units,
    wait,
    more,
    sheet: sheet && (n !== null || units.length > 0),
    drafts,
    readOnly,
    writing,
    typed,
    line: said === '' ? next() : said,
    /** The favourites that come first: a child's own on a milk tooth (criterion 22). */
    whose: (isMilk(n ?? many?.[0] ?? (mouth?.teeth.dentition === 'primary' ? 51 : 11))
      ? 'child'
      : 'adult') as Whose,
    say: setSaid,
    press,
    pick,
    pickAll: (all: readonly Surface[]) => {
      setPicked(all);
      setSaid('');
    },
    /** From a list: as a press on the tooth. */
    open: (tooth: number) => {
      choose(tooth);
      if (phone) setSheet(true);
    },
    take,
    undo,
    drop: dropAll,
    write,
    attempt,
    /** «سجّل …» of what was taken before its tooth or surfaces. */
    confirm: () => {
      if (asked !== null && n !== null) start(asked, [n]);
    },
    takeLayer: (to: Layer) => {
      setLayer(to);
      setAsked(null);
      setBridge(null);
      setSaid('');
    },
    toggleMany: () => {
      dropAll();
      setPicked([]);
      if (many === null) setMany(n === null ? [] : [n]);
    },
    setRole: (tooth: number, role: Role) => {
      if (bridge) setBridge({ ...bridge, roles: { ...bridge.roles, [tooth]: role } });
    },
    whyNoBridge: (): string | null => {
      if (units.length === 0) return null;
      const checked = saver.check(bridgeDraft());
      if ('ends' in checked) return null;
      return 'held' in checked
        ? text('whyHeld', { teeth: heldWords(checked.held) })
        : whyWords(text, checked.refused);
    },
    saveBridge: () => {
      attempt(bridgeDraft(), {
        item: 'bridge',
        title: text(planned ? 'bridgePlanned' : 'bridgeExisting'),
        action: text('bridgeSave'),
        done: () => {
          setBridge(null);
        },
      });
    },
    closeSheet: () => {
      setSheet(false);
      if (bridge !== null) dropAll();
    },
    ask: setWait,
    openMore: setMore,
    /** What was begun on a tooth is still open when one comes back to it. */
    wordsOpen: (tooth: number): Words | null => words[tooth] ?? null,
    toggleWords: (tooth: number, which: Words) => {
      setWords({ ...words, [tooth]: words[tooth] === which ? null : which });
    },
    draft: (key: string, next: string | null) => {
      setDrafts((held) => {
        const { [key]: _, ...rest } = held;
        return next === null ? rest : { ...rest, [key]: next };
      });
    },
    /** A milk tooth for the permanent one of its place, or back. */
    swap: () => {
      const other = n === null ? null : sharesPlace(n);
      if (mouth === null || n === null || other === null) return;
      const { dentition, milkTeeth } = mouth.teeth;
      const milk = isMilk(n) ? milkTeeth.filter((t) => t !== n) : [...milkTeeth, other];
      const has = recordsAt(mouth, n).length > 0;
      attempt(
        {
          kind: 'dentition',
          recordId: crypto.randomUUID(),
          teeth: { dentition, milkTeeth: milk },
          ends: [],
        },
        {
          item: 'missing',
          title: text('didSwap', { number: String(n), other: String(other) }),
          action: text('changeTeeth'),
          telling: {
            what: text('didSwap', { number: String(n), other: String(other) }),
            after: has ? text('lineKept', { number: String(n), other: String(other) }) : undefined,
            no: 'lineNotChanged',
          },
          done: () => {
            setChosen(other);
          },
        },
      );
    },
    surfacesOf: (tooth: number) => surfacesWords(text, tooth, surfaces),
  };
}
export type Recording = ReturnType<typeof useRecording>;

function startAction(name: string, item: Item, planned: boolean, text: DentalText): string {
  if (item !== 'extracted') return text('takeIt', { item: name });
  return text(planned ? 'planOut' : 'recordOut');
}
