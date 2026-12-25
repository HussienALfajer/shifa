// One exception filter for the whole API: a minimal error envelope for clients and sanitised
// error records for the log. PostgreSQL messages and `detail` can echo values (patient data),
// so a database error is logged as SQLSTATE, constraint, table and column only.
import { type ArgumentsHost, Catch, type ExceptionFilter, HttpException } from '@nestjs/common';
import {
  type AccessReason,
  type AppointmentStatus,
  CODE_MESSAGES,
  type DuplicateCandidate,
  type ErrorCode,
  type ErrorEnvelope,
  envelopeFor,
  type LimitReached,
  type PlaceKind,
  type QueueCall,
  type QueueCard,
  type SessionEndReason,
  type ShiftOverlap,
  type StaleChange,
  type SupportEnded,
  VALIDATION_FAILED_MESSAGE,
} from '@shifa/contracts';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { reportError } from '../telemetry/errors.ts';
import { type ErrorFigures, RequestValidationError } from './contract/validation.ts';
import { type Logger, routeTemplate } from './logging.ts';

// The envelope, the code catalogue and the fixed messages live in @shifa/contracts.
export { type ErrorEnvelope, envelopeFor };

export type OnlineRefusal = Partial<
  Pick<
    ErrorEnvelope['error'],
    'nearest' | 'bookingLimit' | 'clinicPhone' | 'requestHandled' | 'opensAt'
  >
>;

/**
 * An answer with its own code from the catalogue (and, for locks, when it ends). The message is
 * the code's fixed text: nothing from the request ever reaches it.
 */
export class ApiError extends HttpException {
  constructor(
    status: number,
    readonly code: ErrorCode,
    readonly until?: Date,
    /** Why the session ended: only with `session_expired` (A-01a criterion 9). */
    readonly reason?: SessionEndReason,
    /** The limit that refused an add: only with `limit_reached` (A-02 criterion 4). */
    readonly limitReached?: LimitReached,
    /** How a support grant ended: only with `session_expired`, `support_ended` (A-02-05). */
    readonly supportEnded?: SupportEnded,
    /** A Set-Cookie line sent with the answer (A-02-05: the support cookie cleared). */
    readonly setCookie?: string,
    /** Which place was archived: only with `place_archived` on a branch save (A-02-06). */
    readonly place?: PlaceKind,
    /** Who saved since the form was filled, and when: only with `stale` (A-03-02). */
    readonly stale?: StaleChange,
    /** The charts not acknowledged: only with `possible_duplicate` (A-03-04). */
    readonly candidates?: readonly DuplicateCandidate[],
    /** The field keys the member may not edit: only with `field_not_editable` (A-03-06). */
    readonly fieldKeys?: readonly string[],
    /** The name that holds a folded duplicate: only with `name_taken` (A-04-02). */
    readonly existingName?: string,
    /** The other branch's shift: only with `shift_overlap` (A-04-03). */
    readonly shiftOverlap?: ShiftOverlap,
    /** The appointment's status now: only with `invalid_transition` (A-05-02). */
    readonly appointmentStatus?: AppointmentStatus,
    /** The occurrence's card now: only with `stale` on a queue write (A-05-03). */
    readonly card?: QueueCard,
    /** The call another device made first: only with `already_called` (A-05-04). */
    readonly call?: QueueCall,
  ) {
    super(CODE_MESSAGES[code] ?? code, status);
  }

  /** Seconds the client should wait: sent as `Retry-After` (A-05-07; set by `rateLimited`). */
  retryAfterSeconds?: number;

  /** 429 `rate_limited` with `Retry-After: seconds` (the public QR read, A-05-07). */
  static rateLimited(seconds: number): ApiError {
    const error = new ApiError(429, 'rate_limited');
    error.retryAfterSeconds = Math.max(1, Math.ceil(seconds));
    return error;
  }

  /** 409 `already_called` with the card and the call made first (spec A-05 criterion 9, G5). */
  static alreadyCalled(card: QueueCard, call: QueueCall): ApiError {
    const none = undefined;
    return new ApiError(
      409,
      'already_called',
      none,
      none,
      none,
      none,
      none,
      none,
      none,
      none,
      none,
      none,
      none,
      none,
      card,
      call,
    );
  }

  /** 409 `stale` with the occurrence's card now (spec A-05 screen contract, stale writes). */
  static staleCard(card: QueueCard): ApiError {
    const none = undefined;
    return new ApiError(
      409,
      'stale',
      none,
      none,
      none,
      none,
      none,
      none,
      none,
      none,
      none,
      none,
      none,
      none,
      card,
    );
  }

