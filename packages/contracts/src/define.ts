// A route contract: method, path, request schemas and response schemas per status. The API
// validates requests with it and generates OpenAPI from it; every schema in it must be named.
import type { z } from 'zod';
import { ErrorEnvelope } from './errors.ts';

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface ContractRequest {
  /** Path parameters, one key per `:name` in `path`. */
  params?: z.ZodType;
  /** Query string; values arrive as strings, so use `z.coerce` for numbers and booleans. */
  query?: z.ZodType;
  /** JSON body. */
  body?: z.ZodType;
  /**
   * What the server reads in place of `body` (the documented shape) when a part of it is checked
   * later, by the service: a batch whose items are refused one by one (audit PAT-02).
   */
  reads?: z.ZodType;
  /**
   * Raw bytes instead of a JSON body (A-07-08: an upload's chunk): `application/octet-stream`, at
   * most `maxBytes` and never more than the API's body limit. The handler's `@Body()` is a Buffer.
   * With `mediaType: 'application/json'` (A-09-02: a signed webhook) the JSON's own bytes, unparsed.
   */
  binary?: { readonly maxBytes: number; readonly mediaType?: 'application/json' };
}

/** Sent as `1` with a request that no person made; see `Contract.background`. */
export const BACKGROUND_HEADER = 'x-shifa-background';

/** The media type of a `binary` request body. */
export const BINARY_BODY = 'application/octet-stream';

export interface Contract {
  /** camelCase, unique across the API; becomes the client method name. */
  operationId: string;
  method: HttpMethod;
  /** Nest-style path with `:name` parameters, e.g. `/patients/:id`. */
  path: string;
  summary?: string;
  /** A public route (`@Public()`): no 401. Every other contract declares 401 (A-01-09). */
  public?: boolean;
  /**
   * A page may refresh this read by itself, marked `x-shifa-background: 1` (`BACKGROUND_HEADER`): the
   * answer is the same, and the session's last activity stays where it was (spec A-13 criterion 30).
   * On every other route the mark is ignored. A GET behind a permission only: the API's start-up
   * check refuses it elsewhere.
   */
  background?: true;
  request?: ContractRequest;
  /** The success answer is bytes of one of these media types; its schema is then `null`. */
  produces?: readonly string[];
  /** Schema per status; `null` for a response without a body (204) or of bytes (`produces`). */
  responses: Readonly<Record<number, z.ZodType | null>>;
}

/** A contract as declared: an authenticated one also answers 401 with the error envelope. */
export type Declared<C extends Contract> = C extends { public: true }
  ? C
  : Omit<C, 'responses'> & { responses: C['responses'] & { 401: typeof ErrorEnvelope } };

/**
 * Declares a contract; `const` keeps the literal types for the helpers below. A contract that is
 * not public gets 401 (`unauthorized`, `session_expired`) unless it names its own; the API's
 * start-up check refuses a route whose `@Public()` differs from `public` (A-01-09).
 */
export function defineContract<const C extends Contract>(contract: C): Declared<C> {
  if (contract.public === true) return contract as Declared<C>;
  return {
    ...contract,
    responses: { 401: ErrorEnvelope, ...contract.responses },
  } as unknown as Declared<C>;
}

type Part<C extends Contract, K extends keyof ContractRequest> =
  C['request'] extends Record<K, infer S> ? (S extends z.ZodType ? z.output<S> : never) : undefined;

/** What the handler receives from `@Param()` after validation. */
export type RequestParams<C extends Contract> = Part<C, 'params'>;
/** What the handler receives from `@Query()` after validation (coerced). */
export type RequestQuery<C extends Contract> = Part<C, 'query'>;
/** What the handler receives from `@Body()` after validation; the bytes of a `binary` one. */
export type RequestBody<C extends Contract> = C['request'] extends { binary: unknown }
  ? Uint8Array
  : C['request'] extends { reads: z.ZodType }
    ? Part<C, 'reads'>
    : Part<C, 'body'>;
/** The body the handler returns for `status`. */
export type ResponseBody<
  C extends Contract,
  S extends keyof C['responses'],
> = C['responses'][S] extends z.ZodType ? z.output<C['responses'][S]> : undefined;
