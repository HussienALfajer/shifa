'use client';
// «تعذّر فتح الصفحة» (slice A-11a-03, drawing `A11Clinic` state `error`): the API did not answer. The
// answer is a 500, so a search engine keeps the page it knew. The few words stand here because this
// part runs in the browser, without the server's translator.
import publicSite from '@shifa/i18n/locales/ar/publicSite.json';
import { buttonClasses } from '@shifa/ui/server';

export default function PageError() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-bg-app px-6 py-16 text-center font-ui text-text-default">
      {/* The warning sign by hand: the icon set is the server's. */}
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="size-10 text-icon-muted"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M12 9.5v4M12 16.8v.2M10.4 4.2 2.9 17.2A1.9 1.9 0 0 0 4.5 20h15a1.9 1.9 0 0 0 1.6-2.8L13.6 4.2a1.9 1.9 0 0 0-3.2 0Z" />
      </svg>
      <h1 className="m-0 text-heading-md leading-heading font-semibold">{publicSite.errorTitle}</h1>
      <p className="m-0 max-w-(--shifa-size-toast) text-data leading-body text-text-muted">
        {publicSite.errorBody}
      </p>
      {/* The same address again: a link needs nothing that may have failed. */}
      <a href="" className={buttonClasses({ variant: 'primary', size: 'md' })}>
        {publicSite.retry}
      </a>
    </main>
  );
}
