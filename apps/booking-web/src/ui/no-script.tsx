// Booking and «مواعيدي» run in the browser: without scripts the clinic's phone is there (slice A-11a-05).
import { phoneIn } from '../lib/say.ts';
import { text } from '../lib/text.ts';
import { CallButton } from './parts.tsx';

export function NoScript({ phone }: { phone: string | null }) {
  return (
    <noscript>
      <p>
        {phone === null ? text('noScriptNoPhone') : text('noScript', { phone: phoneIn(phone) })}
      </p>
      <CallButton phone={phone} wide={false} />
    </noscript>
  );
}
