// «أضف تشخيصًا» (slice A-07-12; `A07DiagnosisPicker`; spec A-07 criteria 11, 12, 37, 39, 40): the
// chart's problems, one's favourites and recent ones before typing, the reviewed list while typing,
// free text always. The side is asked only of what has one. A lost answer sends the same addition
// again (one `commandId` per diagnosis), so none is added twice.
import { DIAGNOSIS_RULES } from '@shifa/contracts';
import {
  Button,
  Callout,
  Dialog,
  DialogActions,
  DialogContent,
  EmptyState,
  GroupedPicker,
  useToast,
} from '@shifa/ui';
import { useRef, useState } from 'react';
import { useOnline } from '../../appointments/book/use-booking.ts';
import { fullDate } from '../../appointments/time.ts';
import { useIsTouch } from '../../auth/media.ts';
import { useShell } from '../../providers.tsx';
import { type ClinicalResult, clinicalResult, type Visit } from '../data.ts';
import type { KeptWrites } from '../device/use-kept-writes.ts';
import { type ClinicalText, SIDE_WORD, useClinicalText } from '../text.ts';
import { CERTAINTY_WORD, type Certainty, Chosen, type Side } from './chosen.tsx';
import { type StartRead, useListSearch, useStartChange } from './data.ts';
import {
  type Diagnosis,
  type DiagnosisStart,
  freeText,
  isSame,
  type NamedDiagnosis,
  named,
  nameOf,
  type Offer,
  offerOf,
  optionKey,
  shownGroups,
  withRecent,
} from './model.ts';

/** «قائمة شفاء العامة · الإصدار …», or that it is not live. */
export function listLine(text: ClinicalText, start: DiagnosisStart | undefined): string | null {
  if (!start) return null;
  const { state, version, reviewedByName, reviewedOn } = start.list;
  if (state === 'hidden' || version === null) return text('diagnosisListHidden');
  return reviewedByName === null || reviewedOn === null
    ? text('diagnosisListLive', { version })
    : text('diagnosisListReviewed', { version, name: reviewedByName, date: fullDate(reviewedOn) });
}

interface Problem {
  tone: 'warning' | 'danger';
  title: string;
  body: string;
}

function problemOf(
  text: ClinicalText,
  result: ClinicalResult<Diagnosis>,
  name: string,
): Problem | null {
  if (result.kind === 'ok') return null;
  if (result.kind === 'refused' && result.code === 'duplicate_diagnosis')
    return {
      tone: 'warning',
      title: text('diagnosisDuplicateTitle', { name }),
      body: text('diagnosisDuplicateText'),
    };
  let body = text('diagnosisLostText');
  if (result.kind === 'refused')
    body =
      result.code === 'visit_signed'
        ? text('diagnosisSignedText')
        : result.code === 'diagnosis_limit'
          ? text('diagnosisLimitText')
          : text('diagnosisRefusedText');
  return { tone: 'danger', title: text('diagnosisLostTitle'), body };
}

function Notice({
  start,
  online,
  keeping,
  searchFailed,
}: {
  start: StartRead;
  online: boolean;
  /** What is added now waits on the device. */
  keeping: boolean;
  searchFailed: boolean;
}) {
  const text = useClinicalText();
  if (!online)
    return (
      <Callout
        tone="warning"
        icon="wifi-slash"
        title={text(keeping ? 'diagnosisKeepTitle' : 'offlineTitle')}
      >
        {text(keeping ? 'diagnosisKeepText' : 'diagnosisOfflineText')}
      </Callout>
    );
  if (start.isError)
    return (
      <Callout
        tone="warning"
        title={text('diagnosisStartFailedTitle')}
        action={
          <Button variant="secondary" size="sm" onClick={() => void start.refetch()}>
            {text('retry')}
          </Button>
        }
      >
        {text('diagnosisStartFailedText')}
      </Callout>
    );
  if (start.data?.list.state === 'hidden')
    return (
      <Callout tone="info" title={text('diagnosisHiddenTitle')}>
        {text('diagnosisHiddenText')}
      </Callout>
    );
  if (searchFailed)
    return (
      <Callout tone="warning" title={text('diagnosisSearchFailedTitle')}>
        {text('diagnosisSearchFailedText')}
      </Callout>
    );
  return null;
}

