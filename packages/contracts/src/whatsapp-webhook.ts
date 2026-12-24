// What a WhatsApp gateway container tells the API (spec A-09 criterion 19; ADR-0036; slice A-09-02).
// Not for any app: only the containers on the private network call it, by the host name set for them.
// The body stays bytes until its signature is checked, so nothing unsigned is read.
import { z } from 'zod';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';

/** `platform` holds the platform's number alone; `clinics` the clinics' numbers. */
export const WhatsAppContainer = z.enum(['platform', 'clinics']).meta({ id: 'WhatsAppContainer' });
export type WhatsAppContainer = z.infer<typeof WhatsAppContainer>;

export const WhatsAppWebhookParams = z
  .object({ container: z.string() })
  .meta({ id: 'WhatsAppWebhookParams' });

export const whatsappWebhook = defineContract({
  operationId: 'whatsappWebhook',
  method: 'POST',
  path: '/webhooks/whatsapp/:container',
  summary: 'Events of a WhatsApp gateway container (signed; private network only)',
  public: true,
  // 404 an unknown container, or a host other than the private one; 401 the signature or a stale
  // time; 403 a session that is not this container's; 503 the event must be delivered again.
  request: {
    params: WhatsAppWebhookParams,
    binary: { maxBytes: 262_144, mediaType: 'application/json' },
  },
  responses: {
    204: null,
    401: ErrorEnvelope,
    403: ErrorEnvelope,
    404: ErrorEnvelope,
    503: ErrorEnvelope,
  },
});
