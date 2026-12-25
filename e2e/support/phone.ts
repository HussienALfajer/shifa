// What a person does on a phone with WhatsApp, in the journeys (slice A-09-05): scripts/whatsapp.ts does
// it on the stand-ins of the gateway's containers, and its webhook reaches the API as a real one.
import { urls } from './run.ts';

interface Of {
  container: 'platform' | 'clinics';
  /** The gateway's session: a clinic's own, or the platform's. */
  session: string;
}

export type OnThePhone = Of &
  (
    | { does: 'scans'; phone: string }
    | { does: 'writes'; phone: string; words: string }
    | { does: 'logs-out' }
    /** WhatsApp warns the account (A-09-06). */
    | { does: 'is-warned' }
    /** How many messages reached this phone. */
    | { does: 'got'; phone: string }
  );

export const PLATFORM: Of = { container: 'platform', session: 'platform' };
export const clinicOf = (tenantId: string): Of => ({
  container: 'clinics',
  session: `clinic_${tenantId.replaceAll('-', '')}`,
});

async function ask(on: OnThePhone): Promise<number> {
  const res = await fetch(urls().whatsapp, { method: 'POST', body: JSON.stringify(on) });
  // Never the words sent: they hold a code.
  if (!res.ok) throw new Error(`on the phone, "${on.does}" failed: ${await res.text()}`);
  return ((await res.json()) as { result: number }).result;
}

async function heard(on: OnThePhone): Promise<void> {
  const status = await ask(on);
  if (status !== 204) throw new Error(`the webhook of "${on.does}" answered ${String(status)}`);
}

export const scans = (of: Of, phone: string) => heard({ ...of, does: 'scans', phone });
export const writes = (of: Of, phone: string, words: string) =>
  heard({ ...of, does: 'writes', phone, words });
export const logsOut = (of: Of) => heard({ ...of, does: 'logs-out' });
export const isWarned = (of: Of) => heard({ ...of, does: 'is-warned' });
export const messagesTo = (of: Of, phone: string) => ask({ ...of, does: 'got', phone });
