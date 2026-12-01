// The waiting-room display is always dark (A-05-01, sheet A05SheetTv): its components carry their
// own dark theme scope, whatever the page around them. `display: contents`, so the scope adds no
// box and an absolutely placed call still covers the screen.
import type { ReactNode } from 'react';

export function TvDark({ children }: { children: ReactNode }) {
  return (
    <div data-theme="dark" className="contents">
      {children}
    </div>
  );
}
