// `@shifa/web-shell/tv` (spec A-05 criterion 47): clinic web loads this for `/tv` as a chunk of
// its own, without the shell, the session or the router. `?local=<branch>` is the reception's
// second window (tier 1); otherwise a paired device (tier 2).
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { PublicFrame } from './public-frame.tsx';
import { TvApp, type TvTier } from './tv/tv-app.tsx';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export function mountTv(element: HTMLElement, search: string): void {
  const local = new URLSearchParams(search).get('local');
  const tier: TvTier =
    local !== null && UUID.test(local) ? { kind: 'local', branchId: local } : { kind: 'device' };
  document.title = 'شاشة الانتظار · شفاء';
  createRoot(element).render(
    <StrictMode>
      <PublicFrame theme="dark">
        <TvApp tier={tier} storage={localStorage} />
      </PublicFrame>
    </StrictMode>,
  );
}
