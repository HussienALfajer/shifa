// Validates params, query and body against the handler's contract before the handler runs, and
// hands the handler the parsed (coerced, stripped) values. Runs after the access guard, so
// callers without access never learn the shape of a request.
// Not Nest's StandardSchemaValidationPipe: that validates one parameter at a time with a schema
// per decorator and answers with Zod's messages; here one contract per route, all issues at once,
// and the answer carries field paths and issue codes only (never a submitted value).
import {
  BadRequestException,
  type CallHandler,
  type ExecutionContext,
  Inject,
  Injectable,
  type NestInterceptor,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  type Contract,
  type ErrorBody,
  type ValidationIssue,
  ValidationIssueCode,
  ValidationIssueReason,
} from '@shifa/contracts';
import type { FastifyRequest } from 'fastify';
import type { Observable } from 'rxjs';
import type { z } from 'zod';
import { CONTRACT_METADATA } from './decorator.ts';
import { declaredPath } from './schema-walk.ts';

/**
 * Figures an answer may carry beside its code (A-06-03): the previous rate with `old_pound`, the
 * change and the limit with `large_change`, the maximum with `override_out_of_bound`. Rates and
 * percentages only, never a submitted value of any other kind; and the service holding a name or
 * code with `name_taken`, `code_taken` (A-06-04a: its id and the code the clinic gave it). With
 * `stale_visit` (A-07-02) the sections of the member's own visit, to the member who may read it.
 */
export type ErrorFigures = Pick<
  ErrorBody,
  | 'previous'
  | 'changePct'
  | 'confirmPct'
  | 'maxPct'
  | 'serviceId'
  | 'serviceCode'
  | 'limitPct'
  | 'lockReason'
  | 'paid'
  | 'invoice'
  | 'sessionId'
  | 'drug'
  | 'printSettings'
  | 'changedFields'
  | 'sessionIds'
  | 'invoiceId'
  | 'state'
  | 'rates'
  | 'currency'
  | 'cap'
  | 'difference'
  | 'conflicts'
  | 'consentNumber'
  | 'consentOffers'
  | 'savedSections'
  | 'fields'
  | 'visitIds'
  | 'maxBytes'
  | 'offset'
  | 'dailyLimit'
  | 'prescription'
  | 'documentId'
  | 'lineIds'
  | 'lineAllergies'
  | 'drafts'
  | 'reportDraft'
  | 'pageChecks'
  | 'decided'
  | 'missing'
  | 'limit'
  | 'rows'
  | 'month'
  | 'statement'
  | 'holds'
  | 'payoutPreview'
  | 'voice'
  | 'nextAllowedAt'
  | 'taken'
  | 'replyHandled'
  | 'held'
  | 'recordIds'
  | 'itemIds'
  | 'plans'
  | 'planCopy'
  | 'answerHandled'
  | 'reviewEnded'
  | 'serviceIds'
  | 'readyKey'
>;

/** A request that does not match its contract; the filter answers 400 `validation_failed`. */
export class RequestValidationError extends BadRequestException {
  constructor(
    readonly issues: readonly ValidationIssue[],
    readonly figures?: ErrorFigures,
  ) {
    super('request validation failed');
  }
}

const PARTS = ['params', 'query', 'body'] as const;

function issueCode(code: string): ValidationIssue['code'] {
  const parsed = ValidationIssueCode.safeParse(code);
  return parsed.success ? parsed.data : 'custom';
}

/**
 * Path and code of each issue. Zod's messages are dropped because some quote the input, and
 * path segments the schema does not declare (record or catchall keys) become `*`.
 */
function toIssues(part: string, schema: z.ZodType, error: z.ZodError): ValidationIssue[] {
  return error.issues.map((issue) => {
    const reason = reasonOf(issue);
    return {
      path: [part, ...declaredPath(schema, issue.path)].join('.'),
      code: issueCode(issue.code),
      ...(reason ? { reason } : {}),
    };
  });
}

/** A catalogued rule key a schema's refinement names in its `params` (A-04-02: `time_zone`). */
function reasonOf(issue: z.core.$ZodIssue): ValidationIssueReason | undefined {
  if (issue.code !== 'custom') return undefined;
  const parsed = ValidationIssueReason.safeParse(
    (issue.params as { reason?: unknown } | undefined)?.reason,
  );
  return parsed.success ? parsed.data : undefined;
}

/** A `binary` body: some bytes, not above the contract's limit (Fastify's parser gives a Buffer). */
function binaryIssues(body: unknown, maxBytes: number): ValidationIssue[] {
  if (!Buffer.isBuffer(body)) return [{ path: 'body', code: 'invalid_type' }];
  if (body.length === 0) return [{ path: 'body', code: 'too_small' }];
  return body.length > maxBytes ? [{ path: 'body', code: 'too_big' }] : [];
}

@Injectable()
export class ContractValidationInterceptor implements NestInterceptor {
  constructor(@Inject(Reflector) private readonly reflector: Reflector) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const contract = this.reflector.get<Contract | undefined>(
      CONTRACT_METADATA,
      context.getHandler(),
    );
    const request = contract?.request;
    if (!request) return next.handle();
    const req = context.switchToHttp().getRequest<FastifyRequest>();
    const issues: ValidationIssue[] = [];
    for (const part of PARTS) {
      const schema = (part === 'body' ? request.reads : undefined) ?? request[part];
      if (!schema) continue;
      const result = schema.safeParse(req[part]);
      if (result.success) req[part] = result.data;
      else issues.push(...toIssues(part, schema, result.error));
    }
    if (request.binary) issues.push(...binaryIssues(req.body, request.binary.maxBytes));
    if (issues.length > 0) {
      req.log.info({ route: req.routeOptions.url, issues }, 'request validation failed');
      throw new RequestValidationError(issues);
    }
    return next.handle();
  }
}
