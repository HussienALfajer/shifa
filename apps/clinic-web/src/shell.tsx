// The clinic shell (A-01-06): every path but `/tv` and `/q/<token>` (main.tsx).
import { mountShellApp } from '@shifa/web-shell';

export function mountClinicShell(element: HTMLElement): void {
  mountShellApp({
    app: 'clinic',
    element,
    version: import.meta.env.SHIFA_APP_VERSION,
    serviceWorker: import.meta.env.PROD,
  });
}
