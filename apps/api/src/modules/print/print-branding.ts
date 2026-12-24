// What A-06's invoice and receipts print above their lines (spec A-08 criterion 32; slice A-08-04):
// the printed name, and the logo when it can be read in time. Taking money never waits for a picture.
import { Inject, Injectable, Logger } from '@nestjs/common';
import type { ReceiptBranding } from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import type { RequestScope } from '../../access/index.ts';
import { describeError } from '../../platform/errors.ts';
import { StoredFiles } from '../files/index.ts';
import { brandingRow } from './settings-store.ts';

/** The longest a receipt waits for its logo; the read goes on and is ready for the next one. */
const LOGO_WAIT_MS = 2_000;

@Injectable()
export class PrintBranding {
  readonly #log = new Logger('Print');

  constructor(@Inject(StoredFiles) private readonly files: StoredFiles) {}

  /** The names, in the caller's transaction; `withLogo` follows it. */
  async names(tx: Tx, clinicName: string): Promise<{ printedName: string; logoId: string | null }> {
    const saved = await brandingRow(tx);
    return { printedName: saved?.printedName ?? clinicName, logoId: saved?.logoFileId ?? null };
  }

  async withLogo(
    scope: RequestScope,
    { printedName, logoId }: { printedName: string; logoId: string | null },
  ): Promise<ReceiptBranding> {
    if (logoId === null) return { printedName, logo: null };
    const read = this.files
      .onPage(scope, logoId, 'logo', { clean: false })
      .catch((err: unknown) => {
        this.#log.warn({ err: describeError(err), fileId: logoId }, 'no logo for a receipt');
        return null;
      });
    let timer: NodeJS.Timeout | undefined;
    const late = new Promise<null>((resolve) => {
      timer = setTimeout(() => {
        resolve(null);
      }, LOGO_WAIT_MS);
    });
    const logo = await Promise.race([read, late]);
    clearTimeout(timer);
    return { printedName, logo };
  }
}
