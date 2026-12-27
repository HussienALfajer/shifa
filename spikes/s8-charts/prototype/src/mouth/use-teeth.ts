// Recording on teeth: the tool in the hand, the chosen tooth, and what a press does with them.
import { useState } from 'react';
import { isUpper, type Surface } from '../art/tooth.ts';
import {
  allTeeth,
  archTeeth,
  type Bridge,
  type Chart,
  clearTooth,
  type Entry,
  has,
  isGone,
  type Layer,
  record,
  removeBridge,
  type SurfaceItem,
  sideEffect,
  swapMilk,
  toggleSurfaces,
  toggleWhole,
  type UnitRole,
  type Whole,
  whyNot,
} from '../dental/model.ts';
import { ITEM_NAME, surfaceName } from '../words.ts';
import { onlyFound, onSurface, type Tool, toolName } from './tools.tsx';

const EFFECT = {
  lost: ' أُزيل معه ما كان مسجّلًا على السن، وزر «تراجع» يعيده.',
  restored: ' وعاد ما كان مسجّلًا على السن من قبل.',
} as const;

export function useTeeth(chart: Chart, onChart: (next: Chart) => void) {
  const [chosen, setChosen] = useState<number | undefined>(undefined);
  const [surface, setSurface] = useState<Surface | undefined>(undefined);
  const [layer, setLayer] = useState<Layer>('existing');
  const [tool, setTool] = useState<Tool | undefined>(undefined);
  /** The neighbouring teeth a new bridge would stand on. */
  const [span, setSpan] = useState<readonly number[]>([]);
  const [roles, setRoles] = useState<Readonly<Record<number, UnitRole>>>({});
  const [said, setSaid] = useState('');

  const here = allTeeth(chart);
  const n = chosen !== undefined && here.includes(chosen) ? chosen : undefined;
  const choose = (next: number | undefined, s?: Surface) => {
    setChosen(next);
    setSurface(next !== undefined && isGone(record(chart, next)) ? undefined : s);
    setSaid('');
  };
  /** `teeth`: where a record may have been pushed aside by the press, which is then told. */
  const save = (next: Chart, words: string, teeth: readonly number[]) => {
    if (next === chart) return;
    const effect = sideEffect(chart, next, teeth);
    setSaid(`${words}.${effect ? EFFECT[effect] : ''}`);
    onChart(next);
  };
  const dropBridge = () => {
    setSpan([]);
    setRoles({});
  };

  /** Two presses, one at each end, choose the teeth of a bridge. */
  const pressBridge = (tooth: number) => {
    const [first] = span;
    if (first === undefined || span.length > 1 || isUpper(first) !== isUpper(tooth)) {
      setRoles({});
      setSpan([tooth]);
      setSaid('اضغط الآن آخر سن في الجسر.');
      return;
    }
    const arch = archTeeth(chart, isUpper(first));
    const [a, b] = [arch.indexOf(first), arch.indexOf(tooth)].toSorted((x, y) => x - y);
    setSpan(arch.slice(a, (b ?? 0) + 1));
    setSaid('راجع الدعامات والدمى ثم سجّل الجسر.');
  };
  const apply = (tooth: number, s: Surface | undefined, t: Tool) => {
    if (t === 'bridge') {
      pressBridge(tooth);
      return;
    }
    const at = onlyFound(t) ? 'existing' : layer;
    const no = whyNot(chart, tooth, at, t);
    if (no) {
      setSaid(`لم يُسجَّل شيء. ${no}.`);
      return;
    }
    const plan = at === 'planned' ? ' (مخطط له)' : '';
    const name = `${toolName(t, at)}${plan}`;
    if (!onSurface(t)) {
      const was = has(record(chart, tooth)[at], t);
      const words = `${was ? 'حُذف: ' : ''}السن ${String(tooth)}، ${name}`;
      save(toggleWhole(chart, tooth, at, t), words, [tooth]);
      return;
    }
    if (!s) {
      setSaid(`اختر سطح السن ${String(tooth)}: اضغطه على الرسم المكبّر أو باسمه.`);
      return;
    }
    const was = record(chart, tooth)[at].surfaces[s]?.includes(t) === true;
    const words = `${was ? 'حُذف: ' : ''}السن ${String(tooth)}، السطح ${surfaceName(tooth, s)}، ${name}`;
    save(toggleSurfaces(chart, tooth, at, [s], t), words, [tooth]);
  };

  return {
    n,
    surface,
    layer,
    tool,
    span,
    roles,
    said,
    say: setSaid,
    choose,
    apply,
    dropBridge,
    /** A press on a tooth of the mouth. */
    press: (tooth: number, s: Surface | undefined, only: boolean) => {
      choose(tooth, s);
      if (tool && !only) apply(tooth, s, tool);
    },
    /** A surface of the chosen tooth. */
    pick: (s: Surface) => {
      setSurface(s);
      if (n !== undefined && tool && tool !== 'bridge') apply(n, s, tool);
    },
    takeTool: (t: Tool | undefined) => {
      setTool(t);
      dropBridge();
      if (t === undefined) setSaid('');
      else if (t === 'bridge') setSaid('جسر: اضغط أول سن فيه.');
      else setSaid(`${toolName(t, layer)}: اضغط ${onSurface(t) ? 'سطح السن' : 'السن'}.`);
    },
    takeLayer: (l: Layer) => {
      setLayer(l);
      setSaid('');
      if (tool && l === 'planned' && onlyFound(tool)) setTool(undefined);
    },
    setRole: (tooth: number, role: UnitRole) => {
      setRoles({ ...roles, [tooth]: role });
    },
    saveBridge: (next: Chart) => {
      save(next, `سُجّل الجسر ${span.join(' – ')}`, []);
      dropBridge();
    },
    remove: (e: Entry) => {
      if (n === undefined) return;
      const next =
        e.surfaces.length > 0
          ? toggleSurfaces(chart, n, e.layer, e.surfaces, e.item as SurfaceItem)
          : toggleWhole(chart, n, e.layer, e.item as Whole);
      if (next === chart) {
        const why = e.surfaces.length > 0 ? undefined : whyNot(chart, n, e.layer, e.item);
        setSaid(`لم يُحذف شيء. ${why ?? ''}`);
        return;
      }
      save(next, `حُذف من السن ${String(n)}: ${ITEM_NAME[e.item]}`, [n]);
    },
    removeBridge: (b: Bridge) => {
      save(removeBridge(chart, b.id), 'حُذف الجسر كله', []);
    },
    clear: () => {
      if (n !== undefined) save(clearTooth(chart, n), `مُسح كل ما على السن ${String(n)}`, []);
    },
    swap: () => {
      if (n === undefined) return;
      const next = swapMilk(chart, n);
      // A milk tooth and the permanent one share a place: the choice follows the place.
      const now = n > 50 ? n - 40 : n + 40;
      save(next, `مكان السن ${String(n)} الآن السن ${String(now)}`, []);
      setChosen(now);
      setSurface(undefined);
    },
  };
}
export type Teeth = ReturnType<typeof useTeeth>;
