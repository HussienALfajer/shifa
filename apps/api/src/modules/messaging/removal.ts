// Making the gateway forget a session that Shifa gave up (spec A-09 criteria 14, 34; ADR-0036). The
// row says so first (`removal_owed`) and the call follows; while the gateway does not answer, the
// mark stays and the health check tries again, so an unlinked phone never stays linked there.
import { Inject, Injectable } from '@nestjs/common';
import { gatewayScope, TenantDb } from '../../access/index.ts';
import { PlatformNumber } from '../identity/index.ts';
import { PLATFORM_SESSION, sessionOf, WhatsAppGateway } from './gateway.ts';
import { saveSession, sessionRow } from './session-store.ts';
import { GATEWAY } from './tokens.ts';

@Injectable()
export class SessionRemoval {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(GATEWAY) private readonly gateway: WhatsAppGateway | null,
    @Inject(PlatformNumber) private readonly number: PlatformNumber,
  ) {}

  /** Removes the session of a clinic without a link here; false while the gateway is away. */
  async clinic(tenantId: string): Promise<boolean> {
    const scope = gatewayScope({ tenantId });
    const row = await this.tenants.run(scope, (tx) => sessionRow(tx));
    if (row?.status !== 'not_linked') return true;
    if (!(await this.gateway?.remove('clinics', sessionOf(tenantId)))) return false;
    await this.tenants.run(scope, async (tx) => {
      const now = await sessionRow(tx, { lock: true });
      if (now?.status !== 'not_linked' || !now.removalOwed) return;
      await saveSession(tx, now, { removalOwed: false }, { told: false });
    });
    return true;
  }

  /** The same for the platform's own number. */
  async platform(): Promise<boolean> {
    if ((await this.number.read())?.status !== 'not_linked') return true;
    if (!(await this.gateway?.remove('platform', PLATFORM_SESSION))) return false;
    await this.number.change((row) =>
      row.status === 'not_linked' && row.removalOwed ? { removalOwed: false } : null,
    );
    return true;
  }
}
