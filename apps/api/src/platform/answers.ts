// The headers of every answer, set as it leaves.
import { Readable } from 'node:stream';
import { voiceClipAudio } from '@shifa/contracts';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { REQUEST_ID_HEADER } from './logging.ts';

/** Whether the client holds what `reply` names with its ETag (weak comparison, RFC 9110 §13.1.2). */
function isHeld(request: FastifyRequest, reply: FastifyReply): boolean {
  const etag = reply.getHeader('etag');
  const held = request.headers['if-none-match'];
  if (request.method !== 'GET' || reply.statusCode !== 200) return false;
  if (typeof etag !== 'string' || held === undefined) return false;
  return held.split(',').some((one) => one.trim().replace(/^W\//, '') === etag);
}

export function registerAnswerHook(fastify: FastifyInstance): void {
  fastify.addHook('onSend', async (request, reply, payload) => {
    void reply.header(REQUEST_ID_HEADER, request.id);
    // No answer is cached by a browser or proxy: some carry setup links, TOTP keys, recovery
    // codes or session details (A-01-03 security review L7). The one exception (A-10-02): the
    // product's own voice clips, named by their hash, are kept for good.
    const kept = reply.statusCode === 200 && request.routeOptions.url === voiceClipAudio.path;
    void reply.header('cache-control', kept ? 'public, max-age=31536000, immutable' : 'no-store');
    // A-05-07: the public QR page's answers, errors too, are kept out of search engines and send
    // no Referer onwards (the path holds a ticket's token).
    if (request.url.startsWith('/public/')) {
      void reply.header('x-robots-tag', 'noindex, nofollow');
      void reply.header('referrer-policy', 'no-referrer');
    }
    if (!isHeld(request, reply)) {
      // A handler that names a range answers a part of the whole (A-12-04).
      if (reply.statusCode === 200 && reply.hasHeader('content-range')) void reply.code(206);
      return payload;
    }
    void reply
      .code(304)
      .removeHeader('content-type')
      .removeHeader('content-length')
      .removeHeader('content-range');
    // A stream nobody will read lets go of what it holds.
    if (payload instanceof Readable) payload.destroy();
    return '';
  });
}
