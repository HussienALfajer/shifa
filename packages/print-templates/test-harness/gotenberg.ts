// The PDF service for tests, started with Testcontainers: the image and the flags of
// infra/pdf/compose.yml (a test compares both), a fresh password per run. `gateway` lets the page's
// tests offer it an address it must never call.
import { randomBytes } from 'node:crypto';
import { GenericContainer, type StartedTestContainer, Wait } from 'testcontainers';
import type { PdfServiceConfig } from '../src/node.ts';

/** Keep both equal to infra/pdf/compose.yml. */
export const GOTENBERG_IMAGE =
  'gotenberg/gotenberg:8.40.0@sha256:53073e798c8ef39ea2187e44cb67bab77894ea2509100b94c4fe3b461f7b2996';
export const GOTENBERG_COMMAND = [
  'gotenberg',
  '--chromium-allow-list=^file:///tmp/.*',
  '--chromium-deny-list=^(?!file:///tmp/).*',
  '--webhook-disable',
  '--api-disable-download-from',
  '--libreoffice-disable-routes',
  '--pdfengines-disable-routes',
  '--api-enable-basic-auth',
  '--api-timeout=30s',
  '--log-level=warn',
];

export interface TestPdfService {
  container: StartedTestContainer;
  config: PdfServiceConfig;
  stop(): Promise<void>;
}

export async function startPdfService(): Promise<TestPdfService> {
  const password = randomBytes(24).toString('hex');
  const container = await new GenericContainer(GOTENBERG_IMAGE)
    .withCommand(GOTENBERG_COMMAND)
    .withEnvironment({
      GOTENBERG_API_BASIC_AUTH_USERNAME: 'shifa',
      GOTENBERG_API_BASIC_AUTH_PASSWORD: password,
    })
    .withExposedPorts(3000)
    .withExtraHosts([{ host: 'canary.test', ipAddress: 'host-gateway' }])
    .withWaitStrategy(Wait.forHttp('/health', 3000))
    .start();
  return {
    container,
    config: {
      url: `http://${container.getHost()}:${String(container.getMappedPort(3000))}`,
      username: 'shifa',
      password,
    },
    stop: async () => {
      await container.stop();
    },
  };
}
