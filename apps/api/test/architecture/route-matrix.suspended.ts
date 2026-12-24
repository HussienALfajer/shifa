// Every route asked as a member of a suspended clinic who does not own it, then as its owner
// (OD-274, slice A-12-04), for route-matrix.test.ts.
import { randomUUID } from 'node:crypto';
import type { Principal } from '../../src/access/principal.ts';
import { headersFor, principalFor, TENANT_A } from '../access/probe.ts';
import type { TestApp } from '../support.ts';

/** `closed`: refused with `clinic_suspended`; `open`: those of them that answer the owner. */
export async function whenSuspended(app: TestApp): Promise<{ closed: string[]; open: string[] }> {
  const none = { tenantId: null, branchId: null, roles: [], clinicSuspended: true };
  const { roles } = principalFor('owner');
  const refused = async (route: string, extra: Partial<Principal>) => {
    const [method, url] = route.split(' ') as [string, string];
    const res = await app.app.inject({
      method: method as 'GET',
      url: url.replaceAll(/:[A-Za-z]+/g, randomUUID()),
      headers: headersFor(principalFor('owner', { userId: randomUUID(), ...none, ...extra })),
      ...(method === 'GET' || method === 'HEAD' ? {} : { payload: {} }),
    });
    return res.body.includes('"clinic_suspended"');
  };
  const closed: string[] = [];
  for (const route of app.routes) if (await refused(route, {})) closed.push(route);
  const open: string[] = [];
  for (const route of closed) {
    const owner = { suspendedOwner: { tenantId: TENANT_A, roles } };
    if (!(await refused(route, owner))) open.push(route);
  }
  return { closed, open };
}
