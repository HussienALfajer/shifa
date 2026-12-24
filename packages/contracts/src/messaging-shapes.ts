// The opt-in invitation papers carry (spec A-09 criteria 15, 42; slice A-09-02), apart from
// messaging-whatsapp.ts so that the ticket, receipt and offline shapes import no contract.
import { z } from 'zod';

/**
 * What a paper carries for a phone that never wrote to the clinic (criterion 42): the link of its
 * QR, the clinic's number and the word. Null on a paper when the phone turned messages on or
 * stopped them, or nothing is linked.
 */
export const OptInInvite = z
  .object({ link: z.string(), phone: z.string(), keyword: z.string() })
  .meta({ id: 'OptInInvite' });
export type OptInInvite = z.infer<typeof OptInInvite>;
