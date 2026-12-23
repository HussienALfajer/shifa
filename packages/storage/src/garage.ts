// Garage as the API reaches it (ADR-0035, ADR-0054): the admin API v2 to make a clinic's bucket and
// import its key, and a bucket client that signs with that key (path style, region `garage`).
// Errors name the step and the status only: never a URL, a key or an answer's text.
import { AwsClient } from 'aws4fetch';
import type { BucketCredentials } from './key-ring.ts';

const REGION = 'garage';
const TIMEOUT_MS = 15_000;

/** Garage is away, too slow or refused: the same request may pass later. */
export class StorageUnavailableError extends Error {
  override name = 'StorageUnavailableError';
}

/** The object is not there. */
export class ObjectMissingError extends Error {
  override name = 'ObjectMissingError';
}

async function send(what: string, request: () => Promise<Response>): Promise<Response> {
  try {
    return await request();
  } catch {
    // The cause can name the host: the step is enough.
    throw new StorageUnavailableError(`${what}: storage unreachable`);
  }
}

const refused = (what: string, res: Response) =>
  new StorageUnavailableError(`${what}: storage answered ${String(res.status)}`);

export class GarageAdmin {
  readonly #url: string;
  readonly #token: string;

  constructor({ url, token }: { url: string; token: string }) {
    this.#url = url.replace(/\/+$/, '');
    this.#token = token;
  }

  async #call(method: 'GET' | 'POST', path: string, body?: unknown): Promise<Response> {
    const what = path.split('?')[0] ?? path;
    return send(what, () =>
      fetch(`${this.#url}/v2/${path}`, {
        method,
        headers: {
          authorization: `Bearer ${this.#token}`,
          ...(body === undefined ? {} : { 'content-type': 'application/json' }),
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      }),
    );
  }

  /**
   * The bucket `name` with `credentials` allowed to read and write it, and nothing more (not its
   * owner, no other bucket). Every step may be repeated, also by two processes at once.
   */
  async ensureBucket(name: string, credentials: BucketCredentials): Promise<void> {
    const made = await this.#call('POST', 'CreateBucket', { globalAlias: name });
    // 409: it exists already.
    if (!made.ok && made.status !== 409) throw refused('CreateBucket', made);
    const imported = await this.#call('POST', 'ImportKey', { ...credentials, name });
    if (!imported.ok && imported.status !== 409) throw refused('ImportKey', imported);
    const info = await this.#call('GET', `GetBucketInfo?globalAlias=${encodeURIComponent(name)}`);
    if (!info.ok) throw refused('GetBucketInfo', info);
    const { id } = (await info.json()) as { id: string };
    const allowed = await this.#call('POST', 'AllowBucketKey', {
      bucketId: id,
      accessKeyId: credentials.accessKeyId,
      permissions: { read: true, write: true, owner: false },
    });
    if (!allowed.ok) throw refused('AllowBucketKey', allowed);
  }
}

export class Bucket {
  readonly #base: string;
  readonly #client: AwsClient;

  constructor(url: string, name: string, credentials: BucketCredentials) {
    this.#base = `${url.replace(/\/+$/, '')}/${name}`;
    this.#client = new AwsClient({ ...credentials, service: 's3', region: REGION, retries: 2 });
  }

  #fetch(
    what: string,
    key: string,
    init: RequestInit,
    signal = AbortSignal.timeout(TIMEOUT_MS),
  ): Promise<Response> {
    return send(what, () =>
      this.#client.fetch(`${this.#base}/${key}`, {
        ...init,
        signal,
      }),
    );
  }

  async put(key: string, bytes: Uint8Array<ArrayBuffer>): Promise<void> {
    const res = await this.#fetch('put', key, {
      method: 'PUT',
      body: bytes,
      headers: { 'content-type': 'application/octet-stream' },
    });
    await res.body?.cancel();
    if (!res.ok) throw refused('put', res);
  }

  async get(key: string): Promise<Buffer> {
    return readAll(await found(await this.#fetch('get', key, { method: 'GET' })));
  }

  /** The object as it arrives, for as long as its reader takes; `signal` ends it. */
  async *stream(key: string, signal: AbortSignal): AsyncGenerator<Uint8Array> {
    const late = new AbortController();
    const timer = setTimeout(() => {
      late.abort();
    }, TIMEOUT_MS);
    let body: ReadableStream<Uint8Array> | null;
    try {
      const both = AbortSignal.any([signal, late.signal]);
      ({ body } = await found(await this.#fetch('get', key, { method: 'GET' }, both)));
    } finally {
      clearTimeout(timer);
    }
    try {
      for await (const bytes of body ?? []) yield bytes;
    } catch {
      throw cutOff();
    }
  }

  /** Deleting what is not there is fine. */
  async delete(key: string): Promise<void> {
    const res = await this.#fetch('delete', key, { method: 'DELETE' });
    await res.body?.cancel();
    if (!res.ok && res.status !== 404) throw refused('delete', res);
  }
}

const cutOff = () => new StorageUnavailableError('get: storage cut the answer off');

async function found(res: Response): Promise<Response> {
  if (res.ok) return res;
  await res.body?.cancel();
  if (res.status === 404) throw new ObjectMissingError('a stored object is missing');
  throw refused('get', res);
}

async function readAll(res: Response): Promise<Buffer> {
  try {
    return Buffer.from(await res.arrayBuffer());
  } catch {
    throw cutOff();
  }
}