  /** 409 `invalid_transition` with the appointment's status now (spec A-05 criterion 2). */
  static invalidTransition(appointmentStatus: AppointmentStatus): ApiError {
    const none = undefined;
    return new ApiError(
      409,
      'invalid_transition',
      none,
      none,
      none,
      none,
      none,
      none,
      none,
      none,
      none,
      none,
      none,
      appointmentStatus,
    );
  }

  /** 409 `name_taken` with the active record's name, as the clinic typed it (A-04-02). */
  static nameTaken(existingName: string): ApiError {
    const none = undefined;
    return new ApiError(
      409,
      'name_taken',
      none,
      none,
      none,
      none,
      none,
      none,
      none,
      none,
      none,
      existingName,
    );
  }

  /** 409 `shift_overlap` with the doctor's shift in another branch (A-04 criteria 4, 28). */
  static shiftOverlap(detail: ShiftOverlap): ApiError {
    const none = undefined;
    return new ApiError(
      409,
      'shift_overlap',
      none,
      none,
      none,
      none,
      none,
      none,
      none,
      none,
      none,
      none,
      detail,
    );
  }

  /** 403 `field_not_editable` with the keys (`cf_…`) the member's roles may not edit (A-03-06). */
  static fieldNotEditable(keys: readonly string[]): ApiError {
    const none = undefined;
    return new ApiError(403, 'field_not_editable', none, none, none, none, none, none, none, none, [
      ...keys,
    ]);
  }

  /** 409 `stale`: someone saved the record since `expectedUpdatedAt` (A-03 criterion 28). */
  static stale(change: StaleChange): ApiError {
    const none = undefined;
    return new ApiError(409, 'stale', none, none, none, none, none, none, change);
  }

  /** Rate figures, e.g. with `large_change` (A-06-03; `ErrorFigures`). */
  figures?: ErrorFigures;
  /** Wrong codes the screen may still take: only with `code_invalid` (A-05-06). */
  attemptsLeft?: number;

  /** 400 `code_invalid` with the attempts the screen has left (A-05-06, G19). */
  static codeInvalid(attemptsLeft: number): ApiError {
    const error = new ApiError(400, 'code_invalid');
    error.attemptsLeft = attemptsLeft;
    return error;
  }

  /** Why it is refused, where a screen explains it: only with `forbidden` (A-07-05). */
  accessReason?: AccessReason;

  /** 403 `forbidden` to an owner who has not switched clinical reading on (A-07 criterion 47). */
  static clinicalToggleOff(): ApiError {
    const error = new ApiError(403, 'forbidden');
    error.accessReason = 'clinical_toggle_off';
    return error;
  }

  /** 403 `forbidden` to who attached a file, once they may no longer hide it (A-07 criterion 54). */
  static hideWindowPassed(): ApiError {
    const error = new ApiError(403, 'forbidden');
    error.accessReason = 'hide_window_passed';
    return error;
  }

  /** The clinic's first financial posting: only with `base_locked` (A-06-02). */
  firstPostingAt?: Date;

  /** 409 `base_locked`: the base currency is fixed since the first posting (spec A-06 c. 3). */
  static baseLocked(firstPostingAt: Date): ApiError {
    const error = new ApiError(409, 'base_locked');
    error.firstPostingAt = firstPostingAt;
    return error;
  }

  /** What an online booking's refusal carries (A-11a-04; see ErrorEnvelope). */
  online?: OnlineRefusal;

  /** 409 `slot_taken`, `queue_full`, `limit_reached`, `call_clinic` or `request_handled`. */
  static online(
    code:
      | 'slot_taken'
      | 'queue_full'
      | 'limit_reached'
      | 'call_clinic'
      | 'request_handled'
      // A-11b-04: with whom to call, and when self check-in opens
      | 'reception_needed'
      | 'too_early',
    fields: OnlineRefusal,
  ): ApiError {
    const error = new ApiError(409, code);
    error.online = fields;
    return error;
  }

  /** 409 `year_wrong` with the tries left (A-11a criterion 52). */
  static yearWrong(attemptsLeft: number): ApiError {
    const error = new ApiError(409, 'year_wrong');
    error.attemptsLeft = attemptsLeft;
    return error;
  }

