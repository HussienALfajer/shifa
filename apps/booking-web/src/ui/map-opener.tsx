'use client';
// «أظهر الخريطة» (slice A-11a-03, spec A-11a criterion 11): MapLibre and the first tile are fetched on
// the press, never before. It stands inside `MapBox`, which the server draws, and covers it once
// open. Without scripts the address beside it says the same.
import type { OpenMap } from '@shifa/map';
import { useEffect, useRef, useState } from 'react';

export interface MapOpenerProps {
  pins: readonly { lat: number; lng: number; label: string }[];
  buttonClass: string;
  words: { show: string; note: string; loading: string; failed: string };
}

type Step = 'closed' | 'loading' | 'open' | 'failed';

export function MapOpener({ pins, buttonClass, words }: MapOpenerProps) {
  const [step, setStep] = useState<Step>('closed');
  const holder = useRef<HTMLDivElement>(null);
  const wanted = step === 'loading' || step === 'open';

  useEffect(() => {
    if (!wanted) return;
    let map: OpenMap | undefined;
    let gone = false;
    const fail = () => {
      if (!gone) setStep('failed');
    };
    import('@shifa/map')
      .then(({ openMap }) => {
        if (gone || holder.current === null) return;
        map = openMap({
          container: holder.current,
          pins,
          tilesUrl: `${window.location.origin}/api/public/map/tiles/{z}/{x}/{y}`,
          workerUrl: new URL('maplibre-gl/dist/maplibre-gl-worker.mjs', import.meta.url).href,
          onFail: fail,
        });
        setStep('open');
      })
      .catch(fail);
    return () => {
      gone = true;
      map?.close();
    };
  }, [wanted, pins]);

  if (!wanted) {
    return (
      <>
        {step === 'closed' && (
          // Raw, with the class the server hands over: Button of @shifa/ui would bring its library.
          // eslint-disable-next-line shifa/no-raw-button
          <button
            type="button"
            className={buttonClass}
            onClick={() => {
              setStep('loading');
            }}
          >
            {words.show}
          </button>
        )}
        <span role={step === 'failed' ? 'status' : undefined}>
          {step === 'failed' ? words.failed : words.note}
        </span>
      </>
    );
  }
  return (
    <>
      {/* Holds the open map's height; the map itself covers the whole box. */}
      <div className="h-(--shifa-width-90)" />
      <div className="absolute inset-0 text-text-default">
        <div ref={holder} className="size-full" />
        {step === 'loading' && (
          <span role="status" className="absolute inset-0 grid place-items-center">
            {words.loading}
          </span>
        )}
        <span
          dir="ltr"
          className="absolute end-2 bottom-1 rounded-mark bg-bg-surface px-1 text-caption leading-heading text-text-muted"
        >
          © OpenStreetMap
        </span>
      </div>
    </>
  );
}
