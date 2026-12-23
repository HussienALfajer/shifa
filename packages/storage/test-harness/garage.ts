// A single-node Garage for tests, started with Testcontainers like the database harness: the image
// of infra/storage/compose.yml (a test compares), fresh secrets per run, data in memory. Garage has
// no shell in its image, so the layout is applied through the admin API. The API gets a token that
// allows only what ADR-0054 lists, as in production.
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { GenericContainer, type StartedTestContainer, Wait } from 'testcontainers';
import type { StorageConfig } from '../src/index.ts';

/** Keep equal to infra/storage/compose.yml. */
export const GARAGE_IMAGE =
  'dxflrs/garage:v2.5.0@sha256:677e5b758e4425a325b811c425c026bf35a4bf42f7ddbaa773de3f4fd779a5a5';
export const GARAGE_CONFIG = new URL('../../../infra/storage/garage.toml', import.meta.url);
/** All the API's admin token may do. */
export const API_TOKEN_SCOPE = ['CreateBucket', 'GetBucketInfo', 'ImportKey', 'AllowBucketKey'];

export interface TestGarage {
  container: StartedTestContainer;
  /** For the API: the scoped token and one fresh root key. */
  config: StorageConfig;
  /** The admin API with the full token (tests look at what is there). */
  admin(path: string, body?: unknown): Promise<unknown>;
  stop(): Promise<void>;
}

export const testRootKey = (id = 'k1') => `${id}:${randomBytes(32).toString('base64')}`;

export async function startGarage(): Promise<TestGarage> {
  const token = randomBytes(32).toString('hex');
  const container = await new GenericContainer(GARAGE_IMAGE)
    .withCopyContentToContainer([
      { content: readFileSync(GARAGE_CONFIG, 'utf8'), target: '/etc/garage.toml' },
    ])
    .withEnvironment({
      GARAGE_RPC_SECRET: randomBytes(32).toString('hex'),
      GARAGE_ADMIN_TOKEN: token,
    })
    .withTmpFs({ '/var/lib/garage/meta': 'rw', '/var/lib/garage/data': 'rw' })
    .withExposedPorts(3900, 3903)
    // Any answer: 503 until the layout below is applied (the image has no shell to look inside).
    .withWaitStrategy(Wait.forHttp('/health', 3903).forStatusCodeMatching((code) => code > 0))
    .start();
  const at = (port: number) =>
    `http://${container.getHost()}:${String(container.getMappedPort(port))}`;
  const admin = async (path: string, body?: unknown): Promise<unknown> => {
    const res = await fetch(`${at(3903)}/v2/${path}`, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    if (!res.ok) throw new Error(`garage ${path.split('?')[0] ?? ''}: ${String(res.status)}`);
    return res.json();
  };
  const status = (await admin('GetClusterStatus')) as { nodes: { id: string }[] };
  await admin('UpdateClusterLayout', {
    roles: [{ id: status.nodes[0]?.id, zone: 'test', capacity: 1_000_000_000, tags: [] }],
  });
  await admin('ApplyClusterLayout', { version: 1 });
  const { secretToken } = (await admin('CreateAdminToken', {
    name: 'shifa-api',
    neverExpires: true,
    scope: API_TOKEN_SCOPE,
  })) as { secretToken: string };
  return {
    container,
    config: {
      s3Url: at(3900),
      adminUrl: at(3903),
      adminToken: secretToken,
      rootKeys: testRootKey(),
    },
    admin,
    stop: async () => {
      await container.stop();
    },
  };
}