  /** 409 `no_match` with the tries left; it never says what differed (A-11b criteria 9, 74). */
  static noMatch(attemptsLeft: number): ApiError {
    const error = new ApiError(409, 'no_match');
    error.attemptsLeft = attemptsLeft;
    return error;
  }

  /** 409 `possible_duplicate` with the candidates (A-03 criterion 7); nothing was saved. */
  static possibleDuplicate(candidates: readonly DuplicateCandidate[]): ApiError {
    const n = undefined;
    return new ApiError(409, 'possible_duplicate', n, n, n, n, n, n, n, candidates);
  }
}

/** 301 to `location` (a public page whose address changed; A-11a-02), without a body. */
export class MovedPermanently extends HttpException {
  constructor(readonly location: string) {
    super('Moved Permanently', 301);
  }
}

/** The answer for `exception`: its status's envelope, with field details for validation. */
function bodyFor(exception: unknown, status: number): ErrorEnvelope {
  if (exception instanceof ApiError) {
    return {
      error: {
        code: exception.code,
        message: CODE_MESSAGES[exception.code] ?? envelopeFor(status).error.message,
        ...(exception.until ? { until: exception.until.toISOString() } : {}),
        ...(exception.reason ? { reason: exception.reason } : {}),
        ...(exception.limitReached ? { limitReached: { ...exception.limitReached } } : {}),
        ...(exception.supportEnded ? { supportEnded: { ...exception.supportEnded } } : {}),
        ...(exception.place ? { place: exception.place } : {}),
        ...(exception.stale ? { stale: { ...exception.stale } } : {}),
        ...(exception.candidates
          ? { candidates: exception.candidates.map((c) => ({ ...c })) }
          : {}),
        ...(exception.fieldKeys ? { fieldKeys: [...exception.fieldKeys] } : {}),
        ...(exception.existingName === undefined ? {} : { existingName: exception.existingName }),
        ...(exception.shiftOverlap ? { shiftOverlap: { ...exception.shiftOverlap } } : {}),
        ...(exception.appointmentStatus ? { status: exception.appointmentStatus } : {}),
        ...(exception.card ? { card: exception.card } : {}),
        ...(exception.call ? { call: exception.call } : {}),
        ...(exception.attemptsLeft === undefined ? {} : { attemptsLeft: exception.attemptsLeft }),
        ...(exception.accessReason ? { accessReason: exception.accessReason } : {}),
        ...(exception.firstPostingAt
          ? { firstPostingAt: exception.firstPostingAt.toISOString() }
          : {}),
        ...exception.figures,
        ...exception.online,
      },
    };
  }
  if (exception instanceof RequestValidationError) {
    return {
      error: {
        code: 'validation_failed',
        message: VALIDATION_FAILED_MESSAGE,
        details: [...exception.issues],
        ...exception.figures,
      },
    };
  }
  return envelopeFor(status);
}

const SQLSTATE = /^[0-9A-Z]{5}$/;

interface DatabaseErrorFields {
  code: string;
  constraint?: unknown;
  table?: unknown;
  column?: unknown;
}

/** pg's DatabaseError (possibly wrapped, e.g. as a DrizzleQueryError cause). */
function findDatabaseError(err: unknown, depth = 0): DatabaseErrorFields | undefined {
  if (depth > 5 || typeof err !== 'object' || err === null) return undefined;
  const candidate = err as Partial<DatabaseErrorFields> & { severity?: unknown; cause?: unknown };
  if (
    typeof candidate.code === 'string' &&
    SQLSTATE.test(candidate.code) &&
    candidate.severity !== undefined
  ) {
    return candidate as DatabaseErrorFields;
  }
  return findDatabaseError(candidate.cause, depth + 1);
}

const identifier = (value: unknown) => (typeof value === 'string' ? value : undefined);

/**
 * What may be logged about an error. Database errors keep identifiers only (never `message`,
 * `detail`, `where` or `hint`); other errors keep their type, message and stack.
 */
export function describeError(err: unknown): Record<string, unknown> {
  const db = findDatabaseError(err);
  if (db) {
    return Object.fromEntries(
      Object.entries({
        type: 'DatabaseError',
        sqlstate: db.code,
        constraint: identifier(db.constraint),
        table: identifier(db.table),
        column: identifier(db.column),
      }).filter(([, value]) => value !== undefined),
    );
  }
  if (err instanceof Error) return { type: err.name, message: err.message, stack: err.stack };
  return { type: typeof err };
}

