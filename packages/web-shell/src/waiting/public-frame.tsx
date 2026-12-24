// What the two pages without a session sit in (slice A-05-12; spec A-05 criterion 47): the
// waiting-room screen `/tv` (always dark) and the public QR page `/q/<token>` (the device's theme,
// or the one chosen on this browser). The translator, Arabic right to left and the theme: none of
// the shell's session, router, query cache or realtime client, so neither page loads session code.
import type { WaitingRoomKey } from '@shifa/i18n';
import { createI18n } from '@shifa/i18n/runtime';
import { DirectionProvider, ThemeProvider } from '@shifa/ui';
import { type ReactNode, useState } from 'react';
import { I18nextProvider, useTranslation } from 'react-i18next';
import { withDeadline } from '../deadline.ts';
import { useThemePreference } from '../theme.ts';

function SystemTheme({ children }: { children: ReactNode }) {
  const { theme } = useThemePreference();
  return (
    <ThemeProvider theme={theme}>
      <div className="min-h-dvh bg-bg-app text-text-default">{children}</div>
    </ThemeProvider>
  );
}

export function PublicFrame({
  theme,
  children,
}: {
  /** `dark` for the TV; `system` follows the chosen or the device's theme. */
  theme: 'system' | 'dark';
  children: ReactNode;
}) {
  const [i18n] = useState(createI18n);
  return (
    <I18nextProvider i18n={i18n}>
      <DirectionProvider dir="rtl" lang="ar">
        {theme === 'dark' ? (
          <ThemeProvider theme="dark">
            <div className="min-h-dvh bg-bg-app text-text-default">{children}</div>
          </ThemeProvider>
        ) : (
          <SystemTheme>{children}</SystemTheme>
        )}
      </DirectionProvider>
    </I18nextProvider>
  );
}

export type WaitingText = (key: WaitingRoomKey, values?: Record<string, unknown>) => string;

/** The pages' words (`waitingRoom` namespace). */
export function useWaitingText(): WaitingText {
  const { t } = useTranslation('waitingRoom');
  return (key, values) => t(key, values ?? {});
}

/** "HH:mm" of an instant in a zone (the device's when none), Western digits (OD-20). */
export function clockOf(instant: string | number | Date, timeZone?: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    ...(timeZone === undefined ? {} : { timeZone }),
  }).format(new Date(instant));
}

/**
 * Fetches `/api<path>` on this page's own origin without cookies; JSON body or null. Throws when
 * no answer came in time.
 */
export async function publicFetch(
  path: string,
  init: { method?: 'GET' | 'POST'; body?: unknown; headers?: Record<string, string> } = {},
): Promise<{ status: number; body: unknown; etag: string | null }> {
  const response = await withDeadline((signal) =>
    fetch(`/api${path}`, {
      method: init.method ?? 'GET',
      credentials: 'omit',
      cache: 'no-store',
      signal,
      headers: {
        accept: 'application/json',
        ...(init.body === undefined ? {} : { 'content-type': 'application/json' }),
        ...init.headers,
      },
      ...(init.body === undefined ? {} : { body: JSON.stringify(init.body) }),
    }),
  );
  const body: unknown = await response.json().catch(() => null);
  return { status: response.status, body, etag: response.headers.get('etag') };
}

/** The error code of an API error envelope, or null. */
export function errorCode(body: unknown): string | null {
  if (typeof body !== 'object' || body === null) return null;
  const error = (body as { error?: { code?: unknown } }).error;
  return typeof error?.code === 'string' ? error.code : null;
}
