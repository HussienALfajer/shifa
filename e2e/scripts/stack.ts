// The whole product on this computer: the @shifa/db harness container (PostgreSQL 18, roles,
// migrations) under a DB test slot, Centrifugo (A-05-11), Garage (A-07-14), WhatsApp's and the PDF
// service's stand-ins, the built API through api-process.ts, both web apps with /api proxied to it,
// and the public site (A-11a-03). The journeys (backend.ts) take the built apps on free ports;
// `pnpm app:up` (dev-stack.ts) takes the dev servers on fixed ones. This is the only start-up of
// either: a new service is added here.
import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { acquireDbTestLock, startHarnessContainer } from '@shifa/db/harness';
import { startGarage } from '@shifa/storage/testing';
import { createServer, preview } from 'vite';
import {
  freePort,
  MAIN,
  setIdentityEnv,
  startApi,
  waitReady,
} from '../../apps/api/scripts/api-process.ts';
import { startFakePdfService } from '../../apps/api/test/clinical/pdf-service.ts';
import { startCentrifugo } from '../../apps/api/test/realtime/centrifugo.ts';
import type { RunUrls } from '../support/run.ts';
import type { SeedUrls } from './seed.ts';
import { startSite, startSiteDev } from './site.ts';
import { startWhatsApp } from './whatsapp.ts';

type Stop = () => Promise<unknown>;
const STOP_WITHIN_MS = 20_000;

/** What was started, stopped in the opposite order; one more after the end is stopped at once. */
export class Stops {
  #stops: Stop[] = [];
  #ended = false;

  async add(stop: Stop): Promise<void> {
    if (!this.#ended) {
      this.#stops.push(stop);
      return;
    }
    await stop().catch(() => undefined);
    throw new Error('stopped while starting');
  }

  async all(): Promise<void> {
    this.#ended = true;
    for (const stop of this.#stops.splice(0).reverse()) {
      // One that never settles does not keep the others running.
      const late = new Promise((resolve) => setTimeout(resolve, STOP_WITHIN_MS));
      await Promise.race([stop().catch(() => undefined), late]);
    }
  }
}

export interface Ports {
  api: number;
  clinic: number;
  admin: number;
  site: number;
}

export interface StackOptions {
  /** Free ones when none are given. */
  ports?: Ports;
  /** `built`: `vite preview` and the built site; `dev`: the dev servers, which reload on a change. */
  apps: 'built' | 'dev';
  /** The phones that may receive a WhatsApp message (MSG-32). */
  allowed: readonly string[];
  say: (line: string) => void;
  stops: Stops;
}

export interface Stack {
  run: RunUrls;
  /** What the seeds write through. */
  seed: SeedUrls;
  /** Settles when the API ends, with the end of its log. */
  apiEnded: Promise<string>;
  /** Gives the DB test slot back before the end, for a stack that stays up beside test runs. */
  releaseSlot: () => void;
}

/** The servers end with the process that started them, even a killed one (end-with-parent.mjs). */
const END_WITH_PARENT = `--import=${pathToFileURL(fileURLToPath(new URL('end-with-parent.mjs', import.meta.url))).href}`;

const appDir = (name: string) => fileURLToPath(new URL(`../../apps/${name}/`, import.meta.url));

async function startWebApp(
  name: string,
  port: number,
  apps: StackOptions['apps'],
): Promise<{ close: Stop }> {
  const root = appDir(name);
  const on = { port, strictPort: true, open: false };
  if (apps === 'dev') {
    const server = await createServer({ root, logLevel: 'warn', server: on });
    return server.listen();
  }
  if (!existsSync(`${root}dist/index.html`)) {
    throw new Error(`apps/${name}/dist is missing: build first (verify runs the build step)`);
  }
  return preview({ root, logLevel: 'warn', preview: on });
}

