// A branch on the map, put there by pressing it, dragging the pin or with the arrows (slice
// A-11a-03; `A11Pin`, approved 2026-12-24; spec A-11a criterion 49). The map comes after the page; one
// that does not come leaves the address to be saved without it.
import type { OpenMap } from '@shifa/map';
import type { Point } from '@shifa/map/points';
import { Button, MapBox } from '@shifa/ui';
import { useEffect, useRef, useState } from 'react';
import { usePublicPageText } from './text.ts';

export type MapStep = 'loading' | 'open' | 'failed';

export function PinMap({
  branch,
  pin,
  locked,
  step,
  onStep,
  onMove,
}: {
  branch: string;
  pin: Point | null;
  locked: boolean;
  step: MapStep;
  onStep: (step: MapStep) => void;
  onMove: (to: Point) => void;
}) {
  const text = usePublicPageText();
  const holder = useRef<HTMLDivElement>(null);
  const map = useRef<OpenMap | null>(null);
  const [round, setRound] = useState(0);
  const label = text('placePin', { branch });
  // The map is opened once and told of what changes: it asks for these when it needs them.
  const now = useRef({ pin, onMove, onStep, locked, label });
  now.current = { pin, onMove, onStep, locked, label };

  useEffect(() => {
    let gone = false;
    const fail = () => {
      if (!gone) now.current.onStep('failed');
    };
    now.current.onStep('loading');
    import('./maplibre-draw.ts')
      .then(({ drawMap }) => {
        if (gone || holder.current === null) return;
        const { pin: first, label: name } = now.current;
        map.current = drawMap({
          container: holder.current,
          pins: first === null ? [] : [{ ...first, label: name }],
          pinLabel: name,
          onMove: (to) => {
            const { locked: still, pin: before, onMove: tell } = now.current;
            // A reader's press moves nothing: the pin goes back where it was.
            if (still) map.current?.setPin(before === null ? null : { ...before, label: name });
            else tell(to);
          },
          onFail: fail,
        });
        now.current.onStep('open');
      })
      .catch(fail);
    return () => {
      gone = true;
      map.current?.close();
      map.current = null;
    };
  }, [round]);

  useEffect(() => {
    map.current?.setPin(pin === null ? null : { ...pin, label });
  }, [pin, label]);

  if (step === 'failed') {
    return (
      <MapBox
        label={text('placeMapOf', { branch })}
        tall
        ask={
          <div className="flex flex-col items-center gap-3 p-4 text-center">
            <span role="status" className="text-data leading-body">
              {text('placeMapFailed')}
            </span>
            <Button
              variant="secondary"
              onClick={() => {
                // Its element is there again before the map is opened in it.
                onStep('loading');
                setRound((n) => n + 1);
              }}
            >
              {text('retry')}
            </Button>
          </div>
        }
      />
    );
  }
  return (
    <MapBox label={text('placeMapOf', { branch })} tall>
      <div ref={holder} className="size-full" />
      {step === 'loading' && (
        <span
          role="status"
          className="absolute inset-0 grid place-items-center text-caption leading-body text-text-muted"
        >
          {text('placeMapLoading')}
        </span>
      )}
    </MapBox>
  );
}
