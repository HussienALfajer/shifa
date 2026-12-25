// The invitation at the foot of a ticket or a receipt (slice A-09-06; drawing `A09Papers`, approved
// 2026-12-24; spec A-09 criterion 42): «تذكيرات مواعيدك على واتساب» with a code that opens a chat with
// the clinic, and the same by hand. Printed only for who never wrote to the clinic. Its code is
// smaller than the queue's and stands under its own title, so the two are not mixed up. Part of
// Ticket and Receipt; not exported on its own.
import { QrCode } from '../qr-code/qr-code.tsx';

export interface PaperInviteData {
  /** Opens WhatsApp on the clinic's number with the word typed in. */
  link: string;
  /** The clinic's number as it is read («0930 000 418»). */
  phone: string;
  /** The word that turns the messages on («اشتراك»). */
  keyword: string;
}

export function PaperInvite({
  invite: { link, phone, keyword },
  size,
}: {
  invite: PaperInviteData;
  /** The code's side in millimetres. */
  size: number;
}) {
  return (
    <div
      data-slot="paper-invite"
      className="flex flex-col items-center gap-1 self-stretch text-center"
    >
      <div className="my-1 self-stretch border-t border-dashed border-scan-fg" />
      <div className="text-data font-semibold">تذكيرات مواعيدك على واتساب</div>
      <div className="flex justify-center py-1">
        <QrCode value={link} label="رمز QR لمراسلة العيادة على واتساب" printSize={size} />
      </div>
      <div className="text-caption">
        امسحه واضغط إرسال، أو أرسل «{keyword}» إلى{' '}
        <bdi dir="ltr" className="whitespace-nowrap tabular-nums">
          {phone}
        </bdi>
      </div>
    </div>
  );
}
