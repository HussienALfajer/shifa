// What is asked over the open visit about work that was just done: one at a time, the first that waits.
// How the consent stands comes first (slice B-02-10; `consents/question.tsx`), then what is charged (slice
// B-02-08; `question.tsx`): both answers go together, or nothing is recorded.
import { useEffect, useRef, useState } from 'react';
import { useActiveClinic, useSignedIn } from '../../account/data.ts';
import { todayIn } from '../../appointments/time.ts';
import { printDocument } from '../../print/document-page.ts';
import { blankPage } from '../consents/blank.ts';
import { type ToSign, useConsentsHere } from '../consents/consents.tsx';
import { ConsentQuestion } from '../consents/question.tsx';
import {
  doneWork,
  needOf,
  recordsOf,
  standsHere,
  standsWords,
  workWords,
} from '../consents/stands.ts';
import { useConsentsText } from '../consents/text.ts';
import type { Visit } from '../data.ts';
import { usePlanWords } from '../plans/place.ts';
import { useSameMember } from '../same-member.ts';
import type { Draft } from '../teeth/command.ts';
import type { AskedConsent } from '../teeth/teeth-view.ts';
import type { Recording } from '../teeth/use-recording.ts';
import type { VisitTeeth } from '../teeth/use-teeth.ts';
import { ChargeQuestion } from './question.tsx';
import { useChargingText } from './words.ts';

/** To be signed for once nothing else is asked, and once it is recorded where it is done already. */
interface Waiting extends ToSign {
  readonly commandId: string;
}
/** How the dentist answered that the consent is not in order, while the charge is asked. */
type Went = 'on' | 'thenSigns';

