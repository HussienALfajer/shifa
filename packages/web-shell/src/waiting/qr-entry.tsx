// `@shifa/web-shell/qr` (spec A-05 criteria 16, 47): clinic web loads this for `/q/<token>` as a
// chunk of its own, without the shell, the session or the router; no cookie is sent and no
// service worker is registered from it.
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { PublicFrame } from './public-frame.tsx';
import { QrPage } from './qr/qr-page.tsx';

export function mountQr(element: HTMLElement, token: string): void {
  createRoot(element).render(
    <StrictMode>
      <PublicFrame theme="system">
        <QrPage token={token} />
      </PublicFrame>
    </StrictMode>,
  );
}
