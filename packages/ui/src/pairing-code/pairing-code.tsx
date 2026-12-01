// PairingCode «رمز الربط» (A-05-01), as the owner approved the sheet on 2026-12-01 ("Shifa
// Screens · Clinic web", page "Proposals", A05SheetTv; improvement 19): what a waiting-room screen
// shows until the owner pairs it. Six large digits, left to right in both directions (a code is
// typed in that order), read digit by digit; a QR that opens «إضافة شاشة» with the code filled
// [RFC 8628 §3.3.1]; the time left, then «انتهت صلاحية الرمز». Always dark; sizes from the TV
// unit. Read only: nothing inside takes focus.
import { cn } from '../lib/cn.ts';
import { toWesternDigits } from '../lib/digits.ts';
import { TvDark } from '../lib/tv-dark.tsx';
import { useDirection } from '../providers/direction-provider.tsx';
import { QrCode } from '../qr-code/qr-code.tsx';

export interface PairingCodeProps {
  /** The six digits (Arabic-Indic accepted, Western shown). */
  code: string;
  /** The add page with the code filled; without it no QR. */
  url?: string | undefined;
  /** Seconds the code stays valid; 0 or less: expired. */
  secondsLeft: number;
  /** A line under the time («اضغط OK على جهاز التحكم لرمز جديد»). */
  hint?: string | undefined;
  className?: string | undefined;
}

const WORDS = {
  rtl: {
    code: 'رمز الربط',
    qr: 'رمز QR يفتح صفحة إضافة الشاشة والرمز مكتوب',
    left: (t: string) => `صالح ${t} دقيقة`,
    expired: 'انتهت صلاحية الرمز',
  },
  ltr: {
    code: 'Pairing code',
    qr: 'QR code that opens the add-screen page with the code filled in',
    left: (t: string) => `Valid for ${t}`,
    expired: 'The code has expired',
  },
} as const;

/** 581 → "9:41". */
const clock = (seconds: number) =>
  `${String(Math.floor(seconds / 60))}:${String(seconds % 60).padStart(2, '0')}`;

export function PairingCode({ code, url, secondsLeft, hint, className }: PairingCodeProps) {
  const words = WORDS[useDirection()];
  const digits = toWesternDigits(code).match(/\d/g) ?? [];
  const expired = secondsLeft <= 0;
  return (
    <TvDark>
      <div
        data-slot="pairing-code"
        data-state={expired ? 'expired' : 'valid'}
        className={cn(
          'tv flex flex-col items-center tv-gap-6 bg-bg-app font-ui text-text-default',
          className,
        )}
      >
        <div className="flex flex-wrap items-center justify-center tv-gap-16">
          <div
            data-slot="pairing-digits"
            role="img"
            aria-label={`${words.code} ${digits.join(' ')}`}
            // A code reads left to right in both directions.
            dir="ltr"
            className={cn(
              'flex tv-gap-4 tv-text-40 font-bold tabular-nums',
              expired && 'text-text-muted',
            )}
          >
            {digits.map((d, i) => (
              <span
                // A digit's place is its identity.
                key={String(i)}
                className="inline-flex tv-h-46 tv-w-32 items-center justify-center tv-rounded-4 border-2 border-border-strong bg-bg-surface"
              >
                {d}
              </span>
            ))}
          </div>
          {url !== undefined && !expired && <QrCode value={url} label={words.qr} />}
        </div>
        <p className="m-0 tv-text-11 text-text-muted">
          {expired ? words.expired : words.left(clock(Math.ceil(secondsLeft)))}
          {hint !== undefined && hint !== '' && ` · ${hint}`}
        </p>
      </div>
    </TvDark>
  );
}
