// What is asked over the open visit about work that was just done: one at a time, the first that waits.
// How the consent stands comes first (slice B-02-10; `consents/question.tsx`), then what is charged (slice
// B-02-08; `question.tsx`): both answers go together, or nothing is recorded.
import { useEffect, useRef, useState } from 'react';
import { useActiveClinic, useSignedIn } from '../../account/data.ts';
import { todayIn } from '../../appointments/time.ts';
import { printDocument } from '../../print/document-page.ts';
import { blankPage } from '../consents/blank.ts';
import { useConsentsHere } from '../consents/consents.tsx';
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
  const known = useRef({ online: teeth.online, mouth, data });
  useEffect(() => {
    known.current = { online: teeth.online, mouth, data };
  }, [teeth.online, mouth, data]);
  useEffect(() => {
    consentOf.current = (draft) => {
      const { online, ...here } = known.current;
      return online ? null : standsHere(draft, here.mouth, here.data);
    };
    return () => {
      consentOf.current = () => null;
    };
  }, [consentOf]);

  const [asked] = view.asks;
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
  const finish = (charges: Parameters<typeof saver.answer>[1], how: Went | null) => {
    const late = how === 'thenSigns' ? doneWork(words, draft, mouth) : null;
    setWent(null);
    saver.answer(commandId, charges, how !== null);
    if (late === null) return;
    void (async () => {
      // Signed after it, and only once the server has the work.
      if ((await saver.flush()) === 'saved') await place?.signLate(late);
    })();
  };
  const answers = went?.commandId === commandId ? went.how : null;
  const goOn = (how: Went) => {
    if (treatments.length === 0) finish([], how);
    else setWent({ commandId, how });
  };
  const signFirst = () => {
    drop();
    say(text('askNotStarted'));
    void place?.signFor(recordsOf(draft)).then((is) => {
      if (!is) say(charging('nothingRecorded'));
    });
  };
  if (consent !== null && answers === null)
    return (
      <ConsentQuestion
        key={commandId}
        stands={told(draft, consent, false).stands}
        text={text}
        isDone={!isPlan}
        signs={place !== null && !place.isDenied && data?.mayStart !== false}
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
