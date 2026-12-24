// The pictures of a printed page (spec A-08 criteria 28, 30, 32; slice A-08-04), inside the answer
// that prints it: a PNG the server made for the size on paper, as a `data:` URL. There is no route
// that answers a signature or a stamp to anyone but its doctor.
import { z } from 'zod';

export const PrintImageUrl = z
  .string()
  .regex(/^data:image\/png;base64,[A-Za-z0-9+/]+=*$/)
  .meta({ id: 'PrintImageUrl' });
export type PrintImageUrl = z.infer<typeof PrintImageUrl>;

/** Null where the page prints none. */
export const PageImages = z
  .object({
    logo: PrintImageUrl.nullable(),
    signature: PrintImageUrl.nullable(),
    stamp: PrintImageUrl.nullable(),
  })
  .meta({ id: 'PageImages' });
export type PageImages = z.infer<typeof PageImages>;

/** What A-06's invoice and receipts print above their lines (criterion 32). */
export const ReceiptBranding = z
  .object({
    /** The clinic's own name where none was set. */
    printedName: z.string(),
    /** Null without a logo, and while it cannot be read: a receipt prints anyway. */
    logo: PrintImageUrl.nullable(),
  })
  .meta({ id: 'ReceiptBranding' });
export type ReceiptBranding = z.infer<typeof ReceiptBranding>;
