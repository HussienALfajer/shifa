// What a version holds (slices A-07-15, A-08-08; `A07ClinicalLists`, `A08ClinicalLists`): one item of
// any list as a line, and «ما تغيّر» against another version under the versions (improvement 24).
// «تصفّح» is in browse.tsx.
import { instructionOf } from '@shifa/clinical-templates/instruction';
import { Badge, Button, Callout, SkeletonGroup, SkeletonText } from '@shifa/ui';
import type { ReactNode } from 'react';
import { type ConsentsText, PARTS, useConsentsText } from '../../clinical/consents/text.ts';
import { FORM_WORD, useRxText } from '../../clinical/prescription/text.ts';
import { useSetupText } from '../../clinical/setup/text.ts';
import { SECTION_WORD, useClinicalText } from '../../clinical/text.ts';
import { itemWords, type ListItem, type ListKey, useListDiff } from './data.ts';

type TemplateLine = NonNullable<ListItem['lines']>[number];

/** A line of a template as a doctor would find it: the drug, then the whole instruction. */
const lineWords = ({ drugName, form, dose, note }: TemplateLine) =>
  [`\u2068${drugName}\u2069`, instructionOf(dose, form), note]
    .filter((part) => part !== null && part !== '')
    .join(' · ');

/** What a consent's text says, part by part, with each part's name; empty for any other item. */
function consentWords(text: ConsentsText, { consent }: ListItem): (readonly [string, string])[] {
  if (consent === undefined) return [];
  return [
    ...PARTS.map(([part, name]) => [text(name), consent.parts[part]] as const),
    [text('editStatement'), consent.statement],
  ];
}
const changedParts = (
  before: readonly (readonly [string, string])[],
  now: readonly (readonly [string, string])[],
): string[] =>
  before.flatMap(([name, words], at) => (now[at]?.[1] === words ? [] : [`${name}: ${words}`]));

/** A phrase's code names its section; the other lists' codes are read as they are. */
function useDetail() {
  const text = useSetupText();
  const clinical = useClinicalText();
  const rx = useRxText();
  return (item: ListItem) => {
    const { title, detail } = itemWords(text, item, (form) => rx(FORM_WORD[form]));
    const section = SECTION_WORD[item.code.split(':')[0] ?? ''];
    return { title, detail: section === undefined ? detail : clinical(section) };
  };
}

export function ItemRow({ item, before }: { item: ListItem; before?: ListItem }) {
  const text = useSetupText();
  const words = useDetail();
  const { title, detail } = words(item);
  const was = before === undefined ? null : words(before);
  const consents = useConsentsText();
  const lines = item.lines?.map(lineWords) ?? [];
  const special = item.drug?.special === true;
  // Every part that differs: the name, the English name or range, and whether it has a side; of a
  // drug its mark too, and of a template the lines.
  const old =
    before === undefined || was === null
      ? null
      : [
          was.title === title ? null : was.title,
          was.detail === detail ? null : was.detail,
          before.lateral === item.lateral
            ? null
            : text(before.lateral === true ? 'browseLateral' : 'browseNotLateral'),
          (before.drug?.special ?? false) === special
            ? null
            : text(special ? 'browseNotSpecial' : 'browseSpecial'),
          (before.lines ?? []).map(lineWords).join(' + ') === lines.join(' + ')
            ? null
            : (before.lines ?? []).map(lineWords).join(' + '),
          ...changedParts(consentWords(consents, before), consentWords(consents, item)),
        ]
          .filter((part) => part !== null)
          .join(' · ');
  // The names say it for a drug, a template, a report's sentence and a tooth's diagnosis; a machine
  // alone reads its key.
  const coded =
    item.drug === undefined &&
    item.lines === undefined &&
    item.diagnosisKind === undefined &&
    item.consent === undefined &&
    item.code.split(':').length < 3;
  return (
    <li className="flex flex-col gap-0.5 border-t border-border-default py-2 first:border-t-0">
      <span className="flex flex-wrap items-center gap-2 text-data leading-body">
        <bdi className="font-medium">{title}</bdi>
        {item.lateral === true && <Badge size="sm">{text('browseLateral')}</Badge>}
        {special && (
          <Badge size="sm" tone="warning">
            {text('browseSpecial')}
          </Badge>
        )}
      </span>
      {consentWords(consents, item).map(([name, words]) => (
        <span key={name} className="text-caption leading-body whitespace-pre-line text-text-muted">
          <b className="font-semibold">{name}:</b> {words}
        </span>
      ))}
      {lines.map((line) => (
        <span key={line} className="text-caption leading-body text-text-muted">
          {line}
        </span>
      ))}
      <span className="flex flex-wrap gap-x-3 text-caption leading-body text-text-muted">
        {detail !== null && <bdi>{detail}</bdi>}
        {coded && (
          <bdi dir="ltr" className="font-mono">
            {item.code}
          </bdi>
        )}
        {old !== null && old !== '' && <span>{text('diffWas', { before: old })}</span>}
      </span>
    </li>
  );
}

