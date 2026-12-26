// The linking QR (spec A-09 criteria 14, 34), one way for a clinic's number and the platform's: read
// from the gateway for each answer, never stored, logged or audited with its value. A link nobody
// scans in five minutes is over: the gateway forgets the session, so an old picture of it is dead.
import { WHATSAPP_RULES, type WhatsAppContainer, type WhatsAppQr } from '@shifa/contracts';
import type { WhatsAppStatus } from '@shifa/db';
import { ApiError } from '../../platform/errors.ts';
import type { SessionInfo, WhatsAppGateway } from './gateway.ts';

/** The gateway renews a QR about every 20 seconds: a page asks well within that. */
const RENEW_MS = 5000;

const SCANNED: WhatsAppQr = { value: null, renewsAt: null };

export async function linkingQr(
  gateway: WhatsAppGateway | null,
  of: {
    container: WhatsAppContainer;
    session: string;
    link: { status: WhatsAppStatus; scanStartedAt: Date | null; removalOwed: boolean } | null;
  },
  now: Date,
): Promise<WhatsAppQr> {
  const { container, session, link } = of;
  if (link === null || link.status === 'not_linked' || link.status === 'unlinked_by_phone') {
    throw new ApiError(409, 'not_linked');
  }
  if (link.status !== 'scanning') return SCANNED;
  if (gateway === null) throw new ApiError(503, 'gateway_down');
  if (now.getTime() - (link.scanStartedAt?.getTime() ?? 0) > WHATSAPP_RULES.scanSeconds * 1000) {
    // A scan in the last second is no expired one.
    if (isScanned(await gateway.info(container, session))) return SCANNED;
    await gateway.remove(container, session);
    throw new ApiError(409, 'scan_expired');
  }
  const renewsAt = new Date(now.getTime() + RENEW_MS).toISOString();
  // The gateway is still forgetting the number before: its session has no QR for this link.
  if (link.removalOwed) return { value: null, renewsAt };
  const qr = await gateway.qr(container, session);
  if (qr.kind === 'value') return { value: qr.value, renewsAt };
  const info = qr.kind === 'waiting' ? await gateway.info(container, session) : qr;
  if (isScanned(info)) return SCANNED;
  const dead =
    info.kind === 'missing' ||
    (info.kind === 'found' && (info.status === 'FAILED' || info.status === 'STOPPED'));
  if (info.kind === 'down' || (dead && !(await gateway.startFresh(container, session)))) {
    throw new ApiError(503, 'gateway_down');
  }
  // Still being prepared: the page asks again.
  return { value: null, renewsAt };
}

/** Scanned: its event is on the way. */
const isScanned = (info: SessionInfo): boolean =>
  info.kind === 'found' && (info.status === 'WORKING' || info.status.startsWith('PASSKEY_'));