export function AskWork({
  visit,
  teeth,
  rec,
}: {
  visit: Visit;
  teeth: VisitTeeth;
  rec: Recording;
}) {
  const { patient } = visit;
  const charging = useChargingText();
  const text = useConsentsText(patient.sex);
  const words = usePlanWords(patient);
  const place = useConsentsHere();
  const clinic = useActiveClinic(useSignedIn());
  const sameMember = useSameMember();
  const data = place?.read.data;
  const { view, saver } = teeth;
  const { mouth } = view;
  const [went, setWent] = useState<{ readonly commandId: string; readonly how: Went } | null>(null);

  // Without a connection the server is not asked: this device says what it knows.
  const { consentOf, consentAsk, closeConsentAsk, say } = rec;
  const today = todayIn(visit.timeZone);
  const known = useRef({ online: teeth.online, mouth, data, today });
  useEffect(() => {
    known.current = { online: teeth.online, mouth, data, today };
  }, [teeth.online, mouth, data, today]);
  useEffect(() => {
    consentOf.current = (draft) => {
      const { online, ...here } = known.current;
      return online ? null : standsHere(draft, here.mouth, here.data, here.today);
    };
    return () => {
      consentOf.current = () => null;
    };
  }, [consentOf]);

  // What is to be signed is opened together, when the last question is answered: a dialog of one would
  // take the place of another's.
  const [toSign, setToSign] = useState<readonly Waiting[]>([]);
  const { asks, works, refusals, clashes, state } = view;
  useEffect(() => {
    if (toSign.length === 0) return;
    const isOpen = state.kind !== 'closed';
    if (isOpen && (asks.length > 0 || toSign.some((w) => works.has(w.commandId)))) return;
    setToSign([]);
    const kept = toSign.filter(
      ({ commandId, isDone }) =>
        isOpen &&
        (!isDone ||
          (refusals.every((r) => r.commandId !== commandId) &&
            clashes.every((c) => c.mine.every((q) => q.commandId !== commandId)))),
    );
    if (kept.length < toSign.length) say(text('askNotOpened'));
    if (kept.length > 0)
      void place?.signFor(kept).then((is) => {
        if (!is) say(text('askNotRead'));
      });
  }, [toSign, asks, works, refusals, clashes, state, place, say, text]);

  const [asked] = asks;
  const asksConsent = asked !== undefined && asked.consent !== null;
  const want = place?.want;
  useEffect(() => {
    if (asksConsent) want?.();
  }, [asksConsent, want]);
  /** What the question tells, of a work and how its consent stands. */
  const told = (draft: Draft, stands: AskedConsent, isOffline: boolean) => {
    const need = needOf(data, recordsOf(draft));
    const given = data?.consents.find((c) => c.id === need?.consentId) ?? null;
    const what = workWords(words, { need, draft, mouth }, text);
    const isSame = given?.on === stands.on;
    return {
      need,
      stands: standsWords(text, {
        ...{ stands, what, isOffline, age: patient.age.years },
        given: isSame ? given : null,
      }),
    };
  };
  if (consentAsk !== null) {
    const { draft, go, word, on } = consentAsk;
    const { need, stands } = told(draft, { word, on }, true);
    const print = async (): Promise<boolean> => {
      const item = need ?? doneWork(words, draft, mouth);
      const page = blankPage({
        texts: place?.texts?.kinds.find((k) => k.kind === item.kind),
        clinic: clinic?.name ?? '',
        doctor: visit.doctor.name,
        patient: {
          ...{ name: patient.displayName, age: patient.age, sex: patient.sex },
          fileNumber: patient.fileNumber,
        },
        item,
        ...{ day: todayIn(visit.timeZone), zone: visit.timeZone },
      });
      if (page === null) return false;
      return printDocument(page, null, sameMember()).then(
        () => true,
        () => false,
      );
    };
    return (
      <ConsentQuestion
        {...{ stands, text, isDone: false, signs: false, isOffline: true }}
        onSign={closeConsentAsk}
        onPrint={print}
        onGoOn={() => {
          closeConsentAsk();
          go();
        }}
        onClose={() => {
          closeConsentAsk();
          say(charging('nothingRecorded'));
        }}
      />
    );
  }
  if (asked === undefined) return null;
  const { commandId, draft, consent, treatments } = asked;
  const isPlan = draft.kind === 'mark_done';
  const consentKind = consent?.kind;
  /** Off the device at once too: a page left in the next moment would have it sent from there. */
  const drop = () => {
    saver.answer(commandId, null);
    void teeth.kept.persist();
  };
  const leave = () => {
    setWent(null);
    drop();
    say(charging('nothingRecorded'));
  };
  const willSign = (isDone: boolean) => {
    const work = doneWork(words, draft, mouth, consentKind);
    setToSign((all) => [
      ...all.filter((w) => w.commandId !== commandId),
      { commandId, work, isDone },
    ]);
  };
  const finish = (charges: Parameters<typeof saver.answer>[1], how: Went | null) => {
    if (how === 'thenSigns') willSign(true);
    setWent(null);
    saver.answer(commandId, charges, how !== null);
  };
  const answers = went?.commandId === commandId ? went.how : null;
  const goOn = (how: Went) => {
    if (treatments.length === 0) finish([], how);
    else setWent({ commandId, how });
  };
  const signFirst = () => {
    willSign(false);
    drop();
    say(text('askNotStarted'));
  };
  const signs = (): boolean | 'asking' => {
    if (place === null || place.isDenied) return false;
    if (data !== undefined) return data.mayStart;
    // A reading that failed says nothing against it: the press reads again.
    return place.read.isError && !place.read.isFetching ? true : 'asking';
  };
  if (consent !== null && answers === null)
    return (
      <ConsentQuestion
        key={commandId}
        stands={told(draft, consent, false).stands}
        text={text}
        isDone={!isPlan}
        signs={signs()}
        isOffline={false}
        onSign={() => {
          if (isPlan) signFirst();
          else goOn('thenSigns');
        }}
        onPrint={() => Promise.resolve(false)}
        onGoOn={() => {
          goOn('on');
        }}
        onClose={leave}
      />
    );
  return (
    <ChargeQuestion
      key={commandId + String(asked.again)}
      asked={asked}
      patient={patient}
      branchId={visit.branchId}
      onAnswer={(charges) => {
        if (charges === null) leave();
        else finish(charges, answers);
      }}
    />
  );
}
