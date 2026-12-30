// Recording on the teeth (slice B-01-05; spec B-01a criteria 7–18; the approved drawings): the tooth,
// its surfaces, then what is there, or the item first and then its tooth. Nothing stays in the hand
// after a record; each is written at once (`teeth-saver.ts`), said in the line, and taken back by one
// press. What would end other records, and a planned extraction, is asked about first.
import {
  archOf,
  bridgeUnits,
  type Item,
  isGone,
  isMilk,
  isUpper,
  type Mouth,
  type Role,
  type Surface,
  sharesPlace,
  standing,
  stands,
  type ToothHeld,
} from '@shifa/dental-chart';
import { useState } from 'react';
import { addOf, type Bridge, bridgeOf, isOnSurfaces, RENEWED, startAction } from './drafts.ts';
import {
  type DentalText,
  draftWords,
  nameOf,
  surfacesWords,
  teethWords,
  whyWords,
} from './text.ts';
import { useConsentAsk } from './use-consent-ask.ts';
import { useKeys } from './use-keys.ts';
import type { TeethPage } from './use-teeth.ts';
import { type Reason, useWriting, type Waiting } from './use-writing.ts';

export type Layer = 'existing' | 'planned';
export type Words = 'note' | 'diagnosis';

export const recordsAt = (mouth: Mouth, n: number): ToothHeld[] =>
  standing(mouth.records).filter((r) => r.tooth === n);

export function useRecording({
  page,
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
  const { saver, view, visitId } = page;
  const [chosen, setChosen] = useState<number | null>(null);
  const [picked, setPicked] = useState<readonly Surface[]>([]);
  const [layer, setLayer] = useState<Layer>('existing');
  /** Taken, but not recorded yet: a tooth or a surface is missing. */
  const [asked, setAsked] = useState<Item | null>(null);
  const [many, setMany] = useState<readonly number[] | null>(null);
  const [bridge, setBridge] = useState<Bridge | null>(null);
  const [said, setSaid] = useState('');
  const [wait, setWait] = useState<Waiting | null>(null);
  const { onConsent, ...consent } = useConsentAsk();
  /** The record whose dialog is open, by its id. */
  const [more, setMore] = useState<string | null>(null);
  const [sheet, setSheet] = useState(false);
  /** Words begun and not saved, by `note:46` and `diagnosis:46` (`kind:46` is of the latter). */
  const [drafts, setDrafts] = useState<Readonly<Record<string, string>>>({});
  /** Which words are open under a tooth, by its number. */
  const [words, setWords] = useState<Readonly<Record<number, Words | null>>>({});

  const { mouth } = view;
  const writing = !writes || view.state.kind === 'closed' ? null : (view.read?.writing ?? null);
  const readOnly = writing === null;
  const n = chosen !== null && mouth !== null && stands(mouth.teeth, chosen) ? chosen : null;
  const isBare = n === null || mouth === null || isGone(recordsAt(mouth, n));
  const surfaces = isBare || readOnly ? [] : picked;
  const planned = layer === 'planned';

  const { refuse, heldWords, put, askedEnds, endsOf, attempt, write, calledOf } = useWriting({
    page,
    text,
    n,
    onSaid: setSaid,
    onRecorded: (done) => {
      setAsked(null);
      if (done) setPicked([]);
    },
    onAsk: setWait,
    onConsent,
  });

  const addDraft = (item: Item, teeth: readonly number[], reason: Reason) =>
    addOf(item, teeth, { planned, surfaces, reason });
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
      milk: can.some(isMilk),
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
  const bridgeDraft = () => bridgeOf(units, planned);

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
    const { teeth } = out.undone;
    setSaid(text('lineUndone', { what: calledOf(out.undone) }));
    setAsked(null);
    setBridge(null);
    setMany(null);
    setPicked([]);
    const [only] = teeth;
    if (teeth.length === 1 && only) {
      // Chosen as by a press: what is recorded next is not a plan of the tooth before it.
      if (only !== chosen) setLayer('existing');
      setChosen(only);
    }
  };

  const typed = useKeys({
    active,
    onTooth: (number) => {
      if (mouth !== null && stands(mouth.teeth, number)) {
        press(number, null);
        return;
      }
      if (many === null) choose(null);
      setSaid(text('lineNoTooth', { number: String(number) }));
    },
    onEscape: () => {
      if (sheet) setSheet(false);
      else dropAll();
    },
    onUndo: readOnly ? null : undo,
  });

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

  const first = n ?? many?.[0] ?? (mouth?.teeth.dentition === 'primary' ? 51 : 11);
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
    whose: isMilk(first) ? ('child' as const) : ('adult' as const),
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
    ...consent,
    openMore: setMore,
    /** What was begun on a tooth is still open when one comes back to it. */
    wordsOpen: (tooth: number): Words | null => words[tooth] ?? null,
    toggleWords: (tooth: number, which: Words) => {
      setWords({ ...words, [tooth]: words[tooth] === which ? null : which });
    },
    draft: (key: string, next: string | null) => {
      setDrafts((held) => {
        const rest = Object.entries(held).filter(([k]) => k !== key);
        return Object.fromEntries(next === null ? rest : [...rest, [key, next]]);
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
