// The envelope of an error that has only its HTTP status: code and fixed message per status.
import type { ErrorCode, ErrorEnvelope } from './errors.ts';

/** Code and fixed message per HTTP status. Unlisted 4xx → 400's entry, unlisted 5xx → 500's. */
export const STATUS_ERRORS: Readonly<Record<number, { code: ErrorCode; message: string }>> = {
  400: { code: 'bad_request', message: 'Bad request' },
  401: { code: 'unauthorized', message: 'Unauthorized' },
  403: { code: 'forbidden', message: 'Forbidden' },
  404: { code: 'not_found', message: 'Not found' },
  405: { code: 'method_not_allowed', message: 'Method not allowed' },
  406: { code: 'not_acceptable', message: 'Not acceptable' },
  408: { code: 'request_timeout', message: 'Request timeout' },
  409: { code: 'conflict', message: 'Conflict' },
  410: { code: 'gone', message: 'Gone' },
  413: { code: 'payload_too_large', message: 'Payload too large' },
  414: { code: 'uri_too_long', message: 'URI too long' },
  415: { code: 'unsupported_media_type', message: 'Unsupported media type' },
  423: { code: 'with_patient', message: 'The device is with the patient' },
  422: { code: 'unprocessable_entity', message: 'Unprocessable entity' },
  429: { code: 'too_many_requests', message: 'Too many requests' },
  500: { code: 'internal_error', message: 'Internal server error' },
  503: { code: 'service_unavailable', message: 'Service unavailable' },
};

/** The envelope for `status`, falling back to 400's or 500's entry. */
export function envelopeFor(status: number): ErrorEnvelope {
  const fallback = status < 500 ? 400 : 500;
  const entry = STATUS_ERRORS[status] ?? STATUS_ERRORS[fallback] ?? STATUS_ERRORS[500];
  return {
    error: { code: entry?.code ?? 'internal_error', message: entry?.message ?? 'Internal error' },
  };
}
