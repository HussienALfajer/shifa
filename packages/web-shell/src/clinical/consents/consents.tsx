// The consents of the open patient, for every place that shows or asks for one (slice B-02-10): «الموافقات»
// in «الخطط», the question at «تم اليوم», and the list of a tooth. One read for them all, and one question
// at a time over the page.

import { useNavigate } from '@tanstack/react-router';
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { useOnline } from '../../appointments/book/use-booking.ts';
import { RecordDenied } from '../chart/data.ts';
import { usePlanWords } from '../plans/place.ts';
import type { Said } from '../plans/said.tsx';
import {
  type Consent,
  type ConsentNeed,
  type ConsentTexts,
  type StartConsent,
  useConsentsRead,
  useConsentTexts,
} from './data.ts';
import { type DraftAct, DraftDialog } from './draft-dialog.tsx';
import { CancelConsentDialog, RefuseDialog } from './ends.tsx';
import { takeReturned } from './lock.ts';
import { NewDialog, needKey } from './new-dialog.tsx';
import { ConsentPaperDialog, PhotoOfPaperDialog } from './paper.tsx';
import type { ConsentsOf, ConsentWords } from './place.ts';
import { useConsentsText } from './text.ts';
import { ConsentViewer } from './viewer.tsx';
import { isDraft, isSame, isSamePlace } from './words.ts';

type Open =
  | {
      readonly kind: 'new';
      readonly picked: readonly string[];
      /** Works the list does not have: it has what is to be done, and these are done or were declined. */
      readonly beside?: readonly ConsentNeed[];
    }
  | { readonly kind: 'draft'; readonly consent: Consent; readonly why?: Said }
  | { readonly kind: 'paper' | 'photo' | 'cancel'; readonly consent: Consent }
  | { readonly kind: 'refuse'; readonly consent: Consent }
  | { readonly kind: 'refuseNew'; readonly start: StartConsent; readonly names: string }
  | { readonly kind: 'view'; readonly id: string };
type Told =
  | { readonly kind: 'did'; readonly words: string }
  | { readonly kind: 'not'; readonly said: Said };

/** What a consent is wanted for: work that is done, or still to be done. */
export interface ToSign {
  readonly work: ConsentNeed;
  readonly isDone: boolean;
}
export interface ConsentsPlace {
  readonly read: ReturnType<typeof useConsentsRead>;
  readonly isDenied: boolean;
  readonly words: ConsentWords;
  readonly online: boolean;
  /** What the last question ended with. */
  readonly told: Told | null;
  readonly open: (what: Open) => void;
  /** «وقّع الآن», of all that was asked about together; false: there was no reading of the consents, or
   * this member may not begin one. */
  readonly signFor: (works: readonly ToSign[]) => Promise<boolean>;
  /** Something asks how the consents stand, or who may start one. */
  readonly want: () => void;
  /** The clinic's texts, read beside the consents of an open visit: a paper is printed without a
   * connection too. */
  readonly texts: ConsentTexts | undefined;
  readonly refetch: () => Promise<unknown>;
}
const ConsentsContext = createContext<ConsentsPlace | null>(null);
/** Null where a patient's consents are not at hand. */
export const useConsentsHere = () => useContext(ConsentsContext);

