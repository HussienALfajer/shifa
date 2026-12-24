// The map of Syria for the doctor's page (spec A-11a criterion 50; ADR-0063; slice A-11a-02): vector
// tiles read out of one PMTiles file on the server (`MAP_TILES_PATH`, docs/process/map-tiles.md), so
// no visitor's address reaches a map company. The file is opened by the first tile asked for; when
// it is missing the tiles answer 503 and the page shows the address in words alone.
import { type FileHandle, open } from 'node:fs/promises';
import {
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  type OnApplicationShutdown,
  ServiceUnavailableException,
} from '@nestjs/common';
import { PMTiles, type RangeResponse, type Source } from 'pmtiles';
import { describeError } from '../../platform/errors.ts';

export const MAP_TILES_PATH = Symbol('MAP_TILES_PATH');
/** Between two tries of a file that did not open. */
const RETRY_MS = 60_000;

class FileSource implements Source {
  constructor(private readonly file: FileHandle) {}

  getKey(): string {
    return 'map';
  }

  async getBytes(offset: number, length: number): Promise<RangeResponse> {
    const bytes = new Uint8Array(length);
    const { bytesRead } = await this.file.read(bytes, 0, length, offset);
    return { data: bytes.buffer.slice(0, bytesRead) };
  }
}

@Injectable()
export class MapTiles implements OnApplicationShutdown {
  readonly #log = new Logger('PublicPage');
  #opened: Promise<{ file: FileHandle; map: PMTiles }> | null = null;
  #failedAt = Number.NEGATIVE_INFINITY;

  constructor(@Inject(MAP_TILES_PATH) private readonly path: string | null) {}

  /** The tile's bytes as they are in the file, unpacked; 404 outside it. */
  async tile(z: number, x: number, y: number): Promise<Buffer> {
    if (x >= 2 ** z || y >= 2 ** z) throw new NotFoundException();
    const found = await this.#read(z, x, y);
    if (!found) throw new NotFoundException();
    return Buffer.from(found.data);
  }

  async #read(z: number, x: number, y: number): Promise<RangeResponse | undefined> {
    const { path } = this;
    if (!path || performance.now() - this.#failedAt < RETRY_MS) {
      throw new ServiceUnavailableException();
    }
    try {
      this.#opened ??= open(path, 'r').then((file) => ({
        file,
        map: new PMTiles(new FileSource(file)),
      }));
      const { map } = await this.#opened;
      return await map.getZxy(z, x, y);
    } catch (err) {
      this.#failedAt = performance.now();
      this.#log.warn({ err: describeError(err) }, 'map file not read');
      await this.#close();
      throw new ServiceUnavailableException();
    }
  }

  async #close(): Promise<void> {
    const opened = this.#opened;
    this.#opened = null;
    await opened?.then(({ file }) => file.close()).catch(() => undefined);
  }

  onApplicationShutdown(): Promise<void> {
    return this.#close();
  }
}
