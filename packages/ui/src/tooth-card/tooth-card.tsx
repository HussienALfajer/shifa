// ToothCard (slice B-01-04), as on the approved dental chart (design/screens/dental-chart, owner,
// 2026-12-28): the chosen tooth enlarged, its number and name, and its surfaces as buttons for the
// next record. A surface shows what it already holds by the marks of the legend, and says it in its
// name. The names come from the caller, who knows the tooth; the picture too (the mouth package).
import type { ReactNode } from 'react';
import { ChartMark, type ChartMarkTone } from '../chart-legend/chart-mark.tsx';
import { cn } from '../lib/cn.ts';
import { useDirection } from '../providers/direction-provider.tsx';
import { WORDS } from './words.ts';

export interface ToothCardSurface {
  /** `O`, `B`, `L`, `M`, `D`, in the order they are shown. */
  id: string;
  /** The dentist's name for it («الإطباقي»). */
  name: string;
  /** The same in plain words («وجه المضغ»). */
  plain: string;
  /** What is recorded on it. */
  held?: readonly { mark: ChartMarkTone; label: string }[] | undefined;
}

export interface ToothCardProps {
  /** The chosen tooth; null: none yet, and the card says how to choose one. */
  tooth: {
    /** «46». */
    number: string;
    /** «الرحى الأولى السفلية اليمنى». */
    name: string;
    /** No tooth stands in this place: it has no surfaces to choose. */
    gone?: boolean | undefined;
  } | null;
  /** The tooth enlarged. Decoration: the surfaces are chosen by the buttons as well. */
  picture?: ReactNode;
  surfaces?: readonly ToothCardSurface[] | undefined;
  /** The surfaces the next record goes on. */
  picked?: readonly string[] | undefined;
  onPickedChange?: ((picked: string[]) => void) | undefined;
  /** Surfaces one press chooses together, on a back tooth: `MOD` with `['M', 'O', 'D']`. */
  together?: { label: string; surfaces: readonly string[] } | undefined;
  /** At the end of the card's head («اشرح هذا السن»). */
  action?: ReactNode;
  /** Under the surfaces: what is recorded on the tooth. */
  children?: ReactNode;
  className?: string | undefined;
}

const CHIP = cn(
  'relative flex min-h-(--shifa-size-control-md) min-w-0 cursor-pointer flex-col items-center justify-center rounded-control border border-border-default bg-bg-surface px-0.5 py-0.5',
  'font-ui text-200 leading-heading text-text-default hover:bg-selection-subtle',
  'focus-visible:shadow-focus focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-focus',
  'aria-pressed:border-brand-primary aria-pressed:bg-brand-primary aria-pressed:font-semibold aria-pressed:text-brand-on-primary',
);

function Chip({
  name,
  plain,
  label,
  pressed,
  dashed = false,
  held = [],
  onPress,
}: {
  name: string;
  plain: string;
  label: string;
  pressed: boolean;
  dashed?: boolean;
  held?: ToothCardSurface['held'];
  onPress: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      aria-label={label}
      onClick={onPress}
      className={cn(CHIP, dashed && 'border-dashed')}
    >
      <span>{name}</span>{' '}
      <small className={cn('text-100 font-regular', !pressed && 'text-text-muted')}>{plain}</small>
      {held.length > 0 && (
        <span data-theme="light" className="absolute -start-1 -top-1 flex">
          {held.map(({ mark, label: word }) => (
            <ChartMark key={word} tone={mark} className="size-4" />
          ))}
        </span>
      )}
    </button>
  );
}

export function ToothCard({
  tooth,
  picture,
  surfaces = [],
  picked = [],
  onPickedChange,
  together,
  action,
  children,
  className,
}: ToothCardProps) {
  const words = WORDS[useDirection()];
  const box = cn(
    'flex min-w-0 flex-col gap-3 rounded-surface border border-(--shifa-card-border) bg-(--shifa-card-bg) p-3 font-ui text-text-default',
    className,
  );
  if (tooth === null) {
    return (
      <div data-slot="tooth-card" className={box}>
        <p className="m-0 text-200 leading-body text-text-muted">{words.empty}</p>
      </div>
    );
  }
  const all = together?.surfaces.every((id) => picked.includes(id)) ?? false;
  const toggle = (ids: readonly string[], on: boolean) => {
    const rest = picked.filter((id) => !ids.includes(id));
    onPickedChange?.(on ? [...rest, ...ids] : rest);
  };
  const nameOf = (id: string) => surfaces.find((s) => s.id === id)?.name ?? id;
  return (
    <div
      role="group"
      data-slot="tooth-card"
      aria-label={`${tooth.number}${words.join}${tooth.name}`}
      className={box}
    >
      <header className="flex min-w-0 flex-wrap items-center gap-2">
        <b
          dir="ltr"
          className="flex min-w-10 items-center justify-center rounded-input bg-brand-primary px-2 py-0.5 text-body-lg font-bold text-brand-on-primary tabular-nums"
        >
          {tooth.number}
        </b>
        <h2 className="m-0 min-w-0 flex-1 text-body font-semibold leading-heading">{tooth.name}</h2>
        {action}
      </header>
      <div className="flex min-w-0 items-center gap-3">
        {picture !== undefined && (
          <div
            data-slot="tooth-picture"
            className="w-1/4 max-w-(--shifa-size-illustration-lg) min-w-16 shrink-0"
          >
            {picture}
          </div>
        )}
        {tooth.gone === true ? (
          <p className="m-0 min-w-0 flex-1 text-200 leading-body text-text-muted">{words.gone}</p>
        ) : (
          <fieldset
            aria-label={words.surfaces(tooth.number)}
            className="m-0 grid min-w-0 flex-1 grid-cols-3 gap-1 border-0 p-0"
          >
            {surfaces.map(({ id, name, plain, held }) => (
              <Chip
                key={id}
                name={name}
                plain={plain}
                held={held}
                label={[name, plain, ...(held ?? []).map((h) => h.label)].join(words.join)}
                pressed={picked.includes(id)}
                onPress={() => {
                  toggle([id], !picked.includes(id));
                }}
              />
            ))}
            {together !== undefined && (
              <Chip
                dashed
                name={together.label}
                plain={words.together}
                label={`${together.label} ${words.together}${words.join}${together.surfaces.map(nameOf).join(words.and)}`}
                pressed={all}
                onPress={() => {
                  toggle(together.surfaces, !all);
                }}
              />
            )}
          </fieldset>
        )}
      </div>
      {children}
    </div>
  );
}
