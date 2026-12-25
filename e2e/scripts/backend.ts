// The journeys' backend (slice A-01-06), run with plain Node by global-setup.ts (Playwright's own
// loader does not run the API's start script): the @shifa/db harness container (PostgreSQL 18,
// roles, migrations) under a DB test slot, Centrifugo (A-05-11), Garage (A-07-14), the built API through
// api-process.ts, and `vite
// preview` of both built apps with /api proxied to that API, and the public site (A-11a-03). When everything answers it writes
// one READY line (URLs and seed, to the parent's pipe only) and runs until its stdin closes; then,
// or when a step of the start fails, it stops all of it.
import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { acquireDbTestLock, startHarnessContainer } from '@shifa/db/harness';
import { startGarage } from '@shifa/storage/testing';
import { type PreviewServer, preview } from 'vite';
import {
  freePort,
  MAIN,
  setIdentityEnv,
  startApi,
  waitReady,
} from '../../apps/api/scripts/api-process.ts';
import { startFakePdfService } from '../../apps/api/test/clinical/pdf-service.ts';
import { startCentrifugo } from '../../apps/api/test/realtime/centrifugo.ts';
import {
  MESSAGING_OWNER_PHONE,
  READY_PREFIX,
  REMINDED_PATIENT_PHONE,
  type RunUrls,
  type Seeded,
} from '../support/run.ts';
import { seed } from './seed.ts';
import { startSite } from './site.ts';
import { startWhatsApp } from './whatsapp.ts';

const appDir = (name: string) => fileURLToPath(new URL(`../../apps/${name}/`, import.meta.url));
const say = (line: string) => process.stderr.write(`e2e backend: ${line}\n`);

async function previewApp(name: string, port: number, apiUrl: string): Promise<PreviewServer> {
  const root = appDir(name);
  if (!existsSync(`${root}dist/index.html`)) {
    throw new Error(`apps/${name}/dist is missing: build first (verify runs the build step)`);
  }
  // Read by @shifa/web-shell/vite when it builds the proxy rule.
  process.env['SHIFA_API_URL'] = apiUrl;
  return preview({ root, logLevel: 'warn', preview: { port, strictPort: true, open: false } });
}

const stops: (() => Promise<unknown>)[] = [];
async function stopAll(): Promise<void> {
  for (const stop of stops.splice(0).reverse()) await stop().catch(() => undefined);
}

async function start(): Promise<{ run: RunUrls; seeded: Seeded }> {
  if (!existsSync(MAIN)) throw new Error('apps/api/dist is missing: build first');
  const release = await acquireDbTestLock();
  stops.push(() => {
    release();
    return Promise.resolve();
  });
  const harness = await startHarnessContainer();
  stops.push(() => harness.stop());

  const [apiPort, clinicPort, adminPort] = [await freePort(), await freePort(), await freePort()];
  // Two hosts, so each app keeps its own cookie jar (cookies ignore the port).
  const clinic = `http://localhost:${String(clinicPort)}`;
  const admin = `http://127.0.0.1:${String(adminPort)}`;
  const api = `http://127.0.0.1:${String(apiPort)}`;
  const sitePort = await freePort();
  const site = `http://localhost:${String(sitePort)}`;

  setIdentityEnv({
    DATABASE_URL_AUTH: harness.url('auth'),
    DATABASE_URL_PLATFORM: harness.url('platform'),
    DATABASE_URL_PATIENT: harness.url('patient'),
    BETTER_AUTH_SECRET: randomBytes(36).toString('base64'),
    AUTH_HMAC_KEY: randomBytes(36).toString('base64'),
  });
  // Centrifugo (A-05-05) for the live board journeys (A-05-11): the API tests' container (fresh
  // secrets, memory engine); the previews forward the WebSocket to it on the app's own origin.
  const realtime = await startCentrifugo([clinic, admin]);
  stops.push(() => realtime.container.stop());
  process.env['SHIFA_REALTIME_URL'] = realtime.apiUrl;
  // Garage (A-07-08) for the files journeys (A-07-14): the storage tests' container, fresh keys, data in
  // memory. Only the API reaches it.
  const garage = await startGarage();
  stops.push(() => garage.stop());
  // The WhatsApp gateway's stand-ins (A-09-05): a journey scans and writes through them.
  const whatsapp = await startWhatsApp(apiPort, [MESSAGING_OWNER_PHONE, REMINDED_PATIENT_PHONE]);
  stops.push(() => whatsapp.stop());
  // The PDF service's stand-in (A-11b-06): the patient app reads the stored copy of a paper. The real
  // one is tested with the templates.
  const pdf = await startFakePdfService();
  stops.push(() => pdf.stop());
  const app = startApi(harness.url('app'), apiPort, {
    PDF_URL: pdf.config.url,
    PDF_USERNAME: pdf.config.username,
    PDF_PASSWORD: pdf.config.password,
    ...whatsapp.env,
    STORAGE_S3_URL: garage.config.s3Url,
    STORAGE_ADMIN_URL: garage.config.adminUrl,
    STORAGE_ADMIN_TOKEN: garage.config.adminToken,
    STORAGE_ROOT_KEYS: garage.config.rootKeys,
    CLINIC_WEB_URL: clinic,
    BOOKING_WEB_URL: site,
    REALTIME_API_URL: realtime.apiUrl,
    REALTIME_API_KEY: realtime.apiKey,
    REALTIME_TOKEN_SECRET: realtime.tokenSecret,
    REALTIME_WS_PATH: '/connection/websocket',
  });
  stops.push(async () => {
    app.child.kill('SIGTERM');
    await Promise.race([app.exited, new Promise((resolve) => setTimeout(resolve, 5000))]);
    app.child.kill('SIGKILL');
  });
  try {
    await waitReady(apiPort, app);
  } catch (err) {
    // The API's log names no secret (the boot check proves it); it explains the failure.
    process.stderr.write(app.output());
    throw err;
  }
  say('API ready');

  const clinicServer = await previewApp('clinic-web', clinicPort, api);
  stops.push(() => clinicServer.close());
  const adminServer = await previewApp('admin-web', adminPort, api);
  stops.push(() => adminServer.close());
  stops.push(await startSite(sitePort, api));
  say('apps ready');

  const seeded = await seed({
    auth: harness.url('auth'),
    platform: harness.url('platform'),
    clinicWebUrl: clinic,
  });
  return {
    run: { clinic, admin, api, site, database: harness.url('superuser'), whatsapp: whatsapp.url },
    seeded,
  };
}

try {
  const ready = await start();
  process.stdout.write(`${READY_PREFIX}${JSON.stringify(ready)}\n`);
  // Outside CI each vite preview ends this process when stdin does, before stopAll(): the API and
  // the containers then stayed after every run. Only the listener below decides.
  process.stdin.removeAllListeners('end');
  process.stdin.resume();
  await new Promise((resolve) => process.stdin.once('end', resolve));
} catch (err) {
  say(err instanceof Error ? `${err.name}: ${err.message}` : 'start failed');
  process.exitCode = 1;
} finally {
  await stopAll();
  say('stopped');
}