/**
 * SQLSTATE classes a retry may clear: connection, rollback (serialization, deadlock), resources,
 * a lock not had in time (55P03), operator intervention, system; not 57014, a statement timeout
 * the same work meets again.
 */
const TRANSIENT_SQLSTATE = /^(08|40|53|55P03|57(?!014)|58)/;
const STATEMENT_TIMEOUT = '57014';
/** Node's socket and name errors (the database's host gone, or a lost connection to it). */
const TRANSIENT_SYSCALL = new Set([
  'ECONNRESET',
  'ECONNREFUSED',
  'ETIMEDOUT',
  'EPIPE',
  'EHOSTUNREACH',
  'ENETUNREACH',
  'ENOTFOUND',
  'EAI_AGAIN',
]);

/**
 * Whether an error may pass if the same work is tried again (a serialization failure, a deadlock,
 * a lost connection), as opposed to one that would fail again on the same input.
 */
export function isTransientError(err: unknown, depth = 0): boolean {
  const db = findDatabaseError(err);
  if (db) return TRANSIENT_SQLSTATE.test(db.code);
  if (depth > 5 || typeof err !== 'object' || err === null) return false;
  const { name, code, cause } = err as { name?: unknown; code?: unknown; cause?: unknown };
  // By name: the logger loads this file before the telemetry starts, and importing @shifa/db here
  // would load `pg` before its instrumentation, leaving every query untraced (boot-check).
  // `StorageUnavailableError` (@shifa/storage) is Garage away or refusing (A-07-08).
  if (name === 'DatabaseUnavailableError' || name === 'StorageUnavailableError') return true;
  if (typeof code === 'string' && TRANSIENT_SYSCALL.has(code)) return true;
  return isTransientError(cause, depth + 1);
}

/**
 * Whether the request failed because the database is away, busy or too slow, not because of the
 * request: answered 503, so a reception device turns offline and keeps the change (OD-242).
 */
export const isUnavailable = (err: unknown): boolean =>
  isTransientError(err) || findDatabaseError(err)?.code === STATEMENT_TIMEOUT;

/** The error class and SQLSTATE: all that the error tracker is told about an error. */
export function errorClass(err: unknown): { type: string; code?: string } {
  const { type, sqlstate } = describeError(err);
  const name = typeof type === 'string' ? type : 'Error';
  return typeof sqlstate === 'string' ? { type: name, code: sqlstate } : { type: name };
}

/**
 * HTTP status of an exception: Nest's HttpException, a Fastify 4xx error, 503 when the database is
 * unavailable, otherwise 500.
 */
function statusOf(exception: unknown): number {
  if (exception instanceof HttpException) return exception.getStatus();
  const status = (exception as { statusCode?: unknown } | null)?.statusCode;
  if (typeof status === 'number' && status >= 400 && status < 500) return status;
  return isUnavailable(exception) ? 503 : 500;
}

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  constructor(private readonly logger: Logger) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const reply = http.getResponse<FastifyReply>();
    const request = http.getRequest<FastifyRequest | undefined>();
    const status = statusOf(exception);
    const log = request?.log ?? this.logger;
    // 5xx only: a 4xx is the client's mistake, never reported to the error tracker.
    const report = (err: unknown) => {
      reportError(err, {
        ...(request ? { route: routeTemplate(request), requestId: request.id } : {}),
        status,
        ...errorClass(err),
      });
    };
    if (!(exception instanceof HttpException)) {
      if (status >= 500) {
        log.error({ err: describeError(exception) }, 'request failed');
        report(exception);
      }
    } else if (status >= 500 && exception.cause !== undefined) {
      // e.g. readiness 503: the cause is for operators, never for the client.
      log.warn({ err: describeError(exception.cause) }, 'request failed');
      report(exception.cause);
    } else if (status >= 500 && status !== 503) {
      // A bare 503 is meant (a kill switch, no Centrifugo) or its cause is already logged (the
      // session lookup): polled by every screen, it would bury the tracker.
      report(exception);
    }
    if (reply.sent) return;
    if (exception instanceof MovedPermanently) {
      void reply.status(status).header('location', exception.location).send();
      return;
    }
    if (exception instanceof ApiError && exception.setCookie) {
      void reply.header('set-cookie', exception.setCookie);
    }
    if (exception instanceof ApiError && exception.retryAfterSeconds !== undefined) {
      void reply.header('retry-after', String(exception.retryAfterSeconds));
    }
    void reply.status(status).send(bodyFor(exception, status));
  }
}