export function DiagnosisPicker({
  tenantId,
  visit,
  start,
  kept,
  around,
  onClose,
}: {
  tenantId: string;
  visit: Visit;
  start: StartRead;
  /** What waits on the device for this visit. */
  kept: KeptWrites;
  /** Runs a write; when it answers true the visit is read again. */
  around: (write: () => Promise<boolean>) => Promise<boolean>;
  onClose: () => void;
}) {
  const text = useClinicalText();
  const toast = useToast();
  const { shell } = useShell();
  const online = useOnline();
  const keeping = !online && kept.device !== null;
  const change = useStartChange(tenantId, visit.patient.id);
  const live = start.data?.list.state === 'live' && online;
  const search = useListSearch(visit.id, live, () => {
    change((s) => ({ ...s, list: { ...s.list, state: 'hidden' } }));
  });
  const [chosen, setChosen] = useState<NamedDiagnosis | null>(null);
  const touch = useIsTouch();
  const [certainty, setCertainty] = useState<Certainty>('confirmed');
  const [side, setSide] = useState<Side | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const commandId = useRef(crypto.randomUUID());
  const words = search.query.trim();
  const { groups, of } = shownGroups({
    text,
    start: start.data,
    query: words,
    found: search.found,
    inVisit: [...visit.diagnoses, ...kept.diagnoses.map((d) => d.named)],
    offline: keeping,
  });
  const nothing = groups.every((g) => g.options.length === 0);

  /** Another diagnosis, side or certainty is another addition. */
  const renew = () => {
    commandId.current = crypto.randomUUID();
    setProblem(null);
  };
  const choose = (offer: Offer) => {
    renew();
    setCertainty(offer.certainty);
    setSide(offer.laterality);
    setChosen(offer.diagnosis);
  };

  const bodyOf = (d: NamedDiagnosis) => ({
    commandId: commandId.current,
    deviceTime: new Date().toISOString(),
    ...(d.list === null
      ? { kind: 'free_text' as const, text: nameOf(d) }
      : { kind: 'list' as const, code: d.list.code, listVersion: d.list.listVersion }),
    laterality: side,
    certainty,
  });

  /** Without a connection it waits on the device (criterion 39); its card shows it. */
  const keep = async (d: NamedDiagnosis) => {
    const name = nameOf(d);
    // The server's own rule, which it could only say much later.
    if ([...visit.diagnoses, ...kept.diagnoses.map((k) => k.named)].some((v) => isSame(v, d))) {
      setProblem({
        tone: 'warning',
        title: text('diagnosisDuplicateTitle', { name }),
        body: text('diagnosisDuplicateText'),
      });
      return;
    }
    try {
      await kept.device?.add({
        kind: 'diagnosis',
        id: commandId.current,
        at: Date.now(),
        patientName: visit.patient.displayName,
        visitId: visit.id,
        problem: null,
        named: named(d),
        body: bodyOf(d),
      });
    } catch {
      setProblem({
        tone: 'danger',
        title: text('diagnosisLostTitle'),
        body: text('diagnosisKeepFailed'),
      });
      return;
    }
    change((s) => withRecent(s, d));
    toast.show({
      type: 'success',
      title: text('diagnosisAdded', { name }),
      description: text('keptWaits'),
    });
    onClose();
  };

  const add = async () => {
    if (chosen === null) return;
    setBusy(true);
    setProblem(null);
    if (keeping) {
      await keep(chosen);
      setBusy(false);
      return;
    }
    const name = nameOf(chosen);
    const held: { added: boolean } = { added: false };
    await around(async () => {
      const result = await clinicalResult(() =>
        shell.api.POST('/clinical/visits/{id}/diagnoses', {
          params: { path: { id: visit.id } },
          body: bodyOf(chosen),
        }),
      );
      held.added = result.kind === 'ok';
      setProblem(problemOf(text, result, name));
      // Added or signed from another device meanwhile: the card shows it.
      return result.kind === 'ok' || (result.kind === 'refused' && result.status === 409);
    });
    setBusy(false);
    if (!held.added) return;
    change((s) => withRecent(s, chosen));
    toast.show({
      type: 'success',
      title: text('diagnosisAdded', { name }),
      description: text('diagnosisAddedText', {
        details: [text(CERTAINTY_WORD[certainty]), ...(side ? [text(SIDE_WORD[side])] : [])].join(
          ' · ',
        ),
      }),
    });
    onClose();
  };

  const long = words.length > DIAGNOSIS_RULES.textMax;
  // A hidden list has its own notice below: not said twice.
  const hiddenList = start.data?.list.state === 'hidden';
  const caption = hiddenList ? null : listLine(text, start.data);
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
    >
      <DialogContent
        className="w-(--shifa-width-140)"
        title={text('diagnosisAdd')}
        {...(caption === null ? {} : { description: caption })}
      >
        <div className="flex flex-col gap-4" data-testid="diagnosis-picker">
          {problem !== null && (
            <Callout data-testid="diagnosis-problem" tone={problem.tone} title={problem.title}>
              {problem.body}
            </Callout>
          )}
          {chosen === null ? (
            <GroupedPicker
              label={text('diagnosisSearch')}
              placeholder={text(live ? 'diagnosisSearchPlaceholder' : 'diagnosisFreePlaceholder')}
              {...(long || !touch
                ? { hint: text(long ? 'diagnosisTooLong' : 'diagnosisKeys') }
                : {})}
              query={search.query}
              onQueryChange={search.type}
              groups={groups}
              loading={search.searching || start.isPending}
              loadingLabel={text('diagnosisSearching')}
              notice={
                <Notice
                  start={start}
                  online={online}
                  keeping={keeping}
                  searchFailed={search.failed && online}
                />
              }
              emptyState={
                live && !search.failed && words.length >= DIAGNOSIS_RULES.queryMin ? (
                  <EmptyState
                    icon="magnifying-glass"
                    title={text('diagnosisNoneFound')}
                    description={text('diagnosisNoneFoundText')}
                    headingLevel={3}
                  />
                ) : null
              }
              {...(words === '' || long
                ? {}
                : {
                    freeText: {
                      label: text('diagnosisFree', { text: words }),
                      description: text('diagnosisFreeText2'),
                      onSelect: () => {
                        choose(offerOf(freeText(words)));
                      },
                    },
                  })}
              onSelect={(value, group) => {
                const offer = of.get(optionKey(group, value));
                if (offer) choose(offer);
              }}
            />
          ) : (
            <Chosen
              diagnosis={chosen}
              certainty={certainty}
              side={side}
              disabled={busy}
              onCertainty={(value) => {
                renew();
                setCertainty(value);
              }}
              onSide={(value) => {
                renew();
                setSide(value);
              }}
              onOther={() => {
                renew();
                setChosen(null);
              }}
            />
          )}
          {chosen === null && nothing && words === '' && start.isSuccess && !hiddenList && (
            <EmptyState
              icon="magnifying-glass"
              title={text('diagnosisStartEmpty')}
              description={text('diagnosisStartEmptyText')}
              headingLevel={3}
            />
          )}
        </div>
        <DialogActions>
          <Button variant="secondary" disabled={busy} onClick={onClose}>
            {text('cancel')}
          </Button>
          <Button
            variant="primary"
            startIcon="plus"
            loading={busy}
            disabled={chosen === null || !(online || keeping)}
            onClick={() => add()}
          >
            {text('diagnosisAddToVisit')}
          </Button>
        </DialogActions>
      </DialogContent>
    </Dialog>
  );
}
