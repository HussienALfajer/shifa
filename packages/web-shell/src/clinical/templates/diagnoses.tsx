// The diagnoses of a bundle while it is written (slice A-08-07; `A08Templates`; spec A-08 criterion 17):
// those chosen, and «أضف تشخيصًا» over the reviewed list, or as free text. No chart is read: the
// bundle is no patient's.
import { BUNDLE_RULES, DIAGNOSIS_RULES } from '@shifa/contracts';
import {
  Badge,
  Button,
  Callout,
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
  GroupedPicker,
  IconButton,
} from '@shifa/ui';
import { useState } from 'react';
import { CERTAINTY_WORD, type Certainty, Chosen, type Side } from '../diagnosis/chosen.tsx';
import { useListSearch } from '../diagnosis/data.ts';
import {
  freeText,
  isSame,
  keyOf,
  type NamedDiagnosis,
  nameOf,
  type Offer,
  offerOf,
  optionKey,
  shownGroups,
} from '../diagnosis/model.ts';
import { SIDE_WORD, useClinicalText } from '../text.ts';
import type { PartDiagnosis } from './model.ts';
import { useTemplateText } from './text.ts';

export function BundleDiagnoses({
  diagnoses,
  online,
  onChange,
}: {
  diagnoses: readonly PartDiagnosis[];
  online: boolean;
  onChange: (diagnoses: readonly PartDiagnosis[]) => void;
}) {
  const text = useTemplateText();
  const clinical = useClinicalText();
  const [adding, setAdding] = useState(false);
  return (
    <div className="flex flex-col items-start gap-2">
      {diagnoses.length > 0 && (
        <ul aria-label={text('diagnoses')} className="m-0 flex w-full list-none flex-col p-0">
          {diagnoses.map((d) => (
            <li key={keyOf(d)} className="flex items-center gap-3">
              <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1 text-data leading-body">
                <strong className="min-w-0 break-words">{nameOf(d)}</strong>
                {d.list === null ? (
                  <Badge tone="outline">{clinical('diagnosisFreeText')}</Badge>
                ) : (
                  <bdi dir="ltr" className="text-caption text-text-muted">
                    {d.list.code}
                  </bdi>
                )}
                {(d.laterality !== null || d.certainty === 'provisional') && (
                  <span className="text-caption text-text-muted">
                    {[
                      ...(d.laterality === null ? [] : [clinical(SIDE_WORD[d.laterality])]),
                      ...(d.certainty === 'provisional'
                        ? [clinical(CERTAINTY_WORD.provisional)]
                        : []),
                    ].join(' · ')}
                  </span>
                )}
              </span>
              <IconButton
                icon="trash"
                variant="ghost"
                label={text('diagnosisRemove', { name: nameOf(d) })}
                onClick={() => {
                  onChange(diagnoses.filter((other) => other !== d));
                }}
              />
            </li>
          ))}
        </ul>
      )}
      {diagnoses.length < BUNDLE_RULES.diagnosesMax && (
        <Button
          variant="ghost"
          size="sm"
          startIcon="plus"
          onClick={() => {
            setAdding(true);
          }}
        >
          {text('diagnosisAdd')}
        </Button>
      )}
      {adding && (
        <PickDiagnosis
          there={diagnoses}
          online={online}
          onPick={(d) => {
            setAdding(false);
            onChange([...diagnoses, d]);
          }}
          onClose={() => {
            setAdding(false);
          }}
        />
      )}
    </div>
  );
}

function PickDiagnosis({
  there,
  online,
  onPick,
  onClose,
}: {
  there: readonly PartDiagnosis[];
  online: boolean;
  onPick: (diagnosis: PartDiagnosis) => void;
  onClose: () => void;
}) {
  const text = useTemplateText();
  const clinical = useClinicalText();
  // Known hidden once a search says so: nothing is read before one is typed.
  const [hidden, setHidden] = useState(false);
  const search = useListSearch(null, online && !hidden, () => {
    setHidden(true);
  });
  const [chosen, setChosen] = useState<NamedDiagnosis | null>(null);
  const [certainty, setCertainty] = useState<Certainty>('confirmed');
  const [side, setSide] = useState<Side | null>(null);
  const words = search.query.trim();
  const long = words.length > DIAGNOSIS_RULES.textMax;
  const { groups, of } = shownGroups({
    text: clinical,
    start: undefined,
    query: words,
    found: search.found,
    inVisit: [],
  });
  const choose = (offer: Offer) => {
    setCertainty(offer.certainty);
    setSide(offer.laterality);
    setChosen(offer.diagnosis);
  };
  const same = chosen !== null && there.some((d) => isSame(d, chosen));
  let notice;
  if (hidden) notice = <Callout tone="info">{text('diagnosisListHidden')}</Callout>;
  else if (search.failed)
    notice = (
      <Callout tone="warning" title={clinical('diagnosisSearchFailedTitle')}>
        {clinical('diagnosisSearchFailedText')}
      </Callout>
    );
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="w-(--shifa-width-140)" title={text('diagnosisAdd')}>
        {chosen === null ? (
          <GroupedPicker
            label={clinical('diagnosisSearch')}
            placeholder={clinical(
              hidden ? 'diagnosisFreePlaceholder' : 'diagnosisSearchPlaceholder',
            )}
            {...(long ? { hint: clinical('diagnosisTooLong') } : {})}
            query={search.query}
            onQueryChange={search.type}
            groups={groups}
            loading={search.searching}
            loadingLabel={clinical('diagnosisSearching')}
            notice={notice}
            {...(words === '' || long
              ? {}
              : {
                  freeText: {
                    label: clinical('diagnosisFree', { text: words }),
                    description: clinical('diagnosisFreeText2'),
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
            disabled={false}
            onCertainty={setCertainty}
            onSide={setSide}
            onOther={() => {
              setChosen(null);
            }}
          />
        )}
        {same && (
          <Callout tone="warning">{text('diagnosisThere', { name: nameOf(chosen) })}</Callout>
        )}
        <DialogActions>
          <DialogClose>{clinical('cancel')}</DialogClose>
          <Button
            variant="primary"
            startIcon="plus"
            disabled={chosen === null || same}
            onClick={() => {
              if (chosen !== null) onPick({ ...chosen, laterality: side, certainty });
            }}
          >
            {text('diagnosisPick')}
          </Button>
        </DialogActions>
      </DialogContent>
    </Dialog>
  );
}
