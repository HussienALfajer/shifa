// Beside the mouth what is recorded; on a phone it comes from below, over the mouth.
import type { ReactNode } from 'react';

export function Beside({
  phone,
  open,
  line,
  onShut,
  children,
}: {
  phone: boolean;
  open: boolean;
  line: ReactNode;
  onShut: () => void;
  children: ReactNode;
}) {
  if (!phone) return <aside>{children}</aside>;
  return (
    <section className="sheet" data-open={open} aria-label="السن المختار">
      <button type="button" className="shut" aria-label="إغلاق" onClick={onShut}>
        ×
      </button>
      {line}
      {children}
    </section>
  );
}
