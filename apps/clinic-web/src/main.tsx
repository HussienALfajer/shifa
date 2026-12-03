// Clinic web's one entry (A-01-06), split by path (spec A-05 criterion 47): the waiting-room screen
// `/tv` and the public QR page `/q/<token>` load chunks of their own without the shell, so no
// session code reaches a TV or a patient's phone; every other path loads the shell.
import './styles.css';

const element = document.getElementById('root');
if (!element) throw new Error('no #root element');

const { pathname, search } = window.location;
const qr = /^\/q\/([^/]+)\/?$/.exec(pathname);

/** A malformed escape (`/q/%E0`) stays raw: the page then shows the link as expired. */
function segment(raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

if (pathname === '/tv' || pathname === '/tv/') {
  void import('@shifa/web-shell/tv').then(({ mountTv }) => {
    mountTv(element, search);
  });
} else if (qr) {
  void import('@shifa/web-shell/qr').then(({ mountQr }) => {
    mountQr(element, segment(qr[1] ?? ''));
  });
} else {
  void import('./shell.tsx').then(({ mountClinicShell }) => {
    mountClinicShell(element);
  });
}
