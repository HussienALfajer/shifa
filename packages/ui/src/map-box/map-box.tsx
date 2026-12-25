// MapBox (slice A-11a-03), as the owner approved the sheet on 2026-12-24 ("Shifa Screens · Clinic
// web", page "Proposals", A11SheetComponents; its places are A11Clinic, A11Doctor and A11Pin): the frame a
// map stands in. Before it is asked for it holds a button and why nothing is loaded yet; after, the
// app's own map (this package draws none) with the credit OpenStreetMap asks for. No hook: the
// frame is drawn on the server.
import type { ReactNode } from 'react';
import { cn } from '../lib/cn.ts';

export interface MapBoxProps {
  /** What the map shows: «خريطة فرع الشهباء». */
  label: string;
  /** The app's map; without it the box waits to be asked. */
  children?: ReactNode;
  /** «أظهر الخريطة», or what to do instead when the map failed. */
  ask?: ReactNode;
  /** «تُحمَّل الخريطة عند الطلب فقط، توفيرًا للإنترنت.» */
  note?: ReactNode;
  /** Half as high again: the opened map. */
  tall?: boolean | undefined;
  className?: string | undefined;
}

export function MapBox({ label, children, ask, note, tall = false, className }: MapBoxProps) {
  const shown = children !== undefined;
  return (
    <div
      role="group"
      aria-label={label}
      data-slot="map-box"
      className={cn(
        'relative flex items-center justify-center overflow-hidden rounded-control border border-border-default bg-bg-surface-raised font-ui',
        tall ? 'min-h-(--shifa-width-90)' : 'min-h-(--shifa-width-60)',
        className,
      )}
    >
      {shown ? (
        <>
          <div className="absolute inset-0">{children}</div>
          <span
            dir="ltr"
            className="absolute end-2 bottom-1 rounded-mark bg-bg-surface px-1 text-caption leading-heading text-text-muted"
          >
            © OpenStreetMap
          </span>
        </>
      ) : (
        <div className="flex flex-col items-center gap-2 p-4 text-center text-caption leading-body text-text-muted">
          {ask}
          {note !== undefined && <span>{note}</span>}
        </div>
      )}
    </div>
  );
}
