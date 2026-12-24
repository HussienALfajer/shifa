'use client';
// «شارك» (slice A-11a-03, spec A-11a criterion 57): the phone's own share sheet; elsewhere the address
// is copied. Without scripts it is a link that opens WhatsApp with the address written.
import { type ReactNode, useState } from 'react';

export interface ShareLinkProps {
  url: string;
  title: string;
  className: string;
  copied: string;
  children: ReactNode;
}

export function ShareLink({ url, title, className, copied, children }: ShareLinkProps) {
  const [done, setDone] = useState(false);
  const share = async () => {
    if (typeof navigator.share === 'function') {
      // Closing the sheet is an answer too.
      await navigator.share({ title, url }).catch(() => undefined);
      return;
    }
    await navigator.clipboard.writeText(url);
    setDone(true);
  };
  return (
    <>
      <a
        href={`https://wa.me/?text=${encodeURIComponent(url)}`}
        className={className}
        onClick={(event) => {
          if (!('share' in navigator) && !('clipboard' in navigator)) return;
          event.preventDefault();
          share().catch(() => undefined);
        }}
      >
        {children}
      </a>
      <span role="status" className="self-center text-caption leading-body text-text-muted">
        {done ? copied : ''}
      </span>
    </>
  );
}
