// The solid mouth inside the page.
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { type Content, createStage, type Hands, type Stage, type View } from '../jaw/stage.ts';

export function StageView({
  content,
  view,
  hands,
  children,
}: {
  content: Content;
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
    // The words are on the page before the jaws are built.
    const soon = setTimeout(() => {
      if (!host.current || !layer.current) return;
      try {
        made = createStage(host.current, layer.current, latest.current.view, {
          press: (n, s) => {
            latest.current.hands.press(n, s);
          },
          near: (s) => {
            latest.current.hands.near(s);
          },
          hover: (at) => {
            latest.current.hands.hover(at);
          },
          turned: () => {
            latest.current.hands.turned();
          },
          zoom: (by) => {
            latest.current.hands.zoom(by);
          },
          spun: () => {
            latest.current.hands.spun();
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
    stage?.show(content);
  }, [stage, content]);
  useEffect(() => {
    stage?.look(view);
  }, [stage, view]);
  return (
    <div ref={host} dir="ltr" className="stage" data-tour="stage">
      <div ref={layer} className="numbers" />
      {failed || !stage ? (
        <p dir="rtl" className="wait">
          {failed ? 'هذا المتصفح لا يعرض الرسوم المجسمة. افتح الصفحة في متصفح أحدث.' : 'يُبنى الفم…'}
        </p>
      ) : null}
      {children}
    </div>
  );
}
