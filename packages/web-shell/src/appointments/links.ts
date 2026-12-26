// The WhatsApp and call links (slice A-04-07; spec A-04 criterion 35; improvements 14, 15, 18,
// 20; OD-158). The one place a patient's phone and name leave the page: the message is built on
// the client from a response body only, opened in WhatsApp (`whatsapp://send` on a device that
// has the app, else `https://wa.me/`) with `noopener,noreferrer`, and never logged, put in a
// breadcrumb, a query key or the router. `tel:` for «اتصال». Nothing is sent or stored by Shifa.

/** `+963930012345` → `963930012345`: the international digits WhatsApp takes. */
export function waDigits(e164: string): string {
  return e164.replace(/\D/g, '');
}

/** The link that opens a chat with the message typed in, not sent. */
export function whatsappUrl(e164: string, message: string, app: boolean): string {
  const phone = waDigits(e164);
  const text = encodeURIComponent(message);
  return app
    ? `whatsapp://send?phone=${phone}&text=${text}`
    : `https://wa.me/${phone}?text=${text}`;
}

export function telUrl(e164: string): string {
  return `tel:${e164.replace(/[^\d+]/g, '')}`;
}

/** A touch device (phone, tablet) is taken to have the app; a desk computer opens the web. */
export function hasWhatsAppApp(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
}

/** Opens the link apart from the app: no opener, no referrer, nothing recorded. */
export function openOutside(url: string): void {
  window.open(url, '_blank', 'noopener,noreferrer');
}

export interface WhatsAppFacts {
  name: string;
  /** Who writes: the reader does not know the number. */
  clinic: string;
  weekday: string;
  date: string;
  /** `10:15`, or «الرقم 13 · ~18:36» for a queue booking. */
  time: string;
  doctor: string;
  clinicPhone: string | null;
}

export type MessageText = (key: 'waMessage' | 'waMessagePhone', values: WhatsAppFacts) => string;

/** The message's words (i18n), with the branch's phone when it has one. */
export function whatsappMessage(text: MessageText, facts: WhatsAppFacts): string {
  return text(facts.clinicPhone === null ? 'waMessage' : 'waMessagePhone', facts);
}