export function ConsentsHere({
  of,
  enabled,
  children,
}: {
  of: ConsentsOf;
  /** Read, once something here needs them. */
  enabled: boolean;
  children: ReactNode;
}) {
  const { tenantId, patient } = of;
  const online = useOnline();
  const navigate = useNavigate();
  const text = useConsentsText(patient.sex);
  const plans = usePlanWords(patient);
  const words: ConsentWords = { text, plans };
  const [isAsked, setAsked] = useState(false);
  const read = useConsentsRead(tenantId, patient.id, enabled || isAsked);
  const texts = useConsentTexts(tenantId, (enabled || isAsked) && of.visitId !== null).data;
  const [opened, setOpened] = useState<Open | null>(null);
  const [told, setTold] = useState<Told | null>(null);
  const { data } = read;
  const want = useCallback(() => {
    setAsked(true);
  }, []);

  // The device came back from the patient: what became of it is said over the list.
  const [cameBack] = useState(() => takeReturned(patient.id));
  const saidBack = useRef(false);
  useEffect(() => {
    if (cameBack === null || data === undefined || saidBack.current) return;
    saidBack.current = true;
    const consent = data.consents.find((c) => c.id === cameBack);
    if (consent === undefined) return;
    setTold({
      ...(consent.state === 'signed'
        ? { kind: 'did', words: text('didSign', { number: consent.number ?? '' }) }
        : { kind: 'not', said: { tone: 'warning', words: text('didNotSign') } }),
    });
  }, [cameBack, data, text]);

  const close = () => {
    setOpened(null);
  };
  const refetch = read.refetch;
  const did = (words: string) => {
    close();
    setTold({ kind: 'did', words });
    void refetch();
  };
  const onStale = (said: Said) => {
    close();
    setTold({ kind: 'not', said });
    void refetch();
  };
  const open = (what: Open) => {
    setTold(null);
    setOpened(what);
  };
  const place: ConsentsPlace = {
    ...{ read, isDenied: read.error instanceof RecordDenied, words, online, told, open, refetch },
    signFor: async (works) => {
      setAsked(true);
      const { data: now, isError } = await refetch();
      if (now === undefined || isError || !now.mayStart) return false;
      // Not in the list: done already, or its line of a plan was declined and is carried out after all.
      const wanted = works.flatMap(({ work, isDone }) => {
        const isOf = (n: ConsentNeed) => n.recordIds.some((id) => work.recordIds.includes(id));
        const listed = isDone ? [] : now.needs.filter(isOf);
        return listed.length > 0
          ? listed.map((need) => ({ need, isBeside: false }))
          : [{ need: work, isBeside: true }];
      });
      // One begun for it and not signed yet is gone on with: a second beside it would only be left over.
      // What the list does not have is named here in the chart's words, so its place and kind tell it.
      const begunFor = ({ need, isBeside }: (typeof wanted)[number]) =>
        now.consents.find(
          (c) =>
            isDraft(c) &&
            c.allowed.some((a) => a === 'hand_over' || a === 'attach_paper') &&
            c.items.some((i) =>
              isBeside ? c.kind === need.kind && isSamePlace(i, need) : isSame(i, need),
            ),
        );
      const [begun] = wanted.flatMap((w) => begunFor(w) ?? []);
      const rest = wanted.filter((w) => begunFor(w) === undefined);
      if (begun !== undefined && rest.length === 0) open({ kind: 'draft', consent: begun });
      else
        open({
          ...{ kind: 'new', picked: rest.map((w) => needKey(w.need)) },
          beside: rest.flatMap((w) => (w.isBeside ? [w.need] : [])),
        });
      return true;
    },
    want,
    texts,
  };
  const shared = { of, words, online, onStale, onClose: close };
  const dialog = () => {
    switch (opened?.kind) {
      case undefined:
        return null;
      case 'new':
        return (
          data && (
            <NewDialog
              {...shared}
              all={
                opened.beside === undefined
                  ? data
                  : { ...data, needs: [...opened.beside, ...data.needs] }
              }
              picked={opened.picked}
              onStarted={(consent, why) => {
                void refetch();
                setOpened({ kind: 'draft', consent, why });
              }}
              onPaper={(consent) => {
                void refetch();
                setOpened({ kind: consent.text === null ? 'photo' : 'paper', consent });
              }}
              onRefuse={(start, names) => {
                setOpened({ kind: 'refuseNew', start, names });
              }}
              onWrite={(kind) => void navigate({ to: '/settings/consent-texts', search: { kind } })}
            />
          )
        );
      case 'draft': {
        const { consent, why } = opened;
        const to: Record<DraftAct, Open> = {
          print: { kind: 'paper', consent },
          attach_paper: { kind: 'photo', consent },
          refuse: { kind: 'refuse', consent },
          cancel: { kind: 'cancel', consent },
        };
        return (
          <DraftDialog
            {...shared}
            consent={consent}
            first={why ?? null}
            onAct={(act) => {
              setOpened(to[act]);
            }}
          />
        );
      }
      case 'paper': {
        const { consent } = opened;
        return (
          <ConsentPaperDialog
            isMinor={of.isMinor}
            {...shared}
            consent={consent}
            onPrinted={() => {
              if (consent.allowed.includes('attach_paper')) setOpened({ kind: 'photo', consent });
              else close();
            }}
          />
        );
      }
      case 'photo':
        return (
          <PhotoOfPaperDialog
            {...shared}
            consent={opened.consent}
            onDone={() => {
              did(text('didPaper'));
            }}
          />
        );
      case 'refuse':
      case 'refuseNew':
        return (
          <RefuseDialog
            {...shared}
            refused={opened}
            onStarted={(consent) => {
              setOpened({ kind: 'refuse', consent });
            }}
            onClose={() => {
              close();
              // It may have been begun before it was left.
              if (opened.kind === 'refuse') void refetch();
            }}
            onDone={() => {
              did(text('didRefuse'));
            }}
          />
        );
      case 'cancel':
        return (
          <CancelConsentDialog
            {...shared}
            consent={opened.consent}
            onDone={() => {
              did(text('didCancel'));
            }}
          />
        );
      case 'view':
        return (
          <ConsentViewer
            {...{ of, id: opened.id, onClose: close }}
            onChanged={(consent) => {
              setTold({
                kind: 'did',
                words: text(consent.state === 'cancelled' ? 'didCancel' : 'didWithdraw'),
              });
              void refetch();
            }}
          />
        );
    }
  };
  return (
    <ConsentsContext value={place}>
      {children}
      {dialog()}
    </ConsentsContext>
  );
}
