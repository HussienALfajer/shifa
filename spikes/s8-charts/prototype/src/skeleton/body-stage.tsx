// The solid skeleton inside the page.
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { createStage, type Hands, type Shown, type Stage, type View } from './stage.ts';

export function BodyStage({
  shown,
  view,
  hands,
  children,
}: {
  shown: Shown;
  view: View;
  hands: Hands;
  children?: ReactNode;
}) {
  const host = useRef<HTMLDivElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const [stage, setStage] = useState<Stage | undefined>(undefined);
  const [failed, setFailed] = useState(false);
  /** The stage lives longer than one picture of the page: it always asks for the latest. */
  const latest = useRef({ hands, view });
  useEffect(() => {
    latest.current = { hands, view };
  });
  useEffect(() => {
    let made: Stage | undefined;
    const soon = setTimeout(() => {
      if (!host.current || !layer.current) return;
      try {
        made = createStage(host.current, layer.current, latest.current.view, {
          press: (id, side) => {
            latest.current.hands.press(id, side);
          },
          hover: (at) => {
            latest.current.hands.hover(at);
          },
          turned: (yaw) => {
            latest.current.hands.turned(yaw);
          },
        });
        setStage(made);
      } catch {
        setFailed(true);
      }
    }, 30);
    return () => {
      clearTimeout(soon);
      made?.end();
    };
  }, []);
  useEffect(() => {
    stage?.show(shown);
  }, [stage, shown]);
  useEffect(() => {
    stage?.look(view);
  }, [stage, view]);
  return (
    <div ref={host} dir="ltr" className="stage" data-tour="stage">
      <div ref={layer} className="numbers" />
      {failed || !stage ? (
        <p dir="rtl" className="wait">
          {failed
            ? 'هذا المتصفح لا يعرض الرسوم المجسمة. افتح الصفحة في متصفح أحدث.'
            : 'يُبنى الهيكل…'}
        </p>
      ) : null}
      {children}
    </div>
  );
}