export async function startStack(options: StackOptions): Promise<Stack> {
  const { apps, allowed, say, stops } = options;
  if (!existsSync(MAIN)) throw new Error('apps/api/dist is missing: build first');
  const release = await acquireDbTestLock();
  await stops.add(() => {
    release();
    return Promise.resolve();
  });
  const harness = await startHarnessContainer();
  await stops.add(() => harness.stop());
  say('database ready');

  const ports = options.ports ?? {
    api: await freePort(),
    clinic: await freePort(),
    admin: await freePort(),
    site: await freePort(),
  };
  // Two hosts, so each app keeps its own cookie jar (cookies ignore the port).
  const clinic = `http://localhost:${String(ports.clinic)}`;
  const admin = `http://127.0.0.1:${String(ports.admin)}`;
  const api = `http://127.0.0.1:${String(ports.api)}`;
  const site = `http://localhost:${String(ports.site)}`;

  setIdentityEnv({
    DATABASE_URL_AUTH: harness.url('auth'),
    DATABASE_URL_PLATFORM: harness.url('platform'),
    DATABASE_URL_PATIENT: harness.url('patient'),
    BETTER_AUTH_SECRET: randomBytes(36).toString('base64'),
    AUTH_HMAC_KEY: randomBytes(36).toString('base64'),
  });
  // Centrifugo (A-05-05) for the live board (A-05-11): the API tests' container (fresh secrets,
  // memory engine); the web apps forward the WebSocket to it on their own origin.
  const realtime = await startCentrifugo([clinic, admin]);
  await stops.add(() => realtime.container.stop());
  // Garage (A-07-08) for the files (A-07-14): the storage tests' container, fresh keys, data in
  // memory. Only the API reaches it.
  const garage = await startGarage();
  await stops.add(() => garage.stop());
  // The WhatsApp gateway's stand-ins (A-09-05): a person's phone scans and writes through them.
  const whatsapp = await startWhatsApp(ports.api, allowed);
  await stops.add(() => whatsapp.stop());
  // The PDF service's stand-in (A-11b-06): the patient app reads the stored copy of a paper. The real
  // one is tested with the templates.
  const pdf = await startFakePdfService();
  await stops.add(() => pdf.stop());
  const app = startApi(harness.url('app'), ports.api, {
    NODE_OPTIONS: END_WITH_PARENT,
    // Its stdin: api-process.ts gives it a pipe.
    SHIFA_END_WITH: '0',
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
  await stops.add(async () => {
    app.child.kill('SIGTERM');
    await Promise.race([app.exited, new Promise((resolve) => setTimeout(resolve, 5000))]);
    app.child.kill('SIGKILL');
  });
  try {
    // A busy computer gets a second wait; an API that has ended fails at once.
    await waitReady(ports.api, app).catch(() => waitReady(ports.api, app));
  } catch (err) {
    // The API's log names no secret (the boot check proves it); it explains the failure.
    process.stderr.write(app.output());
    throw err;
  }
  say('API ready');

  // Read by @shifa/web-shell/vite when it builds the proxy rules.
  process.env['SHIFA_API_URL'] = api;
  process.env['SHIFA_REALTIME_URL'] = realtime.apiUrl;
  const clinicServer = await startWebApp('clinic-web', ports.clinic, apps);
  await stops.add(() => clinicServer.close());
  const adminServer = await startWebApp('admin-web', ports.admin, apps);
  await stops.add(() => adminServer.close());
  await stops.add(
    apps === 'dev'
      ? await startSiteDev(ports.site, api, END_WITH_PARENT)
      : await startSite(ports.site, api),
  );
  // Outside CI each Vite server ends this process when stdin does, before the stops: the API and
  // the containers then stayed after every run. The caller alone decides when it ends.
  process.stdin.removeAllListeners('end');
  say('apps ready');

  return {
    run: { clinic, admin, api, site, database: harness.url('superuser'), whatsapp: whatsapp.url },
    seed: {
      auth: harness.url('auth'),
      platform: harness.url('platform'),
      clinicWebUrl: clinic,
    },
    apiEnded: app.exited.then(() => app.output().slice(-2000)),
    releaseSlot: release,
  };
}
