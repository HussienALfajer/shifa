// Signing one's own visit (slice A-07-11; `A07Visit` states `signAsk`, `signRefused`; spec A-07
// criteria 19, 29): what is typed is saved first, the visit is read again so the question names
// what is really signed, and the server signs only that version. A change meanwhile is shown and
// never signed unseen. The note takes no change from the press to the answer (`locked`).
import type { Schemas } from '@shifa/api-client-ts';
import type { ClinicalKey } from '@shifa/i18n';
import { useToast } from '@shifa/ui';
import { useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { useShell } from '../../providers.tsx';
import { clinicalResult, type Visit, visitKey } from '../data.ts';
import { discardDraft } from '../prescription/data.ts';
import { useRxText } from '../prescription/text.ts';
import { useClinicalText } from '../text.ts';
import type { NoteSaver } from './note-saver.ts';

type Draft = Schemas['PrescriptionDraft'];

const draftsOf = (visit: Visit) =>
  visit.prescriptions.flatMap(({ draft }) => (draft === null ? [] : [draft]));

const COMPLAINT = 'chief_complaint';

/** Nothing to sign: no chief complaint, no diagnosis, and nothing on the teeth. */
const isEmpty = (visit: Visit, teeth: SignedTeeth | null) =>
  teeth?.isWritten() !== true &&
  visit.diagnoses.length === 0 &&
  (visit.sections.find((s) => s.linkId === COMPLAINT)?.text ?? '').trim() === '';

/** Why the visit was not signed, above the note until the next press. */
export type SignProblem = 'empty' | 'unsaved' | 'failed' | 'stale';

export const PROBLEM_WORD = {
  empty: 'refusedSignText',
  unsaved: 'signUnsaved',
  failed: 'signFailed',
  stale: 'staleText',
} as const satisfies Record<SignProblem, ClinicalKey>;

/** What was recorded on the teeth goes first, as the note does. */
export interface SignedTeeth {
  readonly saver: { readonly unsaved: boolean; flush: () => Promise<string> };
  /** Something stands that this visit recorded; also true while that is not known: the server says. */
  readonly isWritten: () => boolean;
  /** Reads the mouth again, so that the question tells of all that is signed; false: it did not come. */
  readonly reread: () => Promise<boolean>;
  /** Another page of this device has something of it: the bar says so, and nothing is signed. */
  readonly elsewhere: boolean;
}

export interface Signing {
  /** Saving and reading before the question. */
  preparing: boolean;
  /** The visit the question is about. */
  asked: Visit | null;
  /** The prescriptions not issued that hold the signing back: asked about first (A-08-06). */
  drafts: readonly Draft[];
  /** Deletes them and goes on to the signing question; throws when one of them stays. */
  discardDrafts: () => Promise<void>;
  problem: SignProblem | null;
  /** What is about to be signed is what is on the screen: the note is not written in meanwhile. */
  locked: boolean;
  start: () => Promise<void>;
  /** Throws when no answer came: the question stays open and says so. */
  confirm: () => Promise<void>;
  /** «أضفها ووقّع»: what `add` puts in the note is saved first, and signed without asking again. */
  confirmWith: (add: () => void) => Promise<void>;
  /**
   * Closes the question about `question`, `asked` or `drafts`. A dialog closes itself after its
   * action, and by then another question may have taken its place.
   */
  cancel: (question: Visit | readonly Draft[]) => void;
}

export function useSigning({
  tenantId,
  visit,
  saver,
  teeth = null,
  refetch,
  during,
}: {
  tenantId: string;
  visit: Visit;
  saver: NoteSaver;
  teeth?: SignedTeeth | null;
  refetch: () => Promise<Visit | null>;
  during: <T>(write: () => Promise<T>) => Promise<T>;
}): Signing {
  const text = useClinicalText();
  const rx = useRxText();
  const toast = useToast();
  const queryClient = useQueryClient();
  const { shell } = useShell();
  const [preparing, setPreparing] = useState(false);
  const [asked, setAsked] = useState<Visit | null>(null);
  const [drafts, setDrafts] = useState<readonly Draft[]>([]);
  const [problem, setProblem] = useState<SignProblem | null>(null);

  // Another tab may record while the note is being saved.
  const elsewhere = useRef(false);
  elsewhere.current = teeth?.elsewhere === true;
  const isElsewhereNow = () => elsewhere.current;

  const ask = (fresh: Visit) => {
    const waiting = draftsOf(fresh);
    if (waiting.length > 0) setDrafts(waiting);
    else setAsked(fresh);
  };

  const start = async () => {
    setProblem(null);
    setPreparing(true);
    const [saved, sent] = await Promise.all([saver.flush(), teeth?.saver.flush() ?? 'saved']);
    const visitNow = saved === 'saved' && sent === 'saved' ? await refetch() : null;
    // After the visit: what is written later changes its version, and is then not signed.
    const fresh = visitNow !== null && (await teeth?.reread()) !== false ? visitNow : null;
    setPreparing(false);
    // The page asks for the choice, or says what was refused.
    if (saved === 'conflict' || sent === 'conflict' || sent === 'refused') return;
    if (saved === 'failed' || sent === 'failed') setProblem('unsaved');
    else if (fresh === null) setProblem('failed');
    else if (isEmpty(fresh, teeth)) setProblem('empty');
    else if (fresh.allowed.includes('sign')) ask(fresh);
  };

  const discardDrafts = async () => {
    for (const draft of drafts) {
      const end = await discardDraft(shell.api, draft);
      if (end === 'failed') throw new Error('DELETE /clinical/prescriptions/:id failed');
      // Written in since the question: asked again below, about what it holds now.
      if (end === 'changed')
        toast.show({
          type: 'warning',
          title: rx('signDraftChanged'),
          description: rx('staleText'),
        });
    }
    setDrafts([]);
    await start();
  };

  const confirmWith = async (add: () => void) => {
    if (asked === null) return;
    if (isElsewhereNow()) {
      setAsked(null);
      return;
    }
    add();
    if ((await saver.flush()) !== 'saved') throw new Error('PUT /clinical/visits/:id/note failed');
    const fresh = await refetch();
    if (fresh === null) throw new Error('GET /clinical/visits/:id failed');
    setAsked(fresh);
    // Anything beside those lines changed meanwhile: it is seen before it is signed.
    const isKnown =
      fresh.version === asked.version + 1 && fresh.servicesVersion === asked.servicesVersion;
    if (isKnown && teeth?.saver.unsaved !== true && !isElsewhereNow()) await sign(fresh);
  };

  const confirm = async () => {
    if (asked === null) return;
    if (teeth?.elsewhere === true) {
      setAsked(null);
      return;
    }
    // Never locked without words on this screen: saved, read and asked again.
    if (saver.unsaved || teeth?.saver.unsaved === true) {
      setAsked(null);
      await start();
      return;
    }
    await sign(asked);
  };

  const sign = async (now: Visit) => {
    const key = visitKey(tenantId, visit.id);
    const result = await during(async () => {
      const answer = await clinicalResult(() =>
        shell.api.POST('/clinical/visits/{id}/sign', {
          params: { path: { id: visit.id } },
          body: { expectVersion: now.version, expectServices: now.servicesVersion },
        }),
      );
      if (answer.kind === 'ok') {
        saver.made(answer.value.version);
        // A read on its way would draw the draft again; and once the page is left nothing is kept,
        // or the next opening would show this answer without an audited read.
        await queryClient.cancelQueries({ queryKey: key });
        queryClient.setQueryData<Visit>(key, (held) => (held ? answer.value : undefined));
      }
      return answer;
    });
    if (result.kind === 'ok') {
      setAsked(null);
      toast.show({
        type: 'success',
        title: text('signedToast'),
        description: text('signedToastText'),
      });
      return;
    }
    if (result.kind === 'noAnswer' || result.status === 429)
      throw new Error('POST /clinical/visits/:id/sign failed');
    setAsked(null);
    // A prescription was started after the question: asked about now.
    if (result.code === 'draft_prescription') {
      const fresh = await refetch();
      if (fresh === null) setProblem('failed');
      else ask(fresh);
      return;
    }
    if (result.reasons.includes('empty_visit')) setProblem('empty');
    else if (result.code === 'stale') setProblem('stale');
    // Signed before (a lost answer, another device): what is read now says so.
    else if (result.code !== 'visit_signed') setProblem('failed');
    await refetch();
  };

  return {
    preparing,
    asked,
    drafts,
    discardDrafts,
    problem,
    locked: preparing || asked !== null || drafts.length > 0,
    start,
    confirm,
    confirmWith,
    cancel: (question) => {
      setAsked((now) => (now === question ? null : now));
      setDrafts((now) => (now === question ? [] : now));
    },
  };
}
