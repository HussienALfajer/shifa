'use client';
// «تعذّر فتح الصفحة» (slice A-11a-03, drawing `A11Clinic` state `error`): the API did not answer. The
// answer is a 500, so a search engine keeps the page it knew. The few words stand here because this
// part runs in the browser, without the server's translator.
import publicSite from '@shifa/i18n/locales/ar/publicSite.json';
import { buttonClasses } from '@shifa/ui/server';

export default function PageError() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-bg-app px-6 py-16 text-center font-ui text-text-default">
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
