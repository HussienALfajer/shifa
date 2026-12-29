// Where a finger signs. A stroke that is too short is no signature.
import { Button } from '@shifa/ui';
import { type PointerEvent, useRef, useState } from 'react';

export function SignPad({ label, onSigned }: { label: string; onSigned: (ok: boolean) => void }) {
  const [paths, setPaths] = useState<readonly string[]>([]);
  const drawing = useRef(false);
  const length = useRef(0);
  const last = useRef({ x: 0, y: 0 });
  const at = (e: PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    return {
      x: Math.round(((e.clientX - box.left) / box.width) * 600),
      y: Math.round(((e.clientY - box.top) / box.height) * 180),
    };
  };
  return (
    <div className="b2-pad">
      <svg
        viewBox="0 0 600 180"
        role="img"
        aria-label={label}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          drawing.current = true;
          const start = at(e);
          last.current = start;
          setPaths((p) => [...p, `M${String(start.x)} ${String(start.y)}`]);
        }}
        onPointerMove={(e) => {
          if (!drawing.current) return;
          const next = at(e);
          length.current += Math.hypot(next.x - last.current.x, next.y - last.current.y);
          last.current = next;
          setPaths((p) => [
            ...p.slice(0, -1),
            `${p.at(-1) ?? ''}L${String(next.x)} ${String(next.y)}`,
          ]);
        }}
        onPointerUp={() => {
          drawing.current = false;
          onSigned(length.current > 120);
        }}
      >
        <line x1="40" x2="560" y1="142" y2="142" />
        {paths.map((d, i) => (
          <path key={String(i)} d={d} />
        ))}
      </svg>
      <div className="b2-between">
        <span className="text-caption text-text-muted">{label}</span>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            setPaths([]);
            length.current = 0;
            onSigned(false);
          }}
        >
          امسح التوقيع
        </Button>
      </div>
    </div>
  );
}
