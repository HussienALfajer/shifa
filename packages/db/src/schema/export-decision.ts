// What a clinic's full export takes of each table (ADR-0062, spec A-12 criteria 34–36; A-12-04).
// Every entry of the classification carries one of these: the type makes it required, and
// test/architecture/export-decisions.test.ts refuses a column that is `bytea`, or named as a hash,
// token, key, secret or command id, until its entry says what becomes of it. The archive, its
// dictionary and its manifest are built from these decisions and the Drizzle schema alone.

export type ExportDecision =
  | {
      readonly exported: true;
      /** Clinical content: taken only for an owner who holds `clinical.notes.view`. */
      readonly clinical?: true;
      /** Columns left out, each with why. `tenant_id` is always left out: one clinic, one archive. */
      readonly omit?: Readonly<Record<string, string>>;
      /** Columns whose name looks like a secret's and that are none: each with what it is. */
      readonly plain?: Readonly<Record<string, string>>;
      /** Only the rows this SQL condition holds for, with why; they are read as shifa_app. */
      readonly rows?: { readonly where: string; readonly reason: string };
    }
  | { readonly exported: false; readonly reason: string };

type Options = Omit<Extract<ExportDecision, { exported: true }>, 'exported' | 'clinical'>;

export const exported = (options: Options = {}): ExportDecision => ({ exported: true, ...options });
export const clinical = (options: Options = {}): ExportDecision => ({
  exported: true,
  clinical: true,
  ...options,
});
export const notExported = (reason: string): ExportDecision => ({ exported: false, reason });

/** Why a column stays behind. */
export const COMMAND = 'idempotency: tells a repeated request from a new one';
export const DEVICE = 'device plumbing: a reception device, not a person or a thing of the clinic';
export const FOLDED = 'made from the name beside it, to find it';
/** Why a table stays behind. */
export const COMMANDS = notExported(
  'idempotency: the ids of requests already done; what they did is in the tables they wrote',
);
export const DEVICES = notExported('device and offline plumbing');
export const COUNTER = notExported(
  'the next number to give; the numbers given are in their tables',
);
export const PLATFORM = notExported('the platform’s own data, the same for every clinic');
export const PERSON = notExported('a person’s own data, outside this clinic');
export const SUBSCRIPTION = notExported('the platform’s terms with the clinic, on its plan page');
export const SECRETS = notExported('sign-in and security plumbing');