const LIST = 'm-0 flex list-none flex-col p-0';

/** The most lines of one kind of change before the rest is a number. */
const SHOWN = 10;

function Group({
  title,
  count,
  note,
  children,
}: {
  title: string;
  count: number;
  note?: string;
  children: ReactNode[];
}) {
  const text = useSetupText();
  if (count === 0) return null;
  return (
    <section aria-label={title} className="flex min-w-0 flex-col gap-1">
      <h4 className="m-0 flex items-baseline gap-2 text-data leading-body font-semibold">
        {title}
        <b className="tabular-nums">{count}</b>
      </h4>
      {note !== undefined && (
        <p className="m-0 text-caption leading-body text-text-muted">{note}</p>
      )}
      <ul className={LIST}>{children.slice(0, SHOWN)}</ul>
      {children.length > SHOWN && (
        <span className="text-caption leading-body text-text-muted">
          {text('diffMore', { count: children.length - SHOWN })}
        </span>
      )}
    </section>
  );
}

export function DiffPanel({
  list,
  version,
  from,
}: {
  list: ListKey;
  version: string;
  from: string;
}) {
  const text = useSetupText();
  const read = useListDiff(list, version, from);
  let body: ReactNode;
  if (read.data) {
    const { added, renamed, regrouped, removed, counts } = read.data;
    body =
      counts.added + counts.renamed + counts.regrouped + counts.removed === 0 ? (
        <p className="m-0 text-data leading-body">{text('diffNothing')}</p>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <Group
            title={text('diffRegrouped')}
            count={counts.regrouped}
            note={text('diffRegroupedNote')}
          >
            {regrouped.map(({ code, before, after }) => (
              <ItemRow key={code} item={after} before={before} />
            ))}
          </Group>
          <Group title={text('diffAdded')} count={counts.added}>
            {added.map((item) => (
              <ItemRow key={item.code} item={item} />
            ))}
          </Group>
          <Group title={text('diffRenamed')} count={counts.renamed}>
            {renamed.map(({ code, before, after }) => (
              <ItemRow key={code} item={after} before={before} />
            ))}
          </Group>
          <Group title={text('diffRemoved')} count={counts.removed} note={text('diffRemovedNote')}>
            {removed.map((item) => (
              <ItemRow key={item.code} item={item} />
            ))}
          </Group>
        </div>
      );
  } else if (read.isError)
    body = (
      <Callout
        tone="danger"
        title={text('diffFailed')}
        action={
          <Button variant="secondary" size="sm" onClick={() => void read.refetch()}>
            {text('retry')}
          </Button>
        }
      >
        {text('failedText')}
      </Callout>
    );
  else
    body = (
      <SkeletonGroup label={text('diffLoading')}>
        <SkeletonText lines={3} />
      </SkeletonGroup>
    );
  return (
    <div
      data-testid="diff"
      className="flex flex-col gap-3 rounded-input bg-bg-surface-raised px-4 py-3"
    >
      <h3 className="m-0 text-data leading-body font-semibold">
        {text('diffTitle', { from, to: version })}
      </h3>
      {body}
    </div>
  );
}
