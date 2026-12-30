// «تطبيق المريض» where a paper is issued and where it is read (slice A-11b-06; `A11bIssue`,
// `A11bIssueDialog`; spec A-11b criteria 22, 24, 55): the tick starts as the owner's kinds say and is the
// doctor's to change; after the issue, what the patient sees; and the same choice again in the
// document's own window, the only way to a paper written outside a visit.
import { Button, Checkbox } from '@shifa/ui';
import { useState } from 'react';
import { useSignedIn } from '../../account/data.ts';
import type { DocumentView } from '../../clinical/documents/data.ts';
import { listTitle, useDocumentText } from '../../clinical/documents/text.ts';
import { Part } from '../../clinical/part.tsx';
import { isSupport } from '../../guard.ts';
import { holds } from '../../patients/data.ts';
import { useClinicAppText } from '../text.ts';
import { isShown, ReleaseBadge } from './badges.tsx';
import {
  REFUSAL_WORD,
  type Release,
  type ReleaseRefusal,
  useSetRelease,
  type VisitRelease,
} from './data.ts';
import { HideDialog, whyWords } from './papers.tsx';

type Sex = 'male' | 'female';

interface Offer {
  appDefault: boolean;
  account: VisitRelease['account'];
}

export interface ShowInApp {
  offer: Offer | null;
  shown: boolean;
  set: (shown: boolean) => void;
  /** What the issue says of it: nothing from who may not, so it appears as the owner's kinds say. */
  said: { showInApp?: boolean };
}

/** The first offer stands while the paper is being issued: a request sent again must be the same. */
export function useShowInApp(read: Offer | undefined): ShowInApp {
  const session = useSignedIn();
  const may = holds(session, 'clinical.release') && !isSupport(session);
  const [offer, setOffer] = useState<Offer | null>(read ?? null);
  const [picked, setPicked] = useState<boolean | null>(null);
  if (offer === null && read !== undefined) setOffer(read);
  const shown = picked ?? offer?.appDefault ?? false;
  const known = may && offer !== null;
  return {
    offer: known ? offer : null,
    shown,
    set: setPicked,
    said: known ? { showInApp: shown } : {},
  };
}

export function ShowInAppPart({
  app,
  sex,
  disabled,
}: {
  app: ShowInApp;
  sex: Sex;
  disabled: boolean;
}) {
  const text = useClinicAppText();
  const { offer, shown } = app;
  if (offer === null) return null;
  const words = !shown
    ? offer.appDefault
      ? 'issueOff'
      : 'issueKindOff'
    : offer.account === 'none'
      ? 'issueNoAccount'
      : 'issueOn';
  return (
    <Part title={text('issuePart')}>
      <Checkbox checked={shown} disabled={disabled} onCheckedChange={app.set}>
        {text('issueTick')}
      </Checkbox>
      <span data-testid="issue-app" className="text-caption leading-body text-text-muted">
        {text(words, { sex })}
      </span>
    </Part>
  );
}

const AFTER = {
  shown: 'issuedShown',
  waiting_account: 'issuedWaiting',
  hidden: 'issuedHidden',
  withdrawn: 'issuedHidden',
} as const satisfies Record<Release['state'], string>;

export function IssuedInApp({ release, sex }: { release: Release; sex: Sex }) {
  const text = useClinicAppText();
  return (
    <div data-testid="issued-app" className="flex flex-wrap items-center gap-2">
      <ReleaseBadge release={release} />
      <span className="text-data leading-body">{text(AFTER[release.state], { sex })}</span>
    </div>
  );
}

/** In the document's own window. */
export function ViewerRelease({
  tenantId,
  view,
  online,
  showWord,
}: {
  tenantId: string;
  view: DocumentView;
  online: boolean;
  /** What «إظهار» is called there. */
  showWord?: string;
}) {
  const text = useClinicAppText();
  const words = useDocumentText();
  const { busy, set } = useSetRelease(tenantId);
  const [asking, setAsking] = useState(false);
  const [problem, setProblem] = useState<ReleaseRefusal | null>(null);
  const { release, document, page } = view;
  const shown = isShown(release);
  const change = async (next: boolean) => {
    setProblem(null);
    const why = await set({ kind: 'document', id: document.id, version: release.version }, next);
    setProblem(why);
    if (why !== 'lost') setAsking(false);
  };
  const why = whyWords(text, release, page.timeZone);
  return (
    <section
      aria-label={text('viewerPart')}
      data-testid="viewer-release"
      className="flex flex-col items-start gap-2"
    >
      <h3 className="m-0 text-data leading-heading font-semibold">{text('viewerPart')}</h3>
      <ReleaseBadge release={release} />
      {why !== '' && <span className="text-caption leading-body text-text-muted">{why}</span>}
      {release.allowed.includes(shown ? 'hide' : 'show') && (
        <Button
          variant="secondary"
          size="sm"
          startIcon={shown ? 'eye-slash' : 'eye'}
          loading={busy !== null && !asking}
          disabled={!online}
          onClick={() => {
            setProblem(null);
            if (shown) setAsking(true);
            else void change(true);
          }}
        >
          {shown ? text('hide') : (showWord ?? text('show'))}
        </Button>
      )}
      {problem !== null && !asking && (
        <p role="alert" className="m-0 text-data leading-body text-status-danger-fg">
          {text(REFUSAL_WORD[problem])}
        </p>
      )}
      {asking && (
        <HideDialog
          sex={page.patient.sex}
          paper={listTitle(words, document)}
          kind="document"
          release={release}
          zone={page.timeZone}
          busy={busy !== null}
          problem={problem}
          onHide={() => void change(false)}
          onClose={() => {
            setProblem(null);
            setAsking(false);
          }}
        />
      )}
    </section>
  );
}
