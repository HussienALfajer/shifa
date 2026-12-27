// Fail-closed at start: a handler without an access annotation, or with both, stops the app.
import { Controller, Get, Post } from '@nestjs/common';
import { afterEach, describe, expect, it } from 'vitest';
import {
  NotInSupportSession,
  OpenWhenSuspended,
  Public,
  RequirePermission,
  SignedIn,
} from '../../src/access/decorators.ts';
import { Contract } from '../../src/platform/contract/index.ts';
import { buildTestApp, offlineDb, type TestApp, testContract } from '../support.ts';
import { TEST_PERMISSIONS, TEST_READ } from './probe.ts';

// Every handler has a contract, so only the access check can refuse these apps.

@Controller('__unannotated')
class UnannotatedController {
  @Public()
  @Contract(testContract('GET', '/__unannotated/fine'))
  @Get('fine')
  fine(): string {
    return 'ok';
  }

  @Contract(testContract('GET', '/__unannotated/missing'))
  @Get('missing')
  forgotten(): string {
    return 'never';
  }

  @Contract(testContract('POST', '/__unannotated/also-missing'))
  @Post('also-missing')
  alsoForgotten(): string {
    return 'never';
  }

  /** Not a route handler: needs no annotation. */
  helper(): string {
    return 'helper';
  }
}

@Controller('__both')
class BothController {
  @Public()
  @RequirePermission(TEST_READ)
  @Contract(testContract('GET', '/__both/confused'))
  @Get('confused')
  confused(): string {
    return 'never';
  }
}

/** A route of the clinic opened to a suspended one's owner: only the export's may be (A-12-04). */
@Controller('__suspended')
class OpenWhenSuspendedController {
  @RequirePermission(TEST_READ)
  @NotInSupportSession()
  @OpenWhenSuspended()
  @Contract(testContract('GET', '/__suspended/other-key'))
  @Get('other-key')
  otherKey(): string {
    return 'never';
  }

  @RequirePermission('clinic.export')
  @OpenWhenSuspended()
  @Contract(testContract('GET', '/__suspended/for-support'))
  @Get('for-support')
  forSupport(): string {
    return 'never';
  }
}

let current: TestApp | undefined;

afterEach(async () => {
  await current?.app.close();
  current = undefined;
});

/** `background` (A-13-02) is for a member's read behind a permission alone. */
const refreshes = (method: 'GET' | 'POST', path: string) => ({
  ...testContract(method, path),
  background: true as const,
});
@Controller('__background')
class BackgroundController {
  @SignedIn()
  @Contract(refreshes('GET', '/__background/session'))
  @Get('session')
  session(): string {
    return 'never';
  }

  @RequirePermission(TEST_READ)
  @Contract(refreshes('POST', '/__background/write'))
  @Post('write')
  write(): string {
    return 'never';
  }

  @RequirePermission(TEST_READ)
  @Contract(refreshes('GET', '/__background/read'))
  @Get('read')
  read(): string {
    return 'ok';
  }
}

describe('access check at start', () => {
  it('refuses to start and names every unannotated handler', async () => {
    const start = buildTestApp({ db: offlineDb(), controllers: [UnannotatedController] });
    await expect(start).rejects.toThrow(/UnannotatedController\.forgotten/);
    await expect(start).rejects.toThrow(/UnannotatedController\.alsoForgotten/);
    await expect(start).rejects.not.toThrow(/UnannotatedController\.(fine|helper)/);
  });

  it('refuses to start when a handler has both @Public and @RequirePermission', async () => {
    const start = buildTestApp({ db: offlineDb(), controllers: [BothController] });
    await expect(start).rejects.toThrow(/BothController\.confused/);
  });

  it('refuses to start when a route opens to a suspended clinic beyond its export', async () => {
    const start = buildTestApp({
      db: offlineDb(),
      controllers: [OpenWhenSuspendedController],
      permissions: TEST_PERMISSIONS,
    });
    await expect(start).rejects.toThrow(/OpenWhenSuspendedController\.otherKey/);
    await expect(start).rejects.toThrow(/OpenWhenSuspendedController\.forSupport/);
  });

  it('refuses to start when anything but a permitted read may be asked for in the background', async () => {
    const start = buildTestApp({
      db: offlineDb(),
      controllers: [BackgroundController],
      permissions: TEST_PERMISSIONS,
    });
    await expect(start).rejects.toThrow(/BackgroundController\.session/);
    await expect(start).rejects.toThrow(/BackgroundController\.write/);
    await expect(start).rejects.not.toThrow(/BackgroundController\.read/);
  });

  it('starts when every handler is annotated', async () => {
    current = await buildTestApp({ db: offlineDb() });
    const res = await current.app.inject({ method: 'GET', url: '/health/live' });
    expect(res.statusCode).toBe(200);
  });
});
