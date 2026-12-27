// The components of A-13 (sheet approved by the owner 2026-12-26, A-13-01) as data for the design-system
// bundle: only JSON crosses from a Design canvas into the bundle's React (bundle-entry.tsx), so a press
// that would open a page does nothing here, and the figure and the steps keep their own state.
import { useState } from 'react';
import {
  type BranchLine,
  type BranchLinesProps,
  BranchLines as CodeBranchLines,
  HiddenFigure as CodeHiddenFigure,
  SetupSteps as CodeSetupSteps,
  WaitingList as CodeWaitingList,
  type HiddenFigureProps,
  type HiddenFigureState,
  type SetupStep,
  type SetupStepsProps,
  type WaitingListItem,
  type WaitingListPlace,
  WaitingNote,
} from '../../src/index.ts';

const nothing = () => undefined;
type Data<T> = Omit<T, 'key' | 'href' | 'onOpen'>;

export function WaitingList({
  items,
  note,
  ...rest
}: {
  'aria-label': string;
  items: (Data<Omit<WaitingListItem, 'places'>> & { places?: Data<WaitingListPlace>[] })[];
  note?: string;
}) {
  if (note !== undefined) return <WaitingNote icon="check-circle">{note}</WaitingNote>;
  return (
    <CodeWaitingList
      {...rest}
      items={items.map(({ places, ...item }) => ({
        ...item,
        key: item.name,
        onOpen: nothing,
        places: places?.map((place) => ({ ...place, key: place.name, onOpen: nothing })),
      }))}
    />
  );
}

/** Works in the canvas: «إظهار» shows `value`, «إخفاء» takes it away. `state` fixes one state. */
export function HiddenFigure({
  value,
  lines,
  state,
  ...rest
}: Pick<HiddenFigureProps, 'label' | 'scope'> & {
  value: string;
  lines?: string[];
  state?: HiddenFigureState;
}) {
  const [shown, setShown] = useState(false);
  return (
    <CodeHiddenFigure
      {...rest}
      state={state ?? (shown ? { kind: 'shown', value, lines } : { kind: 'hidden' })}
      onShow={() => {
        setShown(true);
      }}
      onHide={() => {
        setShown(false);
      }}
    />
  );
}

export function SetupSteps({
  steps,
  done,
  title,
  summary,
}: Pick<SetupStepsProps, 'title' | 'summary'> & { done?: string; steps: Data<SetupStep>[] }) {
  const [folded, setFolded] = useState(false);
  return (
    <CodeSetupSteps
      title={title}
      summary={summary}
      done={done}
      steps={steps.map((step) => ({ ...step, key: step.number, onOpen: nothing }))}
      folded={folded}
      onFoldedChange={setFolded}
    />
  );
}

/** `still`: plain rows, as offline and in a support session. */
export function BranchLines({
  lines,
  still,
  ...rest
}: Omit<BranchLinesProps, 'lines' | 'className'> & {
  lines: Data<BranchLine>[];
  still?: boolean;
}) {
  return (
    <CodeBranchLines
      {...rest}
      lines={lines.map((line) => ({
        ...line,
        key: line.name,
        ...(still === true ? {} : { onOpen: nothing }),
      }))}
    />
  );
}
