// @RequireAnyPermission (A-12-02): one of its keys is enough, none is 403, and the start-up check
// holds it to the rules of the other annotations: one per handler, catalogue keys only.
import { Controller, Get } from '@nestjs/common';
import { afterEach, describe, expect, it } from 'vitest';
import { Public, RequireAnyPermission } from '../../src/access/decorators.ts';
import type { PermissionKey } from '../../src/access/permissions.ts';
import { Contract } from '../../src/platform/contract/index.ts';
import { buildTestApp, offlineDb, type TestApp, testContract } from '../support.ts';
import {
  HeaderAuthAdapter,
  headersFor,
  principalFor,
  TENANT_B,
  TEST_GRANTS,
  TEST_PERMISSIONS,
  TEST_READ,
  TEST_SENSITIVE,
} from './probe.ts';

@Controller('__any')
class AnyController {
  @RequireAnyPermission(TEST_SENSITIVE, TEST_READ)
  @Contract(testContract('GET', '/__any/either'))
  @Get('either')
  either(): { ok: true } {
    return { ok: true };
  }
}

@Controller('__any-both')
class BothController {
  @Public()
  @RequireAnyPermission(TEST_SENSITIVE, TEST_READ)
  @Contract(testContract('GET', '/__any-both/confused'))
  @Get('confused')
  confused(): { ok: true } {
    return { ok: true };
  }
}

@Controller('__any-unknown')
class UnknownController {
  @RequireAnyPermission(TEST_READ, 'made.up' as unknown as PermissionKey)
  @Contract(testContract('GET', '/__any-unknown/typo'))
  @Get('typo')
  typo(): { ok: true } {
    return { ok: true };
  }
}

let current: TestApp | undefined;

afterEach(async () => {
  await current?.app.close();
  current = undefined;
});

const start = (controller: new () => unknown) =>
  buildTestApp({
    db: offlineDb(),
    controllers: [controller],
    permissions: TEST_PERMISSIONS,
    auth: new HeaderAuthAdapter(),
    grants: TEST_GRANTS,
  });

describe('any of several permissions', () => {
  it('one key held is enough; none, another clinic’s or nobody is refused', async () => {
    current = await start(AnyController);
    const { app } = current;
    const status = async (headers: Record<string, string>) =>
      (await app.inject({ method: 'GET', url: '/__any/either', headers })).statusCode;
    expect(await status(headersFor(principalFor('doctor')))).toBe(200);
    expect(await status(headersFor(principalFor('owner')))).toBe(200);
    expect(await status(headersFor(principalFor('assistant')))).toBe(403);
    expect(await status(headersFor(principalFor('platform_admin')))).toBe(403);
    const elsewhere = principalFor('owner', {
      roles: [{ role: 'owner', tenantId: TENANT_B, branchId: null }],
    });
    expect(await status(headersFor(elsewhere))).toBe(403);
    expect(await status({})).toBe(401);
  });

  it('refuses to start beside another annotation, or on a key the catalogue lacks', async () => {
    await expect(start(BothController)).rejects.toThrow(/BothController\.confused/);
    await expect(start(UnknownController)).rejects.toThrow(/made\.up/);
  });
});
