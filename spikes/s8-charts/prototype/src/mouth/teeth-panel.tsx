// Recording beside the mouth, in the order of the work: what kind, the tooth and its surfaces, what
// is there, and what is recorded so far.
import type { Ref } from 'react';
import { BridgeMaker } from '../dental/bridge-maker.tsx';
import { addBridge, type Chart, pushedAside, whyNot } from '../dental/model.ts';
import { Ask, Layers, onSurface, type Tool, Tools } from './tools.tsx';
import { Recorded, ToothCard } from './tooth-card.tsx';
import type { Teeth } from './use-teeth.ts';

export function TeethPanel({
  chart,
  teeth,
  lens,
  onTool,
  onExplain,
}: {
  chart: Chart;
  teeth: Teeth;
  lens: Ref<HTMLCanvasElement>;
  onTool: (t: Tool) => void;
  /** Undefined when there is nothing to tell the patient about the tooth. */
  onExplain: (() => void) | undefined;
}) {
  const { n, asked, layer } = teeth;
  if (teeth.span.length > 1) {
    return (
      <>
        <Layers layer={layer} onLayer={teeth.takeLayer} />
        <BridgeMaker
          chart={chart}
          span={teeth.span}
          layer={layer}
          roles={teeth.roles}
          onRole={teeth.setRole}
          onAdd={(units) => {
            teeth.saveBridge(addBridge(chart, layer, units));
          }}
          onCancel={teeth.drop}
        />
      </>
    );
  }
  return (
    <>
      <Layers layer={layer} onLayer={teeth.takeLayer} />
      <ToothCard
        chart={chart}
        n={n}
        surfaces={teeth.surfaces}
        lens={lens}
        onPick={teeth.pick}
        onPickAll={teeth.pickAll}
        onExplain={onExplain}
      />
      <Tools tool={teeth.bridging ? 'bridge' : asked} layer={layer} onTool={onTool} />
      {asked ? (
        <Ask
          item={asked}
          layer={layer}
          n={n}
          surfaces={teeth.surfaces}
          no={n === undefined ? undefined : whyNot(chart, n, layer, asked)}
          aside={n === undefined || onSurface(asked) ? [] : pushedAside(chart, n, layer, asked)}
          onConfirm={teeth.confirm}
          onCancel={teeth.drop}
        />
      ) : null}
      {n === undefined ? null : (
        <Recorded
          chart={chart}
          n={n}
          onRemove={teeth.remove}
          onRemoveBridge={teeth.removeBridge}
          onClear={teeth.clear}
          onSwap={teeth.swap}
        />
      )}
    </>
  );
}
