// The solid mouth in the dark room; it comes with three.js, in the same part as the mouth of the chart.
import { useEffect, useRef, useState } from 'react';
import type { ToldStage } from '../solid/told/stage.ts';
import type { ToldProps } from './props.ts';

export function ToldSolid(props: ToldProps) {
  const { teeth, now, after, story, look, words } = props;
  const [host, layer] = [useRef<HTMLDivElement>(null), useRef<HTMLDivElement>(null)];
  const [stage, setStage] = useState<ToldStage | null>(null);
  const [ready, setReady] = useState(false);
  /** The stage lives longer than one picture of the page: it always asks for the latest. */
  const latest = useRef(props);
  useEffect(() => {
    latest.current = props;
  });
  useEffect(() => {
    let made: ToldStage | null = null;
    let gone = false;
    const lost = () => {
      if (!gone) latest.current.onFail('none');
    };
    import('../solid/mouth-stage.ts')
      .then(({ createToldStage }) => {
        if (gone || !host.current || !layer.current) return;
        const { story: told, look: how } = latest.current;
        made = createToldStage(
          host.current,
          layer.current,
          { teeth, now, after },
          { story: told, look: how },
          {
            press: (n) => {
              latest.current.onPress(n);
            },
            turned: () => {
              latest.current.onTurned();
            },
            zoom: (by) => {
              latest.current.onZoom(by);
            },
            spun: () => {
              latest.current.onSpun();
            },
            ready: () => {
              setReady(true);
            },
            lost,
          },
        );
        setStage(made);
      })
      .catch(lost);
    return () => {
      gone = true;
      made?.end();
      setStage(null);
      setReady(false);
    };
    // The records do not change while they are explained; another mouth is another stage.
  }, [teeth, now, after]);
  useEffect(() => {
    stage?.look({ story, look });
  }, [stage, story, look]);
  const split = story !== null && story.after !== null && look.time === 'both';
  return (
    <div
      className="told-stage"
      data-drawing="solid"
      data-ready={ready ? '' : undefined}
      dir="ltr"
      role="img"
      aria-label={words.mouth}
    >
      <div ref={host} className="mouth-stage" />
      <div ref={layer} className="told-numbers" aria-hidden="true" />
      {split && ready ? (
        <div className="told-twin" aria-hidden="true">
          <span dir="auto">{words.after}</span>
          <span dir="auto">{words.now}</span>
        </div>
      ) : null}
      {ready ? null : (
        <p role="status" dir="auto" className="mouth-wait">
          {words.building}
        </p>
      )}
    </div>
  );
}
