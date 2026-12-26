// Why a change of branch led home (slice A-13-04; spec A-13 criteria 11 and 26; drawing `A13Branch`): the
// page is not open in the new branch, or it was a record of the one that was left. It stays on the home
// page until it is closed or the page is left.
import type { CommonKey } from '@shifa/i18n';
import { Callout, IconButton } from '@shifa/ui';
import { useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { useActiveClinic, useSignedIn } from '../account/data.ts';
import { listOf, ROLE_TEXT } from '../chooser/chooser-text.ts';
import { writesNotes } from '../clinical/data.ts';
import { useText } from '../text.ts';
import { type ClinicPath, type RecordKind, routeOf } from './clinic-routes.ts';

export type BranchNotice =
  | { kind: 'closed'; path: ClinicPath }
  | {
      kind: 'left';
      record: RecordKind;
      /** The branch it stayed in; null: «كل الفروع» was open. */
      branchId: string | null;
      /** A draft was open, and all of it is kept. */
      saved: boolean;
    };

let notice: BranchNotice | null = null;
const listeners = new Set<() => void>();

export function setBranchNotice(next: BranchNotice | null): void {
  if (next === notice) return;
  notice = next;
  for (const listener of listeners) listener();
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

const LEFT: Record<RecordKind, { in: CommonKey; there: CommonKey; saved: CommonKey }> = {
  visit: { in: 'branchLeftVisit', there: 'branchLeftVisitThere', saved: 'branchLeftVisitSaved' },
  prescription: { in: 'branchLeftRx', there: 'branchLeftRxThere', saved: 'branchLeftRxSaved' },
  report: {
    in: 'branchLeftReport',
    there: 'branchLeftReportThere',
    saved: 'branchLeftReportSaved',
  },
};

/** The page's own title, for the notice and for the question before a switch. */
export function usePageName(): (path: ClinicPath) => string {
  const { t } = useTranslation();
  return (path) => t(routeOf(path).name);
}

export function BranchChangeNotice() {
  const text = useText();
  const pageName = usePageName();
  const session = useSignedIn();
  const clinic = useActiveClinic(session);
  const now = useSyncExternalStore(subscribe, () => notice);
  // The names come with the person's clinics.
  if (now === null || !session || !clinic) return null;
  const branchName = (id: string | null) => clinic.branches.find((b) => b.id === id)?.name;
  let title: string;
  let body: string;
  if (now.kind === 'closed') {
    title = text('branchClosedTitle', {
      page: pageName(now.path),
      branch: branchName(session.branchId) ?? text('switcherAllBranches'),
    });
    // The session names the roles held in every branch.
    const here = session.roles.filter(
      (r) => r.branchId === null || r.branchId === session.branchId,
    );
    const roles = [...new Set(here.map((r) => text(ROLE_TEXT[r.role])))];
    body = text(roles.length === 1 ? 'branchClosedText' : 'branchClosedTextRoles', {
      roles: listOf(roles),
    });
  } else {
    const words = LEFT[now.record];
    const branch = branchName(now.branchId);
    title = branch === undefined ? text(words.there) : text(words.in, { branch });
    // The list that holds it opens to who writes notes here too.
    const reachable = writesNotes(session);
    const saved = reachable ? words.saved : 'branchLeftSavedThere';
    body = text(now.saved ? saved : 'branchLeftReturn');
  }
  return (
    <div role="status" className="flex items-start gap-2">
      <Callout tone="info" title={title} className="min-w-0 flex-1">
        {body}
      </Callout>
      <IconButton
        icon="x"
        label={text('branchNoticeClose')}
        variant="ghost"
        onClick={() => {
          setBranchNotice(null);
        }}
      />
    </div>
  );
}
